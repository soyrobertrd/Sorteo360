using System.Text.RegularExpressions;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.PeerMessages;

public static class PeerMessageModes
{
    public const string PublicWall = "public_wall";
    public const string ModeratedWall = "moderated_wall";
    public const string PrivateOnly = "private_only";
}

public static class PeerMessageVisibility
{
    public const string Public = "public";
    public const string Private = "private";
}

public static class PeerMessageStatus
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
}

public sealed record PeerMessageConfig(
    Guid EventId,
    bool Enabled,
    string VisibilityMode,
    bool AllowAnonymous,
    int MaxMessagesPerSender,
    int CooldownSeconds,
    int MaxLength,
    DateTimeOffset? UpdatedAt)
{
    public static PeerMessageConfig Default(Guid eventId) =>
        new(eventId, false, PeerMessageModes.ModeratedWall, false, 5, 30, 280, null);
}

/// <summary>La cuenta dueña de un evento vivo y cuándo termina, para cerrar el envío.</summary>
public sealed record PeerEventInfo(Guid AccountId, DateTimeOffset EndsAt);

public sealed record PeerRecipient(Guid Id, string FullName, string? Area);

public sealed record SentPeerMessage(Guid Id, string Status, string Visibility, DateTimeOffset CreatedAt);

public sealed record PeerInboxMessage(
    Guid Id, string Body, string SenderName, bool IsAnonymous, string Visibility, string Status, bool Pinned, DateTimeOffset CreatedAt);

public sealed record PeerWallMessage(
    Guid Id, string Body, string SenderName, string RecipientName, string? RecipientArea, bool IsAnonymous, bool Pinned, DateTimeOffset CreatedAt);

public sealed record PeerModerationMessage(
    Guid Id, string SenderName, string RecipientName, string? RecipientArea, string Body, bool IsAnonymous,
    string Visibility, string Status, bool Pinned, DateTimeOffset CreatedAt, DateTimeOffset? ModeratedAt);

public sealed record PeerModerationPage(IReadOnlyList<PeerModerationMessage> Items, int Total, int Page, int PageSize);

public sealed record PeerMessageCooldownError(int RetryAfterSeconds)
    : BaseError("Espera unos segundos antes de enviar otro mensaje.", "PEER_MESSAGE_COOLDOWN", ErrorKind.TooManyRequests)
{
    public override IReadOnlyDictionary<string, object?> ProblemExtensions =>
        new Dictionary<string, object?> { ["retryAfterSeconds"] = RetryAfterSeconds };
}

public static partial class PeerMessageRules
{
    public const string AnonymousName = "Anónimo";

    public static readonly BaseError Disabled =
        new("Los mensajes entre compañeros no están habilitados.", "PEER_MESSAGES_DISABLED", ErrorKind.Conflict);

    public static readonly BaseError ParticipantNotFound =
        new("El pase no corresponde a este evento.", "PEER_MESSAGE_PARTICIPANT_NOT_FOUND", ErrorKind.NotFound);

    public static readonly BaseError RecipientNotFound =
        new("El compañero no está en este evento.", "PEER_MESSAGE_RECIPIENT_NOT_FOUND", ErrorKind.NotFound);

    public static readonly BaseError MessageNotFound =
        new("El mensaje no existe.", "PEER_MESSAGE_NOT_FOUND", ErrorKind.NotFound);

    public static readonly BaseError SenderBlocked =
        new("El organizador bloqueó tus mensajes en este evento.", "PEER_MESSAGE_SENDER_BLOCKED", ErrorKind.Forbidden);

    public static readonly BaseError LimitReached =
        new("Alcanzaste el límite de mensajes del evento.", "PEER_MESSAGE_LIMIT_REACHED", ErrorKind.TooManyRequests);

    /// <summary>El envío cierra unas horas después del evento (el mismo margen que las puertas); leer sigue abierto.</summary>
    public static readonly TimeSpan SendingGrace = TimeSpan.FromHours(4);

    public static bool IsClosed(DateTimeOffset endsAt, DateTimeOffset now) => now > endsAt + SendingGrace;

    public static readonly BaseError Closed =
        new("El evento terminó: ya no se pueden enviar mensajes.", "PEER_MESSAGES_CLOSED", ErrorKind.Conflict);

    [GeneratedRegex(@"<\s*[/!]?\s*[a-zA-Z]")]
    private static partial Regex Markup();

