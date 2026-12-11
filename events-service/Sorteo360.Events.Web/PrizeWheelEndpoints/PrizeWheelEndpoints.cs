using System.Text;
using System.Text.Json;
using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.PrizeWheels;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Events.Web.RaffleEndpoints;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.PrizeWheelEndpoints;

public sealed record PrizeWheelSegmentRequest(
    Guid? Id,
    string Label,
    string Category,
    int InitialStock,
    int? RemainingStock,
    string? Color,
    DateTimeOffset? AvailableFrom = null,
    DateTimeOffset? AvailableTo = null);

public sealed record SavePrizeWheelRequest(
    string Name,
    string ParticipationMode,
    int MaxAttemptsPerPerson,
    int QuotaStrong,
    int QuotaPromo,
    int QuotaRetry,
    int QuotaNone,
    IReadOnlyList<PrizeWheelSegmentRequest> Segments,
    string? TermsText = null);

public sealed record IdentifyPrizeWheelPersonRequest(string Identifier);

public sealed record SpinPrizeWheelRequest(Guid RequestId, string? Identifier);

public sealed record RegisterPrizeWheelPlayerRequest(
    string FullName,
    string Phone,
    string? Email,
    bool ConsentAccepted);

public sealed record RegisterPrizeWheelPlayerResponse(
    Guid PlayerId,
    string FullName,
    string TurnCode,
    string WheelName);

