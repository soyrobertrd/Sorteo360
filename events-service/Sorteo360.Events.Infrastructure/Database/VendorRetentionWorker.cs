using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Vendors;
using Sorteo360.Platform.Files;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Una vez al día borra IDs, teléfonos y placas del personal de proveedores de eventos que
/// terminaron hace más de 90 días. Quedan el nombre, la empresa y los accesos (totales).
/// </summary>
public sealed class VendorRetentionWorker : BackgroundService
{
    public const int RetentionDays = 90;

    private readonly IServiceScopeFactory _scopes;
    private readonly TimeProvider _clock;
    private readonly ILogger<VendorRetentionWorker> _logger;

    public VendorRetentionWorker(IServiceScopeFactory scopes, TimeProvider clock, ILogger<VendorRetentionWorker> logger)
    {
        _scopes = scopes;
        _clock = clock;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(24));
        do
        {
            try
            {
                await using var scope = _scopes.CreateAsyncScope();
                var repository = scope.ServiceProvider.GetRequiredService<IVendorRepository>();
                var cutoff = DateOnly.FromDateTime(_clock.GetUtcNow().UtcDateTime).AddDays(-RetentionDays);
                var purged = await repository.PurgePersonalDataAsync(cutoff, stoppingToken);
                if (purged.IsSuccess && purged.Value.Count > 0)
                {
                    // Las fotos son datos personales: se borran sus bytes, no solo el enlace.
                    var files = scope.ServiceProvider.GetRequiredService<IFileStore>();
                    foreach (var key in purged.Value.PhotoKeys)
                        await files.DiscardOrphanBytesAsync(key);
                    _logger.LogInformation(
                        "Retención de proveedores: {Count} personas sin datos personales, {Photos} fotos borradas.",
                        purged.Value.Count, purged.Value.PhotoKeys.Count);
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogWarning(ex, "Falló la retención de datos de proveedores.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
