using Microsoft.Extensions.Caching.Memory;
using System.Text.Json;
using Asp.Versioning;
using CSharpFunctionalExtensions;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Infrastructure.Connectors;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// Facturas y puntos que suman boletos: la regla de conversión y el historial (consola), y las
/// rutas que llama el sistema del cliente con su clave de API y firma (ADR-0038).
/// </summary>
public sealed class EntryEndpoints : IEndpoint
{
    private static readonly JsonSerializerOptions BodyOptions = new() { PropertyNameCaseInsensitive = true };

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}")
            .WithApiVersionSet(versionSet)
            .WithTags("Raffle Entries")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapGet("entry-rule", GetRule)
            .MapToApiVersion(1)
            .WithName("GetEntryRule")
            .WithSummary("La regla que convierte montos y puntos en boletos.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<EntryRule>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("entry-rule", SaveRule)
            .MapToApiVersion(1)
            .WithName("SaveEntryRule")
            .WithSummary("Guarda la regla de conversión del evento.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<EntryRule>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("entries", ListEntries)
            .MapToApiVersion(1)
            .WithName("ListRaffleEntries")
            .WithSummary("Las últimas facturas recibidas, con sus boletos y anulaciones.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<IReadOnlyList<EntryHistoryItem>>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("entries", Add)
            .MapToApiVersion(1)
            .WithName("AddRaffleEntry")
            .WithSummary("Suma boletos por una factura. Idempotente por referencia. Exige clave de API y firma.")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.ApiEntries)
            .Accepts<EntryInput>("application/json")
            .Produces<EntryResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("entries/batch", AddBatch)
            .MapToApiVersion(1)
            .WithName("AddRaffleEntryBatch")
            .WithSummary("Hasta 1,000 facturas; cada una se acepta o rechaza por separado. Exige clave de API y firma.")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.ApiEntries)
            .Accepts<EntryBatchRequest>("application/json")
            .Produces<EntryBatchResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status413PayloadTooLarge);

        group.MapPost("entries/void", Void)
            .MapToApiVersion(1)
            .WithName("VoidRaffleEntry")
            .WithSummary("Anula una factura y resta sus boletos antes de iniciar el sorteo. Exige clave de API y firma.")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.ApiEntries)
            .Accepts<VoidEntryRequest>("application/json")
            .Produces<VoidEntryResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> GetRule(
        [FromRoute] Guid eventId,
        [FromServices] IRaffleEntryRepository entries,
        CancellationToken cancellationToken)
    {
        var roster = await entries.ResolveRosterAsync(eventId, null, cancellationToken);
        if (roster.IsFailure)
            return roster.Error.ToProblem();
        if (roster.Value.HasNoValue)
            return EventNotFound();

        var rule = await entries.GetRuleAsync(roster.Value.Value, cancellationToken);
        return rule.IsFailure
            ? rule.Error.ToProblem()
            : Results.Ok(rule.Value.HasValue ? rule.Value.Value : new EntryRule(null, null, null, null));
    }

    private static async Task<IResult> SaveRule(
        [FromRoute] Guid eventId,
        [FromBody] EntryRule rule,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] ICurrentAccount account,
        [FromServices] ICurrentUser currentUser,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var errors = EntryMath.Validate(rule);
        if (errors.Count > 0)
            return Results.ValidationProblem(errors);

        var roster = await entries.ResolveRosterAsync(eventId, null, cancellationToken);
        if (roster.IsFailure)
            return roster.Error.ToProblem();
        if (roster.Value.HasNoValue)
            return EventNotFound();

        // La regla la usan la API (S2) y el portal de facturas (S4): basta con tener uno de los dos.
        var feature = await planLimits.EnsureEntriesAsync(account.AccountId, cancellationToken);
        if (feature.IsFailure
            && (await planLimits.EnsureInvoicePortalAsync(account.AccountId, cancellationToken)).IsFailure)
        {
            return feature.Error.ToProblem();
        }

        var saved = await entries.SaveRuleAsync(roster.Value.Value, rule, currentUser.Id, clock.GetUtcNow(), cancellationToken);
        return saved.IsFailure ? saved.Error.ToProblem() : Results.Ok(saved.Value);
    }

    private static async Task<IResult> ListEntries(
        [FromRoute] Guid eventId,
        [FromServices] IRaffleEntryRepository entries,
        CancellationToken cancellationToken)
    {
        var roster = await entries.ResolveRosterAsync(eventId, null, cancellationToken);
        if (roster.IsFailure)
            return roster.Error.ToProblem();
        if (roster.Value.HasNoValue)
            return EventNotFound();

        var list = await entries.ListEntriesAsync(roster.Value.Value, cancellationToken);
        return list.IsFailure ? list.Error.ToProblem() : Results.Ok(list.Value);
    }

    private static async Task<IResult> Add(
        HttpContext httpContext,
        [FromRoute] Guid eventId,
        [FromServices] IApiKeyRepository apiKeys,
        [FromServices] SecretBox secrets,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var (call, error) = await AuthenticateAsync<EntryInput>(
            httpContext, eventId, apiKeys, secrets, planLimits, entries, clock, cancellationToken);
        if (call is null)
            return error!;

        var result = await ApplyAsync(call.Key, call.RosterId, [call.Body], planLimits, entries, clock, cancellationToken);
        if (result.IsFailure)
            return result.Error.ToProblem();

        var outcome = result.Value[0];
        if (outcome.Status != EntryOutcome.Rejected)
            return Results.Ok(new EntryResponse(outcome.Reference!, outcome.Status, outcome.Tickets, outcome.Capped));

        var extensions = new Dictionary<string, object?> { ["code"] = outcome.Code };
        return outcome.Errors is not null
            ? Results.ValidationProblem(outcome.Errors.ToDictionary(), extensions: extensions)
            : Results.Problem(
                title: "Entrada rechazada",
                detail: RejectionMessage(outcome.Code!),
                statusCode: StatusCodes.Status409Conflict,
                extensions: extensions);
    }

    private static async Task<IResult> AddBatch(
        HttpContext httpContext,
        [FromRoute] Guid eventId,
        [FromServices] IApiKeyRepository apiKeys,
        [FromServices] SecretBox secrets,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var (call, error) = await AuthenticateAsync<EntryBatchRequest>(
            httpContext, eventId, apiKeys, secrets, planLimits, entries, clock, cancellationToken);
        if (call is null)
            return error!;

        var items = (call.Body.Entries ?? []).Select(i => i ?? new EntryInput(null)).ToList();
        if (items.Count > EntryMath.MaxBatch)
            return TooLarge();

        var result = await ApplyAsync(call.Key, call.RosterId, items, planLimits, entries, clock, cancellationToken);
        if (result.IsFailure)
            return result.Error.ToProblem();

        return Results.Ok(new EntryBatchResponse(
            result.Value.Count(o => o.Status == EntryOutcome.Accepted),
            result.Value.Count(o => o.Status == EntryOutcome.Duplicate),
            result.Value.Count(o => o.Status == EntryOutcome.Rejected),
            result.Value));
    }

    private static async Task<IResult> Void(
        HttpContext httpContext,
        [FromRoute] Guid eventId,
        [FromServices] IApiKeyRepository apiKeys,
        [FromServices] SecretBox secrets,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var (call, error) = await AuthenticateAsync<VoidEntryRequest>(
            httpContext, eventId, apiKeys, secrets, planLimits, entries, clock, cancellationToken);
        if (call is null)
            return error!;

        var reference = call.Body.Reference?.Trim();
        if (reference is not { Length: > 0 and <= EntryMath.MaxReferenceLength })
        {
            return Results.ValidationProblem(
                new Dictionary<string, string[]> { ["reference"] = ["La referencia es obligatoria."] },
                extensions: new Dictionary<string, object?> { ["code"] = EntryErrors.Invalid });
        }

        var result = await entries.VoidAsync(
            call.RosterId, call.Key.Name, reference, call.Body.Reason, clock.GetUtcNow(), cancellationToken);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(new VoidEntryResponse(reference, "voided", result.Value));
    }

    private static async Task<Result<IReadOnlyList<EntryOutcome>, BaseError>> ApplyAsync(
        ApiKey key,
        Guid rosterId,
        IReadOnlyList<EntryInput> items,
        IPlanLimitGuard planLimits,
        IRaffleEntryRepository entries,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var limit = await planLimits.CheckParticipantLimitAsync(rosterId, 0, 0, cancellationToken);
        if (limit.IsFailure)
            return Result.Failure<IReadOnlyList<EntryOutcome>, BaseError>(limit.Error);

        return await entries.ApplyAsync(
            rosterId, key.Id, key.Name, items, limit.Value.Limit, clock.GetUtcNow(), cancellationToken);
    }

    private sealed record ApiCall<T>(ApiKey Key, Guid RosterId, T Body);

    /// <summary>Clave y firma primero; solo después se dice algo de la cuenta o del evento.</summary>
    private static async Task<(ApiCall<T>? Call, IResult? Error)> AuthenticateAsync<T>(
        HttpContext httpContext,
        Guid eventId,
        IApiKeyRepository apiKeys,
        SecretBox secrets,
        IPlanLimitGuard planLimits,
        IRaffleEntryRepository entries,
        TimeProvider clock,
        CancellationToken cancellationToken)
        where T : class
    {
        var presented = RaffleWebhookSignature.ReadPresentedKey(httpContext.Request.Headers);
        var found = await AccountKeyAuth.FindAsync(apiKeys, presented, cancellationToken);
        if (found.IsFailure)
            return (null, found.Error.ToProblem());
        if (found.Value.HasNoValue)
            return (null, KeyInvalid());
        var key = found.Value.Value;

        if (httpContext.Request.ContentLength > RaffleWebhookSignature.MaxBodyBytes)
            return (null, TooLarge());
        var body = await AccountKeyAuth.ReadBodyAsync(httpContext.Request.Body, cancellationToken);
        if (body is null)
            return (null, TooLarge());

        if (!secrets.Available)
            return (null, ConnectorErrors.SecretKeyMissing().ToProblem());
        if (!AccountKeyAuth.SignatureOk(key, secrets, httpContext.Request.Headers, body, clock.GetUtcNow()))
            return (null, KeyInvalid());
        if (!WebhookReplayGuard.FirstUse(
                httpContext.RequestServices.GetRequiredService<IMemoryCache>(), eventId,
                RaffleWebhookSignature.ReadPresentedSignature(httpContext.Request.Headers)))
            return (null, KeyInvalid());

        var feature = await planLimits.EnsureEntriesAsync(key.AccountId, cancellationToken);
        if (feature.IsFailure)
            return (null, feature.Error.ToProblem());

        var roster = await entries.ResolveRosterAsync(eventId, key.AccountId, cancellationToken);
        if (roster.IsFailure)
            return (null, roster.Error.ToProblem());
        if (roster.Value.HasNoValue)
            return (null, EventNotFound());

        var touched = await apiKeys.TouchAsync(key.Id, clock.GetUtcNow(), cancellationToken);
        if (touched.IsFailure)
            return (null, touched.Error.ToProblem());

        T? parsed;
        try
        {
            parsed = JsonSerializer.Deserialize<T>(body, BodyOptions);
        }
        catch (JsonException)
        {
            parsed = null;
        }

        return parsed is null
            ? (null, new BaseError("El cuerpo no es un JSON válido.", "INVALID_JSON", ErrorKind.Invalid).ToProblem())
            : (new ApiCall<T>(key, roster.Value.Value, parsed), null);
    }

    private static string RejectionMessage(string code) => code switch
    {
        EntryErrors.ReferenceConflict => "Esa referencia ya se registró con otros datos.",
        EntryErrors.Voided => "Esa referencia está anulada.",
        EntryErrors.RuleMissing => "El evento no tiene regla de conversión para ese dato.",
        EntryErrors.RaffleStarted => "Todos los sorteos del evento ya iniciaron.",
        EntryErrors.ParticipantLimit => "El padrón llegó al tope de participantes del plan.",
        _ => "La entrada no se registró.",
    };

    private static IResult KeyInvalid() => Results.Problem(
        title: "Clave de API o firma no válida",
        statusCode: StatusCodes.Status401Unauthorized,
        extensions: new Dictionary<string, object?> { ["code"] = "API_KEY_INVALID" });

    private static IResult TooLarge() => Results.Problem(
        title: "Lote demasiado grande",
        detail: $"Hasta {EntryMath.MaxBatch} entradas y {RaffleWebhookSignature.MaxBodyBytes} bytes por petición.",
        statusCode: StatusCodes.Status413PayloadTooLarge,
        extensions: new Dictionary<string, object?> { ["code"] = "ENTRY_BATCH_TOO_LARGE" });

    private static IResult EventNotFound() =>
        new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem();
}

public sealed record EntryResponse(string Reference, string Status, int Tickets, bool Capped);

public sealed record EntryBatchRequest(IReadOnlyList<EntryInput?>? Entries);

public sealed record EntryBatchResponse(int Accepted, int Duplicates, int Rejected, IReadOnlyList<EntryOutcome> Results);

public sealed record VoidEntryRequest(string? Reference, string? Reason = null);

public sealed record VoidEntryResponse(string Reference, string Status, int TicketsRemoved);
