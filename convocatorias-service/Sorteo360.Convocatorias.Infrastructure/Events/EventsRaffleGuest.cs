namespace Sorteo360.Convocatorias.Infrastructure.Events;

public sealed record EventsRaffleGuest(
    string FullName,
    string FirstName,
    string LastName,
    string Email,
    string? Company,
    string? Phone,
    string QrCode);