    public static BaseError? ValidateConfig(PeerMessageConfig c) =>
        c.VisibilityMode is PeerMessageModes.PublicWall or PeerMessageModes.ModeratedWall or PeerMessageModes.PrivateOnly
        && c.MaxMessagesPerSender is >= 1 and <= 50
        && c.CooldownSeconds is >= 0 and <= 600
        && c.MaxLength is >= 40 and <= 500
            ? null
            : new BaseError("La configuración de mensajes no es válida.", "PEER_MESSAGE_CONFIG_INVALID", ErrorKind.Invalid);

    /// <summary>Valida lo que llega; el límite y el enfriamiento se comprueban con el historial en la base.</summary>
    public static BaseError? ValidateSend(
        PeerMessageConfig config, Guid senderId, Guid recipientId, string? body, string? visibility, bool isAnonymous)
    {
        if (senderId == recipientId)
            return new BaseError("No puedes enviarte un mensaje a ti mismo.", "PEER_MESSAGE_SELF_NOT_ALLOWED", ErrorKind.Invalid);
        var text = body?.Trim() ?? string.Empty;
        if (text.Length == 0 || text.Length > config.MaxLength || Markup().IsMatch(text))
            return new BaseError("El mensaje está vacío, es muy largo o contiene etiquetas.", "PEER_MESSAGE_BODY_INVALID", ErrorKind.Invalid);
        if (visibility is not (PeerMessageVisibility.Public or PeerMessageVisibility.Private))
            return new BaseError("La visibilidad no es válida.", "PEER_MESSAGE_VISIBILITY_INVALID", ErrorKind.Invalid);
        if (visibility == PeerMessageVisibility.Public && config.VisibilityMode == PeerMessageModes.PrivateOnly)
            return new BaseError("Este evento solo admite mensajes privados.", "PEER_MESSAGE_PUBLIC_DISABLED", ErrorKind.Conflict);
        if (isAnonymous && !config.AllowAnonymous)
            return new BaseError("Este evento no admite mensajes anónimos.", "PEER_MESSAGE_ANONYMOUS_DISABLED", ErrorKind.Invalid);
        return null;
    }

    /// <summary>Letras mínimas para buscar a un compañero: con menos, el listado del padrón sale casi completo.</summary>
    public const int MinSearchLength = 3;

    /// <summary>Todo lo que va al proyector se modera primero, sea cual sea el modo guardado (`public_wall` es legado).</summary>
    public static string InitialStatus(PeerMessageConfig config, string visibility) =>
        visibility == PeerMessageVisibility.Public ? PeerMessageStatus.Pending : PeerMessageStatus.Approved;
}

/// <summary>
/// Las operaciones del asistente filtran por evento y no por cuenta (la ruta es anónima); las de
/// consola van detrás de <c>OwnedEventFilter</c>.
/// </summary>
public interface IPeerMessageRepository
{
    /// <summary>La cuenta dueña de un evento vivo (no borrado ni cancelado) y su cierre.</summary>
    Task<PeerEventInfo?> FindEventAsync(Guid eventId, CancellationToken ct);

    Task<PeerMessageConfig> GetConfigAsync(Guid eventId, CancellationToken ct);

    Task<PeerMessageConfig> SaveConfigAsync(Guid accountId, Guid userId, PeerMessageConfig config, CancellationToken ct);

    Task<Guid?> FindParticipantAsync(Guid eventId, string qrCode, CancellationToken ct);

    Task<IReadOnlyList<PeerRecipient>> SearchAsync(Guid eventId, Guid selfId, string query, CancellationToken ct);

    Task<Result<SentPeerMessage, BaseError>> SendAsync(
        Guid accountId, PeerMessageConfig config, Guid senderId, Guid recipientId,
        string body, string visibility, bool isAnonymous, CancellationToken ct);

    /// <summary>El destinatario reporta un mensaje privado que recibió. Falso si no es suyo o no existe.</summary>
    Task<bool> ReportAsync(Guid eventId, Guid participantId, Guid messageId, CancellationToken ct);

    Task<IReadOnlyList<PeerInboxMessage>> InboxAsync(Guid eventId, Guid participantId, CancellationToken ct);

    Task<IReadOnlyList<PeerWallMessage>> WallAsync(Guid eventId, DateTimeOffset? since, CancellationToken ct);

    Task<PeerModerationPage> ListPublicAsync(Guid eventId, string? status, int page, int pageSize, CancellationToken ct);

    Task<PeerModerationMessage?> ModerateAsync(Guid eventId, Guid messageId, Guid userId, string decision, CancellationToken ct);
}
