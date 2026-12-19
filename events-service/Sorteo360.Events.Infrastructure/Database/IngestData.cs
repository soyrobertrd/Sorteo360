namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class IdempotencyKeyData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public string Scope { get; set; } = string.Empty;
    public string KeyHash { get; set; } = string.Empty;
    public string RequestHash { get; set; } = string.Empty;
    public int StatusCode { get; set; }
    public string ResponseJson { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
}

internal sealed class CheckInIngestQueueData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public string Operation { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string? IdempotencyKeyHash { get; set; }
    public string PayloadJson { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public int Attempts { get; set; }
    public int MaxAttempts { get; set; }
    public DateTimeOffset NextAttemptAt { get; set; }
    public string? LastErrorCode { get; set; }
    public string? LastErrorDetail { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ProcessedAt { get; set; }
}

internal sealed class IngestErrorLogData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public string Stage { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string IdentifierMasked { get; set; } = string.Empty;
    public string ErrorCode { get; set; } = string.Empty;
    public string ErrorMessage { get; set; } = string.Empty;
    public Guid? QueueItemId { get; set; }
    public bool Retryable { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ResolvedAt { get; set; }
}
