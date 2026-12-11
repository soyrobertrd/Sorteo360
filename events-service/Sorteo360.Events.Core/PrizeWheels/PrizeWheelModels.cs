using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.PrizeWheels;

public static class PrizeWheelParticipationModes
{
    public const string GuestList = "guest_list";
    public const string CheckedIn = "checked_in";
    public const string PublicRegistration = "public_registration";
    public const string PublicQueue = "public_queue";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        GuestList,
        CheckedIn,
        PublicRegistration,
        PublicQueue,
    };

    public static bool IsValid(string? mode) => !string.IsNullOrWhiteSpace(mode) && All.Contains(mode);
}

public static class PrizeWheelCategories
{
    public const string Strong = "strong";
    public const string Promo = "promo";
    public const string Retry = "retry";
    public const string None = "none";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        Strong,
        Promo,
        Retry,
        None,
    };

    public static bool IsValid(string? category) => !string.IsNullOrWhiteSpace(category) && All.Contains(category);
    public static bool IsPrize(string? category) => category is Strong or Promo;
}

public static class PrizeWheelErrors
{
    public static BaseError NotFound() => new(
        "No se encontró la ruleta de premios.",
        "WHEEL_NOT_FOUND",
        ErrorKind.NotFound);

    public static BaseError EventNotFound() => new(
        "No se encontró el evento.",
        "EVENT_NOT_FOUND",
        ErrorKind.NotFound);

    public static BaseError NotOpen() => new(
        "La ruleta está cerrada en este momento.",
        "WHEEL_NOT_OPEN",
        ErrorKind.Conflict);

    public static BaseError AttemptsExhausted(int maxAttempts) => new(
        maxAttempts == 1
            ? "Esta persona ya usó su intento en la ruleta."
            : $"Esta persona ya usó sus {maxAttempts} intentos en la ruleta.",
        "WHEEL_ATTEMPTS_EXHAUSTED",
        ErrorKind.Conflict);

    public static BaseError NotCheckedIn() => new(
        "Esta persona todavía no tiene check-in registrado en el evento.",
        "WHEEL_NOT_CHECKED_IN",
        ErrorKind.Conflict);

    public static BaseError PersonNotFound() => new(
        "No encontramos a esta persona en el padrón o registro de la ruleta.",
        "WHEEL_PERSON_NOT_FOUND",
        ErrorKind.NotFound);

    public static BaseError IdentifierRequired() => new(
        "Debes identificar a la persona antes de girar la ruleta.",
        "WHEEL_IDENTIFIER_REQUIRED",
        ErrorKind.Invalid);

    public static BaseError InvalidConfiguration(string message) => new(
        message,
        "WHEEL_INVALID_CONFIG",
        ErrorKind.Invalid);

    public static BaseError PublicRegistrationDisabled() => new(
        "Esta ruleta no tiene registro público habilitado.",
        "WHEEL_PUBLIC_REGISTRATION_DISABLED",
        ErrorKind.Conflict);

    public static BaseError ConsentRequired() => new(
        "Debes aceptar el consentimiento para participar.",
        "WHEEL_CONSENT_REQUIRED",
        ErrorKind.Invalid);

    public static BaseError PhoneAlreadyRegistered() => new(
        "Este número de teléfono ya está registrado en esta ruleta.",
        "WHEEL_PHONE_ALREADY_REGISTERED",
        ErrorKind.Conflict);

    public static BaseError SpinNotFound() => new(
        "No se encontró el giro indicado.",
        "WHEEL_SPIN_NOT_FOUND",
        ErrorKind.NotFound);

    public static BaseError SpinNotPrize() => new(
        "Este giro no corresponde a un premio entregable.",
        "WHEEL_SPIN_NOT_PRIZE",
        ErrorKind.Conflict);
}

