using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Core.Errors;

public sealed record SessionNotFoundError(string SessionId)
    : BaseError(
        $"La sesión '{SessionId}' no existe para este evento.",
        ErrorCode,
        ErrorKind.NotFound)
{
    public const string ErrorCode = "SESSION_NOT_FOUND";
}

public sealed record SessionRequiresRegistrationError(string SessionId)
    : BaseError(
        $"La sesión '{SessionId}' requiere estar registrado en el evento.",
        ErrorCode,
        ErrorKind.Forbidden)
{
    public const string ErrorCode = "SESSION_REQUIRES_REGISTRATION";
}

public sealed record SessionRequiresCheckInError(string SessionId)
    : BaseError(
        $"La sesión '{SessionId}' requiere haber realizado check-in en el evento.",
        ErrorCode,
        ErrorKind.Forbidden)
{
    public const string ErrorCode = "SESSION_REQUIRES_CHECKIN";
}

public sealed record SessionCapacityReachedError(string SessionId)
    : BaseError(
        $"La sesión '{SessionId}' ha alcanzado su capacidad máxima.",
        ErrorCode,
        ErrorKind.Conflict)
{
    public const string ErrorCode = "SESSION_CAPACITY_REACHED";
}

public sealed record SessionInvalidAccessModeError(string AccessMode)
    : BaseError(
        $"El modo de acceso '{AccessMode}' no es válido. Use 'public', 'registered_only' o 'checked_in_only'.",
        ErrorCode,
        ErrorKind.Invalid)
{
    public const string ErrorCode = "SESSION_INVALID_ACCESS_MODE";
}

public sealed record SessionAlreadyReservedError(string SessionId)
    : BaseError(
        $"Ya existe una reserva para la sesión '{SessionId}' con esta inscripción o correo.",
        ErrorCode,
        ErrorKind.Conflict)
{
    public const string ErrorCode = "SESSION_ALREADY_RESERVED";
}

public sealed record GroupRegistrationValidationError(string Message)
    : BaseError(Message, ErrorCode, ErrorKind.Invalid)
{
    public const string ErrorCode = "GROUP_REGISTRATION_INVALID";
}

public sealed record GroupRegistrationDuplicateEmailError(string Email)
    : BaseError(
        $"El correo '{Email}' ya está registrado en este evento o se repite dentro del grupo.",
        ErrorCode,
        ErrorKind.Conflict)
{
    public const string ErrorCode = "GROUP_REGISTRATION_DUPLICATE_EMAIL";
}

public sealed record ConvocatoriasDatabaseError(string Operation)
    : BaseError(
        $"No se pudo completar la operación: {Operation}.",
        ErrorCode,
        ErrorKind.Internal)
{
    public const string ErrorCode = "DATABASE_ERROR";
}
