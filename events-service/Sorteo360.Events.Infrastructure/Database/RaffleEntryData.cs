namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class EntryRuleData
{
    public Guid EventId { get; set; }
    public decimal? AmountPerTicket { get; set; }
    public int? PointsPerTicket { get; set; }
    public int? MaxTicketsPerEntry { get; set; }
    public int? MaxTicketsPerPerson { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public Guid UpdatedById { get; set; }
}

internal sealed class RaffleEntryData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }

    /// <summary>Sin clave foránea: la factura queda aunque la persona salga del padrón.</summary>
    public Guid? ParticipantId { get; set; }

    public string Reference { get; set; } = null!;
    public string IdentityKey { get; set; } = null!;
    public decimal? Amount { get; set; }
    public int? Points { get; set; }
    public int Tickets { get; set; }
    public bool Capped { get; set; }
    public Guid ApiKeyId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? VoidedAt { get; set; }
    public string? VoidReason { get; set; }
}
