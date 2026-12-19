using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Npgsql;
using Sorteo360.Events.Core.Errors;
using Sorteo360.Events.Core.Ingest;
using Sorteo360.Events.Core.Shared;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Repositorio PostgreSQL para idempotencia, cola durable de check-in/ingesta
/// (<c>FOR UPDATE SKIP LOCKED</c>) y registro unificado de errores por etapa.
/// </summary>
public sealed class IngestRepository : IIngestRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<IngestRepository> _logger;

    public IngestRepository(EventsDbContext context, ILogger<IngestRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    public Task<Result<IdempotencyCheckResult, BaseError>> CheckIdempotencyAsync(
        Guid accountId,
        Guid eventId,
        string scope,
        string keyHash,
        string requestHash,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        return DbResult.TryAsync(_logger, "comprobar clave de idempotencia", async () =>
        {
            var existing = await _context.IdempotencyKeys
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    x => x.AccountId == accountId
                        && x.EventId == eventId
                        && x.Scope == scope
                        && x.KeyHash == keyHash
                        && x.ExpiresAt > now,
                    cancellationToken);

            if (existing is null)
                return new IdempotencyCheckResult(IsReplay: false, IsConflict: false);

            if (!string.Equals(existing.RequestHash, requestHash, StringComparison.Ordinal))
                return new IdempotencyCheckResult(IsReplay: false, IsConflict: true);

            return new IdempotencyCheckResult(
                IsReplay: true,
                IsConflict: false,
                StatusCode: existing.StatusCode,
                ResponseJson: existing.ResponseJson);
        });
    }

    public async Task<UnitResult<BaseError>> SaveIdempotencyAsync(
        Guid accountId,
        Guid eventId,
        string scope,
        string keyHash,
        string requestHash,
        int statusCode,
        string responseJson,
        DateTimeOffset now,
        TimeSpan ttl,
        CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "guardar clave de idempotencia", async () =>
        {
            var expiresAt = now.Add(ttl);
            var id = Guid.NewGuid();
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"""
                INSERT INTO events.idempotency_key
                    (id, account_id, event_id, scope, key_hash, request_hash, status_code, response_json, created_at, expires_at)
                VALUES
                    ({id}, {accountId}, {eventId}, {scope}, {keyHash}, {requestHash}, {statusCode}, {responseJson}, {now}, {expiresAt})
                ON CONFLICT (account_id, event_id, scope, key_hash)
                DO UPDATE SET
                    request_hash = EXCLUDED.request_hash,
                    status_code = EXCLUDED.status_code,
                    response_json = EXCLUDED.response_json,
                    created_at = EXCLUDED.created_at,
                    expires_at = EXCLUDED.expires_at
                WHERE events.idempotency_key.expires_at <= {now}
                """,
                cancellationToken);
            return true;
        });

        return result.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Error);
    }

    public Task<Result<CheckInQueueItem, BaseError>> EnqueueAsync(
        Guid accountId,
        Guid eventId,
        string operation,
        string source,
        string? idempotencyKeyHash,
        string payloadJson,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        return DbResult.TryAsync(_logger, "encolar registro de ingesta", async () =>
        {
            var row = new CheckInIngestQueueData
            {
                Id = Guid.NewGuid(),
                AccountId = accountId,
                EventId = eventId,
                Operation = operation,
                Source = source,
                IdempotencyKeyHash = idempotencyKeyHash,
                PayloadJson = payloadJson,
                Status = IngestQueueStatus.Pending,
                Attempts = 0,
                MaxAttempts = IngestHelpers.DefaultMaxAttempts,
                NextAttemptAt = now,
                CreatedAt = now,
            };

            _context.CheckInIngestQueue.Add(row);
            await _context.SaveChangesAsync(cancellationToken);
            return MapQueue(row);
        });
    }

    public Task<Result<IReadOnlyList<CheckInQueueItem>, BaseError>> ClaimNextBatchAsync(
        int batchSize,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        return DbResult.TryAsync<IReadOnlyList<CheckInQueueItem>>(_logger, "reclamar lote de cola de ingesta", async () =>
        {
            var rows = await _context.CheckInIngestQueue
                .FromSqlInterpolated(
                    $"""
                    UPDATE events.checkin_ingest_queue
                    SET status = {IngestQueueStatus.Processing}
                    WHERE id IN (
                        SELECT id
                        FROM events.checkin_ingest_queue
                        WHERE status = {IngestQueueStatus.Pending}
                          AND next_attempt_at <= {now}
                        ORDER BY next_attempt_at, created_at
                        LIMIT {batchSize}
                        FOR UPDATE SKIP LOCKED
                    )
                    RETURNING *
                    """)
                .AsNoTracking()
                .ToListAsync(cancellationToken);

            return rows.Select(MapQueue).ToList();
        });
    }

    public async Task<UnitResult<BaseError>> MarkCompletedAsync(
        Guid queueItemId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "marcar ítem de cola completado", async () =>
        {
            await _context.CheckInIngestQueue
                .Where(x => x.Id == queueItemId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(x => x.Status, IngestQueueStatus.Completed)
                    .SetProperty(x => x.ProcessedAt, now)
                    .SetProperty(x => x.LastErrorCode, (string?)null)
                    .SetProperty(x => x.LastErrorDetail, (string?)null),
                    cancellationToken);
            return true;
        });

        return result.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Error);
    }

    public async Task<UnitResult<BaseError>> MarkRetryOrDeadLetterAsync(
        Guid queueItemId,
        string errorCode,
        string errorDetail,
        bool isPermanent,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "reprogramar o enviar a dead-letter ítem de cola", async () =>
        {
            var row = await _context.CheckInIngestQueue.FirstOrDefaultAsync(x => x.Id == queueItemId, cancellationToken);
            if (row is null)
                return true;

            row.Attempts += 1;
            row.LastErrorCode = Truncate(errorCode, 80);
            row.LastErrorDetail = Truncate(errorDetail, 1000);

            if (isPermanent || row.Attempts >= row.MaxAttempts)
            {
                row.Status = IngestQueueStatus.DeadLetter;
                row.ProcessedAt = now;
            }
            else
            {
                row.Status = IngestQueueStatus.Pending;
                row.NextAttemptAt = now.Add(IngestHelpers.RetryDelayForAttempt(row.Attempts));
            }

            await _context.SaveChangesAsync(cancellationToken);
            return true;
        });

        return result.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Error);
    }

    public Task<Result<IngestQueueSummary, BaseError>> GetQueueSummaryAsync(
        Guid eventId,
        CancellationToken cancellationToken)
    {
        return DbResult.TryResultAsync<IngestQueueSummary>(_logger, "resumen de cola de ingesta", async () =>
        {
            if (await ResolveScopedRosterAsync(eventId, cancellationToken) is not { } rosterId)
                return Result.Failure<IngestQueueSummary, BaseError>(EventImageErrors.EventNotFound());

            var counts = await _context.CheckInIngestQueue
                .AsNoTracking()
                .Where(x => x.EventId == rosterId || x.EventId == eventId)
                .GroupBy(x => x.Status)
                .Select(g => new { Status = g.Key, Count = g.Count() })
                .ToListAsync(cancellationToken);

            var map = counts.ToDictionary(x => x.Status, x => x.Count, StringComparer.Ordinal);
            return Result.Success<IngestQueueSummary, BaseError>(new IngestQueueSummary(
                Pending: map.GetValueOrDefault(IngestQueueStatus.Pending),
                Processing: map.GetValueOrDefault(IngestQueueStatus.Processing),
                Completed: map.GetValueOrDefault(IngestQueueStatus.Completed),
                DeadLetter: map.GetValueOrDefault(IngestQueueStatus.DeadLetter)));
        });
    }

    public Task<Result<int, BaseError>> RetryDeadLettersAsync(
        Guid eventId,
        Guid? queueItemId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        return DbResult.TryResultAsync<int>(_logger, "reencolar ítems fallidos de ingesta", async () =>
        {
            if (await ResolveScopedRosterAsync(eventId, cancellationToken) is not { } rosterId)
                return Result.Failure<int, BaseError>(EventImageErrors.EventNotFound());

            var query = _context.CheckInIngestQueue
                .Where(x => (x.EventId == rosterId || x.EventId == eventId) && x.Status == IngestQueueStatus.DeadLetter);

            if (queueItemId.HasValue)
                query = query.Where(x => x.Id == queueItemId.Value);

            var updated = await query.ExecuteUpdateAsync(s => s
                .SetProperty(x => x.Status, IngestQueueStatus.Pending)
                .SetProperty(x => x.Attempts, 0)
                .SetProperty(x => x.NextAttemptAt, now)
                .SetProperty(x => x.ProcessedAt, (DateTimeOffset?)null),
                cancellationToken);

            return Result.Success<int, BaseError>(updated);
        });
    }

    public async Task<UnitResult<BaseError>> LogErrorAsync(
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
        CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "registrar error de ingesta", async () =>
        {
            _context.IngestErrorLogs.Add(new IngestErrorLogData
            {
                Id = Guid.NewGuid(),
                AccountId = accountId,
                EventId = eventId,
                Stage = Truncate(stage, 32),
                Source = Truncate(source, 32),
                IdentifierMasked = Truncate(identifierMasked, 160),
                ErrorCode = Truncate(errorCode, 80),
                ErrorMessage = Truncate(errorMessage, 1000),
                QueueItemId = queueItemId,
                Retryable = retryable,
                CreatedAt = now,
            });
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        });

        return result.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Error);
    }

    public Task<Result<PagedResult<IngestErrorEntry>, BaseError>> ListErrorsPagedAsync(
        Guid eventId,
        int page,
        int pageSize,
        string? stage,
        bool? resolved,
        CancellationToken cancellationToken)
    {
        return DbResult.TryResultAsync<PagedResult<IngestErrorEntry>>(_logger, "listar errores de ingesta", async () =>
        {
            if (await ResolveScopedRosterAsync(eventId, cancellationToken) is not { } rosterId)
                return Result.Failure<PagedResult<IngestErrorEntry>, BaseError>(EventImageErrors.EventNotFound());

            var query = _context.IngestErrorLogs
                .AsNoTracking()
                .Where(x => x.EventId == rosterId || x.EventId == eventId);

            if (!string.IsNullOrWhiteSpace(stage))
                query = query.Where(x => x.Stage == stage.Trim());

            if (resolved == true)
                query = query.Where(x => x.ResolvedAt != null);
            else if (resolved == false)
                query = query.Where(x => x.ResolvedAt == null);

            var total = await query.CountAsync(cancellationToken);
            var rows = await query
                .OrderByDescending(x => x.CreatedAt)
                .ThenByDescending(x => x.Id)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync(cancellationToken);

            var items = rows.Select(x => new IngestErrorEntry(
                x.Id,
                x.EventId,
                x.Stage,
                x.Source,
                x.IdentifierMasked,
                x.ErrorCode,
                x.ErrorMessage,
                x.QueueItemId,
                x.Retryable,
                x.CreatedAt,
                x.ResolvedAt)).ToList();

            return Result.Success<PagedResult<IngestErrorEntry>, BaseError>(
                new PagedResult<IngestErrorEntry>(items, total, page, pageSize));
        });
    }

    public Task<Result<bool, BaseError>> ResolveErrorAsync(
        Guid eventId,
        Guid errorId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        return DbResult.TryResultAsync<bool>(_logger, "marcar error de ingesta como resuelto", async () =>
        {
            if (await ResolveScopedRosterAsync(eventId, cancellationToken) is not { } rosterId)
                return Result.Failure<bool, BaseError>(EventImageErrors.EventNotFound());

            var updated = await _context.IngestErrorLogs
                .Where(x => x.Id == errorId && (x.EventId == rosterId || x.EventId == eventId))
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.ResolvedAt, now), cancellationToken);

            return Result.Success<bool, BaseError>(updated > 0);
        });
    }

    public Task<Result<int, BaseError>> PurgeExpiredIdempotencyKeysAsync(
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        return DbResult.TryAsync(_logger, "purgar claves de idempotencia expiradas", async () =>
            await _context.IdempotencyKeys
                .Where(x => x.ExpiresAt <= now)
                .ExecuteDeleteAsync(cancellationToken));
    }

    private async Task<Guid?> ResolveScopedRosterAsync(Guid eventId, CancellationToken cancellationToken)
    {
        var row = await _context.Events
            .AsNoTracking()
            .Where(e => e.Id == eventId)
            .Select(e => new { e.Id, e.ParentEventId })
            .FirstOrDefaultAsync(cancellationToken);
        return row is null ? null : row.ParentEventId ?? row.Id;
    }

    private static CheckInQueueItem MapQueue(CheckInIngestQueueData row) => new(
        row.Id,
        row.AccountId,
        row.EventId,
        row.Operation,
        row.Source,
        row.IdempotencyKeyHash,
        row.PayloadJson,
        row.Status,
        row.Attempts,
        row.MaxAttempts,
        row.NextAttemptAt,
        row.LastErrorCode,
        row.LastErrorDetail,
        row.CreatedAt,
        row.ProcessedAt);

    private static string Truncate(string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];
}
