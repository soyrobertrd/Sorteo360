using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Sorteo360.Events.Core.QuickRaffles;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Core.PeerMessages;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.PeerMessageEndpoints;

public sealed record SendPeerMessageRequest(Guid RecipientParticipantId, string? Body, string? Visibility, bool IsAnonymous);

public sealed record SavePeerMessageConfigRequest(
    bool Enabled, string VisibilityMode, bool AllowAnonymous, int MaxMessagesPerSender, int CooldownSeconds, int MaxLength);

public sealed record ModeratePeerMessageRequest(string Decision);

public sealed record PeerMessageOptions(string VisibilityMode, bool AllowAnonymous, int MaxLength, bool Closed);

public sealed class PeerMessageEndpoints : IEndpoint
{
    private const string CodeHeader = "X-Participant-Code";

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet().HasApiVersion(new ApiVersion(1)).ReportApiVersions().Build();

        // Anónimas: la credencial es el código del pase del asistente, en la cabecera.
        var guest = app.MapGroup("v{version:apiVersion}/public/events/{eventId:guid}/peer-messages")
            .WithApiVersionSet(versionSet)
            .WithTags("PeerMessages")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.PeerMessages)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        guest.MapGet("options", Options).WithSummary("Lo que el evento permite al escribir un mensaje.")
            .Produces<PeerMessageOptions>();
        guest.MapGet("peers", SearchPeers).WithSummary("Busca compañeros del evento por nombre.")
            .Produces<IReadOnlyList<PeerRecipient>>();
        guest.MapPost("", Send).WithSummary("Deja un mensaje a un compañero.")
            .Produces<SentPeerMessage>(StatusCodes.Status201Created);
        guest.MapPost("{messageId:guid}/report", Report).WithSummary("Reporta un mensaje privado recibido.")
            .Produces(StatusCodes.Status204NoContent);
        guest.MapGet("inbox", Inbox).WithSummary("Mensajes recibidos por el dueño del pase.")
            .Produces<IReadOnlyList<PeerInboxMessage>>();
        guest.MapGet("wall", GuestWall).WithSummary("Muro público aprobado, para el pase.")
            .Produces<IReadOnlyList<PeerWallMessage>>();

        var console = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/peer-messages")
            .WithApiVersionSet(versionSet)
            .WithTags("PeerMessages")
            .AddEndpointFilter<OwnedEventFilter>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        console.MapGet("config", GetConfig).RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithSummary("Lee la configuración de mensajes del evento.").Produces<PeerMessageConfig>();
        console.MapPut("config", SaveConfig).RequireAuthorization(AuthorizationPolicies.EventsWrite)
            .WithSummary("Guarda la configuración de mensajes del evento.").Produces<PeerMessageConfig>();
        console.MapGet("", List).RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithSummary("Bandeja de moderación: mensajes públicos, o los privados reportados con `status=reported`.").Produces<PeerModerationPage>();
        console.MapPost("{messageId:guid}/moderate", Moderate).RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithSummary("Aprueba, rechaza o fija un mensaje público.").Produces<PeerModerationMessage>();
        console.MapGet("wall", ProjectorWall).RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .WithSummary("Mensajes aprobados para el proyector.").Produces<IReadOnlyList<PeerWallMessage>>();
    }

    private sealed record Guest(Guid AccountId, Guid ParticipantId, PeerMessageConfig Config, DateTimeOffset EndsAt);

    /// <summary>Evento vivo, módulo encendido (cuenta o global, y el evento) y pase del evento.</summary>
    private static async Task<(Guest? Guest, IResult? Problem)> EnterAsync(
        HttpContext http, Guid eventId, IPeerMessageRepository repo,
        IFeatureSwitchRepository switches, IModalityStateStore store, CancellationToken ct)
    {
        var info = await repo.FindEventAsync(eventId, ct);
        if (info is null)
            return (null, new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem());

        var config = await repo.GetConfigAsync(eventId, ct);
        if (!config.Enabled || !await SwitchedOnAsync(switches, store, info.AccountId, ct))
            return (null, PeerMessageRules.Disabled.ToProblem());

        // El código del pase es la credencial y su entropía la fija quien carga el padrón (puede ser
        // secuencial): se frenan los intentos fallidos por IP y evento para que no se pueda barrer.
        var cache = http.RequestServices.GetRequiredService<IMemoryCache>();
        var failKey = $"peer-pass-fail:{eventId}:{QuickRaffleLimits.ClientKey(http.Connection.RemoteIpAddress)}";
        if (AttemptLimiter.IsBlocked(cache, failKey, AttemptLimiter.MaxFailedCodes))
            return (null, new BaseError("Demasiados intentos con un código que no existe. Espera unos minutos.",
                "PEER_MESSAGES_TOO_MANY_ATTEMPTS", ErrorKind.TooManyRequests).ToProblem());

        var code = http.Request.Headers[CodeHeader].ToString().Trim();
        var participantId = code.Length is 0 or > 100 ? null : await repo.FindParticipantAsync(eventId, code, ct);
        if (participantId is not { } id)
        {
            AttemptLimiter.Register(cache, failKey);
            return (null, PeerMessageRules.ParticipantNotFound.ToProblem());
        }
        return (new Guest(info.AccountId, id, config, info.EndsAt), null);
    }

    /// <summary>Nace apagado: manda el interruptor de la cuenta y, sin él, solo un global en <c>true</c>.</summary>
    private static async Task<bool> SwitchedOnAsync(
        IFeatureSwitchRepository switches, IModalityStateStore store, Guid accountId, CancellationToken ct)
    {
        if ((await AccountSwitchOverrides.LoadAsync(store, accountId, ct)).TryGetValue(FeatureSwitchSetting.PeerMessagesKey, out var own))
            return own;
        var list = await switches.ListAsync(ct);
        return list.IsSuccess && list.Value.Any(s => s.Key == FeatureSwitchSetting.PeerMessagesKey && s.Enabled);
    }

    private static async Task<IResult> Options(
        Guid eventId, HttpContext http, IPeerMessageRepository repo,
        IFeatureSwitchRepository switches, IModalityStateStore store, TimeProvider clock, CancellationToken ct)
    {
        var (guest, problem) = await EnterAsync(http, eventId, repo, switches, store, ct);
        return guest is null
            ? problem!
            : Results.Ok(new PeerMessageOptions(
                guest.Config.VisibilityMode, guest.Config.AllowAnonymous, guest.Config.MaxLength,
                PeerMessageRules.IsClosed(guest.EndsAt, clock.GetUtcNow())));
    }

    private static async Task<IResult> SearchPeers(
        Guid eventId, string? q, HttpContext http, IPeerMessageRepository repo,
        IFeatureSwitchRepository switches, IModalityStateStore store, CancellationToken ct)
    {
        var (guest, problem) = await EnterAsync(http, eventId, repo, switches, store, ct);
        if (guest is null)
            return problem!;
        var query = q?.Trim() ?? string.Empty;
        if (query.Length is < PeerMessageRules.MinSearchLength or > 80)
            return Results.Ok(Array.Empty<PeerRecipient>());

        // Sin tope, un pase válido barrería el padrón con consultas de pocas letras.
        var cache = http.RequestServices.GetRequiredService<IMemoryCache>();
        var searchKey = $"peer-search:{guest.ParticipantId}";
        if (AttemptLimiter.IsBlocked(cache, searchKey, AttemptLimiter.MaxSearches))
            return new BaseError("Demasiadas búsquedas. Espera unos minutos.",
                "PEER_MESSAGES_TOO_MANY_ATTEMPTS", ErrorKind.TooManyRequests).ToProblem();
        AttemptLimiter.Register(cache, searchKey);

        var found = await repo.SearchAsync(eventId, guest.ParticipantId, query, ct);
        return Results.Ok(found);
    }

    private static async Task<IResult> Send(
        Guid eventId, [FromBody] SendPeerMessageRequest request, HttpContext http, IPeerMessageRepository repo,
        IFeatureSwitchRepository switches, IModalityStateStore store, TimeProvider clock, CancellationToken ct)
    {
        var (guest, problem) = await EnterAsync(http, eventId, repo, switches, store, ct);
        if (guest is null)
            return problem!;
        if (PeerMessageRules.IsClosed(guest.EndsAt, clock.GetUtcNow()))
            return PeerMessageRules.Closed.ToProblem();

        var invalid = PeerMessageRules.ValidateSend(
            guest.Config, guest.ParticipantId, request.RecipientParticipantId, request.Body, request.Visibility, request.IsAnonymous);
        if (invalid is not null)
            return invalid.ToProblem();

        var sent = await repo.SendAsync(
            guest.AccountId, guest.Config, guest.ParticipantId, request.RecipientParticipantId,
            request.Body!, request.Visibility!, request.IsAnonymous, ct);
        return sent.IsSuccess ? Results.Json(sent.Value, statusCode: StatusCodes.Status201Created) : sent.Error.ToProblem();
    }

    private static async Task<IResult> Report(
        Guid eventId, Guid messageId, HttpContext http, IPeerMessageRepository repo,
        IFeatureSwitchRepository switches, IModalityStateStore store, CancellationToken ct)
    {
        var (guest, problem) = await EnterAsync(http, eventId, repo, switches, store, ct);
        if (guest is null)
            return problem!;
        return await repo.ReportAsync(eventId, guest.ParticipantId, messageId, ct)
            ? Results.NoContent()
            : PeerMessageRules.MessageNotFound.ToProblem();
    }

    private static async Task<IResult> Inbox(
        Guid eventId, HttpContext http, IPeerMessageRepository repo,
        IFeatureSwitchRepository switches, IModalityStateStore store, CancellationToken ct)
    {
        var (guest, problem) = await EnterAsync(http, eventId, repo, switches, store, ct);
        return guest is null ? problem! : Results.Ok(await repo.InboxAsync(eventId, guest.ParticipantId, ct));
    }

    private static async Task<IResult> GuestWall(
        Guid eventId, HttpContext http, IPeerMessageRepository repo,
        IFeatureSwitchRepository switches, IModalityStateStore store, CancellationToken ct)
    {
        var (guest, problem) = await EnterAsync(http, eventId, repo, switches, store, ct);
        if (guest is null)
            return problem!;
        IReadOnlyList<PeerWallMessage> wall = guest.Config.VisibilityMode == PeerMessageModes.PrivateOnly
            ? []
            : await repo.WallAsync(eventId, null, ct);
        return Results.Ok(wall);
    }

    private static async Task<IResult> GetConfig(Guid eventId, IPeerMessageRepository repo, CancellationToken ct) =>
        Results.Ok(await repo.GetConfigAsync(eventId, ct));

    private static async Task<IResult> SaveConfig(
        Guid eventId, [FromBody] SavePeerMessageConfigRequest request, IPeerMessageRepository repo,
        ICurrentAccount account, ICurrentUser user, CancellationToken ct)
    {
        var config = new PeerMessageConfig(
            eventId, request.Enabled, request.VisibilityMode, request.AllowAnonymous,
            request.MaxMessagesPerSender, request.CooldownSeconds, request.MaxLength, null);
        if (PeerMessageRules.ValidateConfig(config) is { } invalid)
            return invalid.ToProblem();
        return Results.Ok(await repo.SaveConfigAsync(account.AccountId, user.Id, config, ct));
    }

    private static async Task<IResult> List(
        Guid eventId, string? status, int? page, int? pageSize, IPeerMessageRepository repo, CancellationToken ct) =>
        Results.Ok(await repo.ListPublicAsync(
            eventId, status, Math.Clamp(page ?? 1, 1, 10_000), Math.Clamp(pageSize ?? 30, 1, 100), ct));

    private static async Task<IResult> Moderate(
        Guid eventId, Guid messageId, [FromBody] ModeratePeerMessageRequest request,
        IPeerMessageRepository repo, ICurrentUser user, CancellationToken ct)
    {
        if (request.Decision is not ("approve" or "reject" or "pin" or "unpin"))
            return new BaseError("La decisión no es válida.", "PEER_MESSAGE_DECISION_INVALID", ErrorKind.Invalid).ToProblem();
        var message = await repo.ModerateAsync(eventId, messageId, user.Id, request.Decision, ct);
        return message is null ? PeerMessageRules.MessageNotFound.ToProblem() : Results.Ok(message);
    }

    private static async Task<IResult> ProjectorWall(
        Guid eventId, DateTimeOffset? since, IPeerMessageRepository repo, CancellationToken ct) =>
        Results.Ok(await repo.WallAsync(eventId, since, ct));
}

/// <summary>Cuenta intentos por clave en una ventana de 10 minutos y avisa cuándo se pasó el tope.</summary>
internal static class AttemptLimiter
{
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(10);

    /// <summary>Códigos inexistentes que se toleran por IP y evento (la fiesta sale por un solo wifi).</summary>
    public const int MaxFailedCodes = 30;

    /// <summary>Búsquedas de compañeros por pase: de sobra para escribir mensajes, poco para barrer el padrón.</summary>
    public const int MaxSearches = 60;

    private static readonly object Gate = new();

    public static bool IsBlocked(IMemoryCache cache, string key, int max) =>
        cache.TryGetValue(key, out int count) && count >= max;

    /// <summary>Cuenta un intento; el candado evita que dos peticiones simultáneas cuenten solo una.</summary>
    public static void Register(IMemoryCache cache, string key)
    {
        lock (Gate)
            cache.Set(key, (cache.TryGetValue(key, out int count) ? count : 0) + 1, Window);
    }
}
