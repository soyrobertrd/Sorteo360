using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Connectors;

namespace Sorteo360.Events.Infrastructure.Connectors;

/// <summary>Cada minuto trae las listas por enlace a las que les toca, según su intervalo.</summary>
public sealed class RosterSyncWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopes;
    private readonly TimeProvider _clock;
    private readonly ILogger<RosterSyncWorker> _logger;

    public RosterSyncWorker(IServiceScopeFactory scopes, TimeProvider clock, ILogger<RosterSyncWorker> logger)
    {
        _scopes = scopes;
        _clock = clock;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await SyncDueAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogWarning(ex, "Falló la sincronización de listas por enlace.");
            }
        }
    }

    /// <summary>Una vuelta: cada conexión en su propio ámbito, para que el fallo de una no frene a las demás.</summary>
    internal async Task SyncDueAsync(CancellationToken stoppingToken)
    {
        await using var scope = _scopes.CreateAsyncScope();
        var due = await scope.ServiceProvider.GetRequiredService<IConnectorRepository>()
            .DueRosterSyncsAsync(_clock.GetUtcNow(), stoppingToken);
        if (due.IsFailure)
            return;

        foreach (var connector in due.Value)
        {
            try
            {
                await using var own = _scopes.CreateAsyncScope();
                await own.ServiceProvider.GetRequiredService<ConnectorService>()
                    .SyncRosterAsync(connector, anonymous: true, stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogWarning(ex, "Falló la sincronización de la conexión {ConnectorId}.", connector.Id);
                // Se anota para que espere su intervalo en vez de volver cada minuto.
                await using var mark = _scopes.CreateAsyncScope();
                await mark.ServiceProvider.GetRequiredService<IConnectorRepository>()
                    .MarkSyncAsync(connector.Id, _clock.GetUtcNow(), "Falló: error al sincronizar.", stoppingToken);
            }
        }
    }
}
