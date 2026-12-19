using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Shared;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Ingest;

/// <summary>
/// Persistencia de idempotencia, cola durable de ingesta (<c>checkin_ingest_queue</c>) y registro
/// unificado de errores (<c>ingest_error_log</c>) para registro, check-in y enrolamiento al sorteo.
/// </summary>
public interface IIngestRepository
{
    Task<Result<IdempotencyCheckResult, BaseError>> CheckIdempotencyAsync(
        Guid accountId,
        Guid eventId,
        string scope,
        string keyHash,
        string requestHash,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> SaveIdempotencyAsync(
        Guid accountId,
        Guid eventId,
        string scope,
        string keyHash,
        string requestHash,
        int statusCode,
        string responseJson,
        DateTimeOffset now,
        TimeSpan ttl,
        CancellationToken cancellationToken);

    Task<Result<CheckInQueueItem, BaseError>> EnqueueAsync(
        Guid accountId,
        Guid eventId,
        string operation,
        string source,
        string? idempotencyKeyHash,
        string payloadJson,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<CheckInQueueItem>, BaseError>> ClaimNextBatchAsync(
        int batchSize,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> MarkCompletedAsync(
        Guid queueItemId,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> MarkRetryOrDeadLetterAsync(
        Guid queueItemId,
        string errorCode,
        string errorDetail,
        bool isPermanent,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<Result<IngestQueueSummary, BaseError>> GetQueueSummaryAsync(
        Guid eventId,
        CancellationToken cancellationToken);

    Task<Result<int, BaseError>> RetryDeadLettersAsync(
        Guid eventId,
        Guid? queueItemId,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> LogErrorAsync(
        Guid accountId,
        Guid eventId,
        string stage,
        string source,
        string identifierMasked,
        string errorCode,
        string errorMessage,
        Guid? queueItemId,
        bool retryable,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<Result<PagedResult<IngestErrorEntry>, BaseError>> ListErrorsPagedAsync(
        Guid eventId,
        int page,
        int pageSize,
        string? stage,
        bool? resolved,
        CancellationToken cancellationToken);

    Task<Result<bool, BaseError>> ResolveErrorAsync(
        Guid eventId,
        Guid errorId,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<Result<int, BaseError>> PurgeExpiredIdempotencyKeysAsync(
        DateTimeOffset now,
        CancellationToken cancellationToken);
}
