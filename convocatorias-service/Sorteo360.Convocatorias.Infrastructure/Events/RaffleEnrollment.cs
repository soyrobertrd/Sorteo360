using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Convocatorias.Infrastructure.Database;

namespace Sorteo360.Convocatorias.Infrastructure.Events;

/// <summary>
/// Pasa al padrón del sorteo (events-service) a quien confirmó una invitación. Lo pendiente vive
/// en la propia inscripción: si events-service no contesta o rechaza el alta (tope del plan), la
/// fila queda sin marca y se reintenta, sin costarle nada a quien se registró.
/// </summary>
public sealed class RaffleEnrollment(
    ConvocatoriasDbContext context,
    IEventsClient events,
    TimeProvider clock,
    ILogger<RaffleEnrollment> logger)
{
    private const int BatchSize = 50;

    public async Task EnrollPendingAsync(CancellationToken cancellationToken)
    {
        // Solo las que entraron por una invitación; las altas del portal público no. Lo nunca
        // intentado va primero, para que unas filas que fallan siempre no tapen a las demás.
        var pending = await context.Registrations
            .Where(r => r.CampaignRecipientId != null && r.RaffleEnrolledAt == null)
            .OrderBy(r => r.RaffleEnrollAttemptedAt != null)
            .ThenBy(r => r.RaffleEnrollAttemptedAt)
            .ThenBy(r => r.CreatedAt)
            .Take(BatchSize)
            .ToListAsync(cancellationToken);

        foreach (var registration in pending)
        {
            registration.RaffleEnrollAttemptedAt = clock.GetUtcNow();

            try
            {
                await events.EnrollRaffleGuestAsync(
                    registration.EventId,
                    new EventsRaffleGuest(
                        $"{registration.FirstName} {registration.LastName}".Trim(),
                        registration.FirstName,
                        registration.LastName,
                        registration.EmailNormalized,
                        registration.Company,
                        registration.Phone,
                        registration.QrCode),
                    cancellationToken);

                registration.RaffleEnrolledAt = clock.GetUtcNow();
            }
            catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning(
                    exception,
                    "La inscripción {RegistrationId} sigue sin entrar al sorteo del evento {EventId}.",
                    registration.Id,
                    registration.EventId);
            }

            await context.SaveChangesAsync(cancellationToken);
        }
    }
}
