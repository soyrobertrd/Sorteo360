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
                await using var scope = _scopes.CreateAsyncScope();
                var repository = scope.ServiceProvider.GetRequiredService<IConnectorRepository>();
                var service = scope.ServiceProvider.GetRequiredService<ConnectorService>();
                var due = await repository.DueRosterSyncsAsync(_clock.GetUtcNow(), stoppingToken);
                if (due.IsFailure)
                    continue;
                foreach (var connector in due.Value)
                    await service.SyncRosterAsync(connector, anonymous: true, stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogWarning(ex, "Falló la sincronización de listas por enlace.");
            }
        }
    }
}
