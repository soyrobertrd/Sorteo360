using System.Security.Cryptography;
using System.Text;

namespace Sorteo360.Events.Core.Ingest;

public static class IngestOperation
{
    public const string Registration = "registration";
    public const string CheckIn = "check_in";
    public const string UpsertCheckIn = "upsert_check_in";

    public static bool IsValid(string? value) =>
        value is Registration or CheckIn or UpsertCheckIn;
}

public static class IngestQueueStatus
{
    public const string Pending = "pending";
    public const string Processing = "processing";
    public const string Completed = "completed";
    public const string DeadLetter = "dead_letter";
}

public static class IngestErrorStage
{
    public const string Registration = "registration";
    public const string CheckIn = "check_in";
    public const string RaffleEnrollment = "raffle_enrollment";

    public static bool IsValid(string? value) =>
        value is Registration or CheckIn or RaffleEnrollment;
}

public static class IngestSource
{
    public const string Webhook = "webhook";
    public const string Door = "door";
    public const string Connector = "connector";
    public const string Portal = "portal";
    public const string Import = "import";
    public const string Invitation = "invitation";
}

public sealed record IdempotencyRecord(
    Guid Id,
    Guid AccountId,
    Guid EventId,
    string Scope,
    string KeyHash,
    string RequestHash,
    int StatusCode,
    string ResponseJson,
    DateTimeOffset CreatedAt,
    DateTimeOffset ExpiresAt);

public sealed record IdempotencyCheckResult(
    bool IsReplay,
    bool IsConflict,
    int? StatusCode = null,
    string? ResponseJson = null);

public sealed record CheckInQueueItem(
    Guid Id,
    Guid AccountId,
    Guid EventId,
    string Operation,
    string Source,
    string? IdempotencyKeyHash,
    string PayloadJson,
    string Status,
    int Attempts,
    int MaxAttempts,
    DateTimeOffset NextAttemptAt,
    string? LastErrorCode,
    string? LastErrorDetail,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ProcessedAt);

public sealed record IngestQueueSummary(
    int Pending,
    int Processing,
    int Completed,
    int DeadLetter);

public sealed record IngestErrorEntry(
    Guid Id,
    Guid EventId,
    string Stage,
    string Source,
    string IdentifierMasked,
    string ErrorCode,
    string ErrorMessage,
    Guid? QueueItemId,
    bool Retryable,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ResolvedAt);

public static class IngestHelpers
{
    public const int DefaultMaxAttempts = 5;
    public static readonly TimeSpan DefaultIdempotencyTtl = TimeSpan.FromHours(48);

    public static string Sha256Hex(string input) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(input)));

    public static string Sha256Hex(ReadOnlySpan<byte> bytes) =>
        Convert.ToHexStringLower(SHA256.HashData(bytes));

    /// <summary>Backoff exponencial determinístico para reintentos de cola: 5s, 15s, 45s, 2m, 5m.</summary>
    public static TimeSpan RetryDelayForAttempt(int attemptNumber) => attemptNumber switch
    {
        <= 1 => TimeSpan.FromSeconds(5),
        2 => TimeSpan.FromSeconds(15),
        3 => TimeSpan.FromSeconds(45),
        4 => TimeSpan.FromMinutes(2),
        _ => TimeSpan.FromMinutes(5),
    };

    /// <summary>Enmascara correo o identificador para guardarlo en el log de errores sin filtrar PII.</summary>
    public static string MaskIdentifier(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return "(sin identificador)";

        var trimmed = raw.Trim();
        var at = trimmed.IndexOf('@', StringComparison.Ordinal);
        if (at > 0)
        {
            var local = trimmed[..at];
            var domain = trimmed[(at + 1)..];
            var visible = local.Length <= 2 ? local[..1] : local[..2];
            return $"{visible}***@{domain}";
        }

        if (trimmed.Length <= 4)
            return trimmed;

        return trimmed.Length <= 10
            ? $"{trimmed[..2]}***{trimmed[^2..]}"
            : $"{trimmed[..3]}***{trimmed[^4..]}";
    }
}
