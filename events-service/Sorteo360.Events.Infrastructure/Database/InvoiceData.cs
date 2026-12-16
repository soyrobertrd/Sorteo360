namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class InvoicePromoData
{
    public Guid EventId { get; set; }
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
    public string TermsText { get; set; } = null!;
    public int? DailyFlagThreshold { get; set; }
    public decimal? HighAmountFlag { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public Guid UpdatedById { get; set; }
}

internal sealed class InvoiceSubmissionData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string TrackingCode { get; set; } = null!;
    public string Ncf { get; set; } = null!;
    public decimal Amount { get; set; }
    public string FullName { get; set; } = null!;
    public string Cedula { get; set; } = null!;
    public string Phone { get; set; } = null!;
    public string Email { get; set; } = null!;
    public string Status { get; set; } = null!;
    public string? RejectReason { get; set; }
    public int Tickets { get; set; }
    public Guid FileId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
    public Guid? ReviewedById { get; set; }
}
