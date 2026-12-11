namespace Sorteo360.Events.Core.Raffles;

/// <summary>Un cambio en los boletos de una persona del padrón: de cuántos a cuántos, quién y cuándo.</summary>
public sealed record RaffleTicketChange(
    string FullName,
    int PreviousTickets,
    int NewTickets,
    string? ChangedByName,
    string Source,
    DateTimeOffset ChangedAt);
