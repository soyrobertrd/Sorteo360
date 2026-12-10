using Sorteo360.Convocatorias.Infrastructure.Events;

namespace Sorteo360.Convocatorias.Web.Handoff;

/// <summary>Cada pocos segundos inscribe en el sorteo a los invitados que confirmaron.</summary>
public sealed class RaffleEnrollmentWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<RaffleEnrollmentWorker> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromSeconds(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);

        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    await using var scope = scopeFactory.CreateAsyncScope();
                    await scope.ServiceProvider.GetRequiredService<RaffleEnrollment>().EnrollPendingAsync(stoppingToken);
                }
                catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
                {
                    logger.LogError(exception, "La pasada de inscripción en sorteos falló.");
                }
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // El host se está parando: lo pendiente queda en la base.
        }
    }
}
