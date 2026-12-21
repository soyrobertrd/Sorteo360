namespace Sorteo360.Convocatorias.Core.Registrations;

/// <summary>
/// Estados de aprobación de una inscripción (Fase 2, §2.1).
/// Ortogonales al estado RSVP (<see cref="RegistrationRsvpStatus"/>).
/// </summary>
public static class RegistrationApprovalStatus
{
    public const string PendingApproval = "pending_approval";
    public const string Approved = "approved";
    public const string Rejected = "rejected";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        PendingApproval,
        Approved,
        Rejected,
    };

    public static bool IsValid(string? status) =>
        status is not null && All.Contains(status);

    /// <summary>
    /// Transiciones permitidas: <c>pending_approval -> approved</c> y
    /// <c>pending_approval -> rejected</c> (idempotentes si ya están en el estado destino).
    /// </summary>
    public static bool CanTransition(string current, string target)
    {
        if (!IsValid(current) || !IsValid(target))
            return false;

        if (string.Equals(current, target, StringComparison.Ordinal))
            return true;

        return string.Equals(current, PendingApproval, StringComparison.Ordinal)
            && (string.Equals(target, Approved, StringComparison.Ordinal)
                || string.Equals(target, Rejected, StringComparison.Ordinal));
    }
}

/// <summary>
/// Estados de respuesta RSVP de una inscripción (Fase 2, §2.1).
/// </summary>
public static class RegistrationRsvpStatus
{
    public const string NoResponse = "no_response";
    public const string Yes = "rsvp_yes";
    public const string No = "rsvp_no";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        NoResponse,
        Yes,
        No,
    };

    public static bool IsValid(string? status) =>
        status is not null && All.Contains(status);
}
