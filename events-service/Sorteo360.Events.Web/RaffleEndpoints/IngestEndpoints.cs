using System.Text;
using System.Text.Json;
using Asp.Versioning;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.Ingest;
using Sorteo360.Events.Infrastructure.Connectors;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Events.Web.GlobalEndpoints;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.Filters;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// Recepción asíncrona (&lt;20 ms, 202 Accepted) de webhooks de registro y check-in con cola durable,
/// idempotencia (<c>Idempotency-Key</c>), reintentos automáticos y registro unificado de errores.
/// </summary>
public sealed class IngestEndpoints : IEndpoint
{
    public const string IdempotencyKeyHeader = "Idempotency-Key";

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<IValidator<ListIngestErrorsRequest>, Validators.ListIngestErrorsRequestValidator>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/raffle")
            .WithApiVersionSet(versionSet)
            .WithTags("Ingest")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapPost("webhooks/ingest", EnqueueWebhookIngest)
            .MapToApiVersion(1)
            .WithName("WebhookEnqueueRaffleIngest")
            .WithSummary("Recibe registro o check-in en tiempo real (<20 ms) y lo encola con reintentos e idempotencia")
            .WithDescription(
                "Autenticado con X-Api-Key + X-Webhook-Signature (o clave del evento). Soporta Idempotency-Key para evitar duplicados. Responde 202 Accepted y procesa en segundo plano.")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.ApiEntries)
            .Produces<WebhookEnqueueHttpResponse>(StatusCodes.Status202Accepted)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status413PayloadTooLarge);

        group.MapGet("ingest-queue/summary", GetQueueSummary)
            .MapToApiVersion(1)
            .WithName("GetRaffleIngestQueueSummary")
            .WithSummary("Conteos actuales de la cola de ingesta (pendientes, en proceso, completados, fallidos)")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<IngestQueueSummary>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("ingest-queue/retry", RetryDeadLetters)
            .MapToApiVersion(1)
            .WithName("RetryRaffleIngestDeadLetters")
            .WithSummary("Reencola ítems en dead-letter para reintentar su procesamiento")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<RetryDeadLettersHttpResponse>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("ingest-errors", ListIngestErrors)
            .MapToApiVersion(1)
            .WithName("ListRaffleIngestErrors")
            .WithSummary("Registro unificado de errores de registro, check-in y enrolamiento al sorteo con su motivo")
            .WithValidation<ListIngestErrorsRequest>()
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<PagedResponse<IngestErrorEntry>>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("ingest-errors/{errorId:guid}/resolve", ResolveIngestError)
            .MapToApiVersion(1)
            .WithName("ResolveRaffleIngestError")
            .WithSummary("Marca un error de ingesta como revisado/resuelto")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<IResult> EnqueueWebhookIngest(
        HttpContext httpContext,
        [FromRoute] Guid eventId,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IIngestRepository ingest,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] IApiKeyRepository apiKeys,
        [FromServices] SecretBox secrets,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var verified = await RaffleParticipantWebhookEndpoints.VerifyAndReadWebhookBodyAsync(
            httpContext, eventId, participants, planLimits, apiKeys, secrets, clock, cancellationToken);
        if (verified.ErrorResult is not null)
            return verified.ErrorResult;

        var rawBody = verified.Body!;
        var accountId = verified.AccountId;
        var now = clock.GetUtcNow();

        var idempotencyKey = ReadIdempotencyKey(httpContext.Request.Headers);
        string? keyHash = null;
        string? requestHash = null;

        if (!string.IsNullOrEmpty(idempotencyKey))
        {
            keyHash = IngestHelpers.Sha256Hex(idempotencyKey);
            requestHash = IngestHelpers.Sha256Hex(rawBody);
            var check = await ingest.CheckIdempotencyAsync(
                accountId, eventId, "webhook_ingest", keyHash, requestHash, now, cancellationToken);
            if (check.IsFailure)
                return check.Error.ToProblem();

            if (check.Value.IsConflict)
            {
                return Results.Problem(
                    title: "Conflicto de Idempotency-Key",
                    detail: "La misma Idempotency-Key ya fue usada con un cuerpo diferente.",
                    statusCode: StatusCodes.Status409Conflict,
                    extensions: new Dictionary<string, object?> { ["code"] = "IDEMPOTENCY_KEY_CONFLICT" });
            }

            if (check.Value.IsReplay)
            {
                httpContext.Response.Headers["X-Idempotent-Replay"] = "true";
                return Results.Content(
                    check.Value.ResponseJson ?? "{}",
                    "application/json",
                    Encoding.UTF8,
                    check.Value.StatusCode ?? StatusCodes.Status202Accepted);
            }
        }

        string operation;
        try
        {
            using var doc = JsonDocument.Parse(rawBody);
            operation = ResolveOperation(doc.RootElement);
            if (!IngestOperation.IsValid(operation))
            {
                return Results.Problem(
                    title: "Operación inválida",
                    detail: "La operación debe ser registration, check_in o upsert_check_in.",
                    statusCode: StatusCodes.Status400BadRequest,
                    extensions: new Dictionary<string, object?> { ["code"] = "INGEST_INVALID_OPERATION" });
            }
        }
        catch (JsonException)
        {
            return Results.Problem(
                title: "JSON de webhook inválido",
                statusCode: StatusCodes.Status400BadRequest,
                extensions: new Dictionary<string, object?> { ["code"] = "WEBHOOK_INVALID_JSON" });
        }

        var payloadJson = Encoding.UTF8.GetString(rawBody);
        var enqueued = await ingest.EnqueueAsync(
            accountId,
            eventId,
            operation,
            IngestSource.Webhook,
            keyHash,
            payloadJson,
            now,
            cancellationToken);

        if (enqueued.IsFailure)
            return enqueued.Error.ToProblem();

        var response = new WebhookEnqueueHttpResponse(
            enqueued.Value.Id,
            IngestQueueStatus.Pending,
            enqueued.Value.Operation);

        if (keyHash is not null && requestHash is not null)
        {
            var responseJson = JsonSerializer.Serialize(response, new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            });
            await ingest.SaveIdempotencyAsync(
                accountId,
                eventId,
                "webhook_ingest",
                keyHash,
                requestHash,
                StatusCodes.Status202Accepted,
                responseJson,
                now,
                IngestHelpers.DefaultIdempotencyTtl,
                cancellationToken);
        }

        return Results.Accepted(value: response);
    }

    private static async Task<IResult> GetQueueSummary(
        [FromRoute] Guid eventId,
        [FromServices] IIngestRepository ingest,
        CancellationToken cancellationToken)
    {
        var result = await ingest.GetQueueSummaryAsync(eventId, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> RetryDeadLetters(
        [FromRoute] Guid eventId,
        [FromBody] RetryDeadLettersHttpRequest? request,
        [FromServices] IIngestRepository ingest,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var result = await ingest.RetryDeadLettersAsync(eventId, request?.QueueItemId, clock.GetUtcNow(), cancellationToken);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(new RetryDeadLettersHttpResponse(result.Value));
    }

    private static async Task<IResult> ListIngestErrors(
        [FromRoute] Guid eventId,
        [AsParameters] ListIngestErrorsRequest request,
        [FromServices] IIngestRepository ingest,
        CancellationToken cancellationToken)
    {
        var result = await ingest.ListErrorsPagedAsync(
            eventId,
            request.ResolvedPage,
            request.ResolvedPageSize,
            request.Stage,
            request.Resolved,
            cancellationToken);

        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(result.Value.ToResponse(e => e));
    }

    private static async Task<IResult> ResolveIngestError(
        [FromRoute] Guid eventId,
        [FromRoute] Guid errorId,
        [FromServices] IIngestRepository ingest,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var result = await ingest.ResolveErrorAsync(eventId, errorId, clock.GetUtcNow(), cancellationToken);
        if (result.IsFailure)
            return result.Error.ToProblem();
        return result.Value
            ? Results.NoContent()
            : new BaseError("Error de ingesta no encontrado.", "INGEST_ERROR_NOT_FOUND", ErrorKind.NotFound).ToProblem();
    }

    internal static string ReadIdempotencyKey(IHeaderDictionary headers)
    {
        if (headers.TryGetValue(IdempotencyKeyHeader, out var value) && !string.IsNullOrWhiteSpace(value))
            return value.ToString().Trim();
        return string.Empty;
    }

    private static string ResolveOperation(JsonElement root)
    {
        if (root.ValueKind == JsonValueKind.Array)
            return IngestOperation.Registration;

        if (root.ValueKind == JsonValueKind.Object)
        {
            if (root.TryGetProperty("operation", out var op) && op.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(op.GetString()))
                return op.GetString()!.Trim().ToLowerInvariant();
            if (root.TryGetProperty("participants", out _))
                return IngestOperation.Registration;
            if (root.TryGetProperty("participant", out _))
                return IngestOperation.UpsertCheckIn;
        }

        return IngestOperation.CheckIn;
    }
}

public record ListIngestErrorsRequest : PagingRequest
{
    [FromQuery] public string? Stage { get; init; }
    [FromQuery] public bool? Resolved { get; init; }
}

public sealed record WebhookEnqueueHttpResponse(Guid QueueId, string Status, string Operation);

public sealed record RetryDeadLettersHttpRequest(Guid? QueueItemId);

public sealed record RetryDeadLettersHttpResponse(int Requeued);
