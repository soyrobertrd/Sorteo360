using CSharpFunctionalExtensions;
using Sorteo360.Convocatorias.Core.Sessions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Core.Database;

/// <summary>
/// Persistencia de cuotas por sesión y reservas de asistentes (Fase 2).
/// </summary>
public interface ISessionQuotaRepository
{
    Task<Result<IReadOnlyList<SessionAvailability>, BaseError>> GetByEventAsync(
        Guid eventId,
        CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<SessionAvailability>, BaseError>> UpsertEventSessionsAsync(
        Guid eventId,
        IReadOnlyList<SessionQuotaInput> sessions,
        CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<SessionAvailability>, BaseError>> GetPublicAvailabilityAsync(
        Guid eventId,
        CancellationToken cancellationToken);

    Task<Result<SessionReservation, BaseError>> ReserveAsync(
        Guid eventId,
        string sessionId,
        Guid? registrationId,
        string? attendeeEmail,
        string? attendeeName,
        CancellationToken cancellationToken);
}
