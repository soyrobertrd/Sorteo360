using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Core.Errors;

/// <summary>
/// Error de validación de respuestas contra el esquema de formulario dinámico (Fase 2, §1.3).
/// </summary>
public sealed record FormValidationError(string ErrorCode, string? Field, string ValidationMessage)
    : BaseError(
        Field is null ? ValidationMessage : $"{ValidationMessage} (field: {Field})",
        ErrorCode,
        ErrorKind.Invalid);

/// <summary>
/// La inscripción aún no está aprobada para emitir o usar un QR en puerta (Fase 2, §2.2).
/// </summary>
public sealed record ApprovalRequiredError()
    : BaseError(
        "La inscripción requiere aprobación antes de emitir la entrada.",
        ErrorCode,
        ErrorKind.Forbidden)
{
    public const string ErrorCode = "APPROVAL_REQUIRED";
}

/// <summary>
/// Transición de aprobación no permitida desde el estado actual (Fase 2, §2.1).
/// </summary>
public sealed record InvalidApprovalTransitionError(string CurrentStatus, string TargetStatus)
    : BaseError(
        $"No se puede cambiar el estado de aprobación de '{CurrentStatus}' a '{TargetStatus}'.",
        ErrorCode,
        ErrorKind.Conflict)
{
    public const string ErrorCode = "INVALID_APPROVAL_TRANSITION";
}

/// <summary>
/// Estado RSVP inválido (Fase 2, §2.1).
/// </summary>
public sealed record InvalidRsvpStatusError(string Status)
    : BaseError(
        $"El estado RSVP '{Status}' no es válido. Use 'rsvp_yes' o 'rsvp_no'.",
        ErrorCode,
        ErrorKind.Invalid)
{
    public const string ErrorCode = "INVALID_RSVP_STATUS";
}