public sealed class PrizeWheelEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var byEvent = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/prize-wheels")
            .WithApiVersionSet(versionSet)
            .WithTags("PrizeWheels")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        byEvent.MapGet("", ListByEvent)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .WithName("ListEventPrizeWheels")
            .WithSummary("Lista las ruletas de premios configuradas en un evento.")
            .Produces<IReadOnlyList<PrizeWheel>>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        byEvent.MapPost("", Create)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithName("CreatePrizeWheel")
            .WithSummary("Crea una ruleta de premios instantáneos para un evento.")
            .Produces<PrizeWheel>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        var wheel = app.MapGroup("v{version:apiVersion}/prize-wheels/{wheelId:guid}")
            .WithApiVersionSet(versionSet)
            .WithTags("PrizeWheels")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        wheel.MapGet("", GetById)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .WithName("GetPrizeWheel")
            .WithSummary("Obtiene la configuración, casillas y avance de tanda de una ruleta.")
            .Produces<PrizeWheel>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        wheel.MapPut("", Update)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithName("UpdatePrizeWheel")
            .WithSummary("Actualiza configuración, cupos y existencias de una ruleta.")
            .Produces<PrizeWheel>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        wheel.MapPost("open", Open)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithName("OpenPrizeWheel")
            .WithSummary("Abre la ruleta para aceptar giros en el stand.")
            .Produces<PrizeWheel>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        wheel.MapPost("close", Close)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithName("ClosePrizeWheel")
            .WithSummary("Cierra la ruleta para pausar giros en el stand.")
            .Produces<PrizeWheel>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        wheel.MapDelete("", Delete)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithName("DeletePrizeWheel")
            .WithSummary("Elimina una ruleta de premios.")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status404NotFound);

        wheel.MapPost("identify", Identify)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .WithName("IdentifyPrizeWheelPerson")
            .WithSummary("Identifica a un asistente o jugador antes de girar la ruleta.")
            .Produces<PrizeWheelIdentifiedPerson>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        wheel.MapPost("spin", Spin)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .WithName("SpinPrizeWheel")
            .WithSummary("Ejecuta un giro de la ruleta de forma atómica e idempotente.")
            .Produces<PrizeWheelSpin>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        wheel.MapGet("spins", ListSpins)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .WithName("ListPrizeWheelSpins")
            .WithSummary("Lista el historial de giros y premios de la ruleta.")
            .Produces<IReadOnlyList<PrizeWheelSpin>>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        wheel.MapPost("spins/{spinId:guid}/deliver", Deliver)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .WithName("DeliverPrizeWheelSpin")
            .WithSummary("Marca un premio ganado en la ruleta como entregado.")
            .Produces<PrizeWheelSpin>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        wheel.MapGet("spins/export.csv", ExportCsv)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .WithName("ExportPrizeWheelSpinsCsv")
            .WithSummary("Descarga en CSV el historial de giros y entregas de la ruleta.")
            .Produces(StatusCodes.Status200OK, contentType: "text/csv")
            .ProducesProblem(StatusCodes.Status404NotFound);

        // Canal SSE por ruleta (reutiliza RaffleScreenHub con room = wheelId).
        var screen = wheel.MapGroup("screen")
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw);

        screen.MapPost("state", PostScreenState)
            .MapToApiVersion(1)
            .WithName("PublishPrizeWheelScreenState")
            .WithSummary("Publica el estado actual del stand para el control móvil del personal.")
            .Produces(StatusCodes.Status202Accepted)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        screen.MapPost("command", PostScreenCommand)
            .MapToApiVersion(1)
            .WithName("SendPrizeWheelScreenCommand")
            .WithSummary("Envía una orden desde el control móvil al stand de la ruleta.")
            .Produces(StatusCodes.Status202Accepted)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        screen.MapGet("stream", StreamScreen)
            .MapToApiVersion(1)
            .WithName("StreamPrizeWheelScreen")
            .WithSummary("Canal en vivo (SSE) entre el stand de la ruleta y el control móvil.")
            .Produces(StatusCodes.Status200OK, contentType: "text/event-stream")
            .ProducesProblem(StatusCodes.Status404NotFound);

        // Rutas públicas anónimas para registro en feria (NO bajo /v1/public/).
        var publicGroup = app.MapGroup("v{version:apiVersion}/prize-wheels/{wheelId:guid}")
            .WithApiVersionSet(versionSet)
            .WithTags("PrizeWheels")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.PrizeWheel)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        publicGroup.MapGet("public-info", GetPublicInfo)
            .MapToApiVersion(1)
            .WithName("GetPrizeWheelPublicInfo")
            .WithSummary("Obtiene datos públicos mínimos de una ruleta para la página de registro de feria.")
            .Produces<PrizeWheelPublicInfo>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        publicGroup.MapPost("register", RegisterPublic)
            .MapToApiVersion(1)
            .WithName("RegisterPrizeWheelPublicPlayer")
            .WithSummary("Registra a un visitante en una ruleta abierta al público y devuelve su código de turno.")
            .Produces<RegisterPrizeWheelPlayerResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);
    }

    private static async Task<IResult> ListByEvent(
        [FromRoute] Guid eventId,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.ListByEventAsync(eventId, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> Create(
        [FromRoute] Guid eventId,
        [FromBody] SavePrizeWheelRequest body,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var input = ToInput(body);
        var result = await service.CreateAsync(eventId, input, ct);
        return result.IsSuccess
            ? Results.Created($"/v1/prize-wheels/{result.Value.Id}", result.Value)
            : result.Error.ToProblem();
    }

    private static async Task<IResult> GetById(
        [FromRoute] Guid wheelId,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.GetByIdAsync(wheelId, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> Update(
        [FromRoute] Guid wheelId,
        [FromBody] SavePrizeWheelRequest body,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.UpdateAsync(wheelId, ToInput(body), ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> Open(
        [FromRoute] Guid wheelId,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.SetOpenAsync(wheelId, true, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> Close(
        [FromRoute] Guid wheelId,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.SetOpenAsync(wheelId, false, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> Delete(
        [FromRoute] Guid wheelId,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.DeleteAsync(wheelId, ct);
        return result.IsSuccess ? Results.NoContent() : result.Error.ToProblem();
    }

    private static async Task<IResult> Identify(
        [FromRoute] Guid wheelId,
        [FromBody] IdentifyPrizeWheelPersonRequest body,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.IdentifyPersonAsync(wheelId, body.Identifier, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> Spin(
        [FromRoute] Guid wheelId,
        [FromBody] SpinPrizeWheelRequest body,
        [FromServices] PrizeWheelService service,
        [FromServices] ICurrentUser currentUser,
        CancellationToken ct)
    {
        var result = await service.SpinAsync(wheelId, body.RequestId, body.Identifier, currentUser.Id, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> ListSpins(
        [FromRoute] Guid wheelId,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.ListSpinsAsync(wheelId, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> Deliver(
        [FromRoute] Guid wheelId,
        [FromRoute] Guid spinId,
        HttpContext httpContext,
        [FromServices] PrizeWheelService service,
        [FromServices] ICurrentUser currentUser,
        CancellationToken ct)
    {
        var deliveredByName = httpContext.User.FindFirst("name")?.Value
            ?? httpContext.User.FindFirst("preferred_username")?.Value;
        var result = await service.MarkDeliveredAsync(wheelId, spinId, currentUser.Id, deliveredByName, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> ExportCsv(
        [FromRoute] Guid wheelId,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.ListSpinsAsync(wheelId, ct);
        if (result.IsFailure)
            return result.Error.ToProblem();

        var sb = new StringBuilder();
        sb.AppendLine("Fecha,Tanda,Categoria,Casilla,Persona,Identificador,CodigoCanje,Entregado,FechaEntrega,EntregadoPor");
        foreach (var s in result.Value)
        {
            sb.Append(Csv(s.SpunAt.ToString("yyyy-MM-dd HH:mm:ss"))).Append(',')
              .Append(s.BatchNumber).Append(',')
              .Append(Csv(s.Category)).Append(',')
              .Append(Csv(s.SegmentLabel)).Append(',')
              .Append(Csv(s.PersonName ?? "")).Append(',')
              .Append(Csv(s.PersonIdentifier ?? "")).Append(',')
              .Append(Csv(s.ClaimCode ?? "")).Append(',')
              .Append(s.Delivered ? "Si" : "No").Append(',')
              .Append(Csv(s.DeliveredAt?.ToString("yyyy-MM-dd HH:mm:ss") ?? "")).Append(',')
              .AppendLine(Csv(s.DeliveredByName ?? ""));
        }

        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        return Results.File(bytes, "text/csv; charset=utf-8", $"ruleta-{wheelId:N}-giros.csv");
    }

    private static async Task<IResult> GetPublicInfo(
        [FromRoute] Guid wheelId,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.GetPublicInfoAsync(wheelId, ct);
        return result.IsSuccess ? Results.Ok(result.Value) : result.Error.ToProblem();
    }

    private static async Task<IResult> RegisterPublic(
        [FromRoute] Guid wheelId,
        [FromBody] RegisterPrizeWheelPlayerRequest body,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        var result = await service.RegisterPublicPlayerAsync(
            wheelId,
            new RegisterPrizeWheelPlayerInput(body.FullName, body.Phone, body.Email, body.ConsentAccepted),
            ct);

        if (result.IsFailure)
            return result.Error.ToProblem();

        var (player, wheelName) = result.Value;
        return Results.Created(
            $"/v1/prize-wheels/{wheelId}/public-info",
            new RegisterPrizeWheelPlayerResponse(player.Id, player.FullName, player.TurnCode, wheelName));
    }

    private static async Task<IResult> PostScreenState(
        [FromRoute] Guid wheelId,
        HttpRequest request,
        [FromServices] RaffleScreenHub hub,
        [FromServices] PrizeWheelService service,
        CancellationToken ct) =>
        await PublishScreenAsync(wheelId, "state", request, hub, service, ct);

    private static async Task<IResult> PostScreenCommand(
        [FromRoute] Guid wheelId,
        HttpRequest request,
        [FromServices] RaffleScreenHub hub,
        [FromServices] PrizeWheelService service,
        CancellationToken ct) =>
        await PublishScreenAsync(wheelId, "command", request, hub, service, ct);

    private static async Task<IResult> PublishScreenAsync(
        Guid wheelId,
        string type,
        HttpRequest request,
        RaffleScreenHub hub,
        PrizeWheelService service,
        CancellationToken ct)
    {
        if (!await service.ExistsVisibleAsync(wheelId, ct))
            return Results.NotFound();

        using var reader = new StreamReader(request.Body);
        var body = await reader.ReadToEndAsync(ct);
        if (body.Length > RaffleScreenHub.MaxMessageLength || !IsJsonObject(body))
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["body"] = ["Se espera un objeto JSON de hasta 32 KB."],
            });

        hub.Publish(wheelId, type, body);
        return Results.Accepted();
    }

    private static async Task StreamScreen(
        [FromRoute] Guid wheelId,
        HttpContext context,
        [FromServices] RaffleScreenHub hub,
        [FromServices] PrizeWheelService service,
        CancellationToken ct)
    {
        if (!await service.ExistsVisibleAsync(wheelId, ct))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }

        context.Response.Headers.ContentType = "text/event-stream";
        context.Response.Headers.CacheControl = "no-cache";
        context.Response.Headers["X-Accel-Buffering"] = "no";

        var (id, reader, last) = hub.Subscribe(wheelId);
        try
        {
            await context.Response.WriteAsync(": conectado\n\n", ct);
            if (last is not null)
                await context.Response.WriteAsync(last, ct);
            await context.Response.Body.FlushAsync(ct);

            while (!ct.IsCancellationRequested)
            {
                using var heartbeat = CancellationTokenSource.CreateLinkedTokenSource(ct);
                heartbeat.CancelAfter(TimeSpan.FromSeconds(20));
                try
                {
                    var message = await reader.ReadAsync(heartbeat.Token);
                    await context.Response.WriteAsync(message, ct);
                }
                catch (OperationCanceledException) when (!ct.IsCancellationRequested)
                {
                    await context.Response.WriteAsync(": latido\n\n", ct);
                }
                await context.Response.Body.FlushAsync(ct);
            }
        }
        catch (OperationCanceledException)
        {
            // Pestaña cerrada.
        }
        finally
        {
            hub.Unsubscribe(wheelId, id);
        }
    }

    private static SavePrizeWheelInput ToInput(SavePrizeWheelRequest body) => new(
        body.Name,
        body.ParticipationMode,
        body.MaxAttemptsPerPerson,
        body.QuotaStrong,
        body.QuotaPromo,
        body.QuotaRetry,
        body.QuotaNone,
        (body.Segments ?? []).Select(s => new PrizeWheelSegmentInput(
            s.Id, s.Label, s.Category, s.InitialStock, s.RemainingStock, s.Color, s.AvailableFrom, s.AvailableTo)).ToList(),
        body.TermsText);

    private static string Csv(string value)
    {
        if (string.IsNullOrEmpty(value))
            return string.Empty;
        var safe = value[0] is '=' or '+' or '-' or '@' or '\t' or '\r' ? $"'{value}" : value;
        if (safe.Contains(',') || safe.Contains('"') || safe.Contains('\n') || safe.Contains('\r'))
            return $"\"{safe.Replace("\"", "\"\"")}\"";
        return safe;
    }

    private static bool IsJsonObject(string body)
    {
        try
        {
            using var doc = JsonDocument.Parse(body);
            return doc.RootElement.ValueKind == JsonValueKind.Object;
        }
        catch (JsonException)
        {
            return false;
        }
    }
}
