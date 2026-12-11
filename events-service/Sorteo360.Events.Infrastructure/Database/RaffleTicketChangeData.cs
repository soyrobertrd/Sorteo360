namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Entidad de <c>events.raffle_ticket_change</c>. Sin clave foránea al participante: el historial
/// sobrevive a que lo quiten o a que se reemplace el padrón.
/// </summary>
internal sealed class RaffleTicketChangeData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string IdentityKey { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public int PreviousTickets { get; set; }
    public int NewTickets { get; set; }
    public Guid? ChangedById { get; set; }
    public string? ChangedByName { get; set; }
    public string Source { get; set; } = string.Empty;
    public DateTimeOffset ChangedAt { get; set; }
}
