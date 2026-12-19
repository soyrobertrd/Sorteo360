using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Ingest;

namespace Sorteo360.Events.Infrastructure.Ingest;

/// <summary>
/// Consume en segundo plano la cola durable <c>checkin_ingest_queue</c> con reintentos automáticos
/// y purga periódicamente las claves de idempotencia expiradas.
/// </summary>
public sealed class CheckInQueueWorker : BackgroundService
{
    private const int BatchSize = 50;
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(1);
    private static readonly TimeSpan PurgeInterval = TimeSpan.FromHours(1);

    private readonly IServiceScopeFactory _scopes;
    private readonly TimeProvider _clock;
    private readonly ILogger<CheckInQueueWorker> _logger;
    private DateTimeOffset _lastPurgeAt = DateTimeOffset.MinValue;

    public CheckInQueueWorker(
        IServiceScopeFactory scopes,
        TimeProvider clock,
        ILogger<CheckInQueueWorker> logger)
    {
        _scopes = scopes;
        _clock = clock;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PollInterval);
        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    await ProcessOnceAsync(stoppingToken);

                    var now = _clock.GetUtcNow();
                    if (now - _lastPurgeAt >= PurgeInterval)
                    {
                        await using var purgeScope = _scopes.CreateAsyncScope();
                        await purgeScope.ServiceProvider
                            .GetRequiredService<IIngestRepository>()
                            .PurgeExpiredIdempotencyKeysAsync(now, stoppingToken);
                        _lastPurgeAt = now;
                    }
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    _logger.LogWarning(ex, "Falló una vuelta del worker de cola de ingesta.");
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Apagado ordenado: los ítems pendientes permanecen en PostgreSQL.
        }
    }

    /// <summary>Reclama y procesa un lote de la cola; útil también en pruebas de integración.</summary>
    public async Task<int> ProcessOnceAsync(CancellationToken cancellationToken)
    {
        await using var claimScope = _scopes.CreateAsyncScope();
        var claimed = await claimScope.ServiceProvider
            .GetRequiredService<IIngestRepository>()
            .ClaimNextBatchAsync(BatchSize, _clock.GetUtcNow(), cancellationToken);

        if (claimed.IsFailure || claimed.Value.Count == 0)
            return 0;

        foreach (var item in claimed.Value)
        {
            await using var itemScope = _scopes.CreateAsyncScope();
            var processor = itemScope.ServiceProvider.GetRequiredService<IngestQueueProcessor>();
            await processor.ProcessItemAsync(item, cancellationToken);
        }

        return claimed.Value.Count;
    }
}
