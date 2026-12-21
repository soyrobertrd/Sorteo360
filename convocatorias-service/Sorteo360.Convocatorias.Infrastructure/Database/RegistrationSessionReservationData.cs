namespace Sorteo360.Convocatorias.Infrastructure.Database;

/// <summary>
/// Fila de <c>convocatorias.registration_session_reservation</c> (Fase 2).
/// </summary>
internal sealed class RegistrationSessionReservationData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public required string SessionId { get; set; }
    public Guid? RegistrationId { get; set; }
    public string? AttendeeEmail { get; set; }
    public string? AttendeeName { get; set; }
    public DateTimeOffset ReservedAt { get; set; }
}