public sealed record PrizeWheelSegment(
    Guid Id,
    Guid WheelId,
    int SortOrder,
    string Label,
    string Category,
    int InitialStock,
    int RemainingStock,
    string? Color,
    DateTimeOffset? AvailableFrom = null,
    DateTimeOffset? AvailableTo = null);

public sealed record PrizeWheelBatchProgress(
    int BatchNumber,
    int QuotaStrong,
    int QuotaPromo,
    int QuotaRetry,
    int QuotaNone,
    int UsedStrong,
    int UsedPromo,
    int UsedRetry,
    int UsedNone)
{
    public int RemainingStrong => Math.Max(0, QuotaStrong - UsedStrong);
    public int RemainingPromo => Math.Max(0, QuotaPromo - UsedPromo);
    public int RemainingRetry => Math.Max(0, QuotaRetry - UsedRetry);
    public int RemainingNone => Math.Max(0, QuotaNone - UsedNone);
    public int TotalQuota => QuotaStrong + QuotaPromo + QuotaRetry + QuotaNone;
    public int TotalUsed => UsedStrong + UsedPromo + UsedRetry + UsedNone;
    public int TotalRemaining => RemainingStrong + RemainingPromo + RemainingRetry + RemainingNone;
}

public sealed record PrizeWheel(
    Guid Id,
    Guid EventId,
    Guid AccountId,
    string Name,
    bool IsOpen,
    string ParticipationMode,
    int MaxAttemptsPerPerson,
    int QuotaStrong,
    int QuotaPromo,
    int QuotaRetry,
    int QuotaNone,
    int CurrentBatchNumber,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<PrizeWheelSegment> Segments,
    PrizeWheelBatchProgress BatchProgress,
    int TotalSpins,
    int TotalDelivered,
    int TotalRegisteredPlayers,
    string? TermsText = null);

public sealed record PrizeWheelPlayer(
    Guid Id,
    Guid WheelId,
    string FullName,
    string Phone,
    string? Email,
    string TurnCode,
    bool ConsentAccepted,
    DateTimeOffset ConsentAcceptedAt,
    DateTimeOffset CreatedAt);

public sealed record PrizeWheelSpin(
    Guid Id,
    Guid WheelId,
    int BatchNumber,
    Guid? SegmentId,
    string SegmentLabel,
    string Category,
    string BatchSlotCategory,
    string? PersonKey,
    string? PersonName,
    string? PersonIdentifier,
    Guid? ParticipantId,
    Guid? PlayerId,
    string? ClaimCode,
    bool Delivered,
    DateTimeOffset? DeliveredAt,
    Guid? DeliveredById,
    string? DeliveredByName,
    Guid? SpunById,
    DateTimeOffset SpunAt,
    Guid RequestId);

public sealed record PrizeWheelIdentifiedPerson(
    string PersonKey,
    string FullName,
    string Identifier,
    int AttemptsUsed,
    int MaxAttempts,
    int AttemptsRemaining,
    Guid? ParticipantId,
    Guid? PlayerId);

public sealed record PrizeWheelPublicInfo(
    Guid WheelId,
    string WheelName,
    string EventName,
    bool IsOpen,
    bool AllowsPublicRegistration,
    string? TermsText = null);

public sealed record PrizeWheelSegmentInput(
    Guid? Id,
    string Label,
    string Category,
    int InitialStock,
    int? RemainingStock,
    string? Color,
    DateTimeOffset? AvailableFrom = null,
    DateTimeOffset? AvailableTo = null);

public sealed record SavePrizeWheelInput(
    string Name,
    string ParticipationMode,
    int MaxAttemptsPerPerson,
    int QuotaStrong,
    int QuotaPromo,
    int QuotaRetry,
    int QuotaNone,
    IReadOnlyList<PrizeWheelSegmentInput> Segments,
    string? TermsText = null);

public sealed record RegisterPrizeWheelPlayerInput(
    string FullName,
    string Phone,
    string? Email,
    bool ConsentAccepted);
