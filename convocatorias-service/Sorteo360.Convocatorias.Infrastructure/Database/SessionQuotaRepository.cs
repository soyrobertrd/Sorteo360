using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Errors;
using Sorteo360.Convocatorias.Core.Sessions;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Infrastructure.Database;

/// <inheritdoc cref="ISessionQuotaRepository" />
public sealed class SessionQuotaRepository : ISessionQuotaRepository
{
    private readonly ConvocatoriasDbContext _context;
    private readonly ILogger<SessionQuotaRepository> _logger;
    private readonly TimeProvider _clock;

    public SessionQuotaRepository(
        ConvocatoriasDbContext context,
        ILogger<SessionQuotaRepository> logger,
        TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(logger);
        ArgumentNullException.ThrowIfNull(clock);

        _context = context;
        _logger = logger;
        _clock = clock;
    }

    public Task<Result<IReadOnlyList<SessionAvailability>, BaseError>> GetByEventAsync(
        Guid eventId,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "leer las sesiones del evento", async () =>
        {
            var quotas = await _context.SessionQuotas
                .AsNoTracking()
                .Where(s => s.EventId == eventId)
                .OrderBy(s => s.SessionId)
                .ToListAsync(cancellationToken);

            var counts = await _context.RegistrationSessionReservations
                .AsNoTracking()
                .Where(r => r.EventId == eventId)
                .GroupBy(r => r.SessionId)
                .Select(g => new { SessionId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.SessionId, x => x.Count, cancellationToken);

            return (IReadOnlyList<SessionAvailability>)quotas
                .Select(q => ToAvailability(q, counts.GetValueOrDefault(q.SessionId, 0)))
                .ToList();
        });

    public Task<Result<IReadOnlyList<SessionAvailability>, BaseError>> GetPublicAvailabilityAsync(
        Guid eventId,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "leer la disponibilidad pública de sesiones", async () =>
        {
            var quotas = await _context.SessionQuotas
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(s => s.EventId == eventId)
                .OrderBy(s => s.SessionId)
                .ToListAsync(cancellationToken);

            var counts = await _context.RegistrationSessionReservations
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(r => r.EventId == eventId)
                .GroupBy(r => r.SessionId)
                .Select(g => new { SessionId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.SessionId, x => x.Count, cancellationToken);

            return (IReadOnlyList<SessionAvailability>)quotas
                .Select(q => ToAvailability(q, counts.GetValueOrDefault(q.SessionId, 0)))
                .ToList();
        });

    public async Task<Result<IReadOnlyList<SessionAvailability>, BaseError>> UpsertEventSessionsAsync(
        Guid eventId,
        IReadOnlyList<SessionQuotaInput> sessions,
        CancellationToken cancellationToken)
    {
        foreach (var input in sessions)
        {
            var mode = SessionAccessMode.Normalize(input.AccessMode);
            if (!SessionAccessMode.IsValid(mode))
                return Result.Failure<IReadOnlyList<SessionAvailability>, BaseError>(
                    new SessionInvalidAccessModeError(input.AccessMode));
        }

        var result = await DbResult.TryAsync(_logger, "guardar las sesiones del evento", async () =>
        {
            var now = _clock.GetUtcNow();
            var existing = await _context.SessionQuotas
                .Where(s => s.EventId == eventId)
                .ToDictionaryAsync(s => s.SessionId, StringComparer.Ordinal, cancellationToken);

            foreach (var input in sessions)
            {
                var sessionId = input.SessionId.Trim();
                var mode = SessionAccessMode.Normalize(input.AccessMode);

                if (existing.TryGetValue(sessionId, out var row))
                {
                    row.Name = input.Name.Trim();
                    row.Room = input.Room?.Trim();
                    row.Capacity = input.Capacity;
                    row.AccessMode = mode;
                    row.UpdatedAt = now;
                }
                else
                {
                    _context.SessionQuotas.Add(new SessionQuotaData
                    {
                        Id = Guid.CreateVersion7(),
                        AccountId = _context.CurrentAccountId,
                        EventId = eventId,
                        SessionId = sessionId,
                        Name = input.Name.Trim(),
                        Room = input.Room?.Trim(),
                        Capacity = input.Capacity,
                        AccessMode = mode,
                        CreatedAt = now,
                        UpdatedAt = now,
                    });
                }
            }

            await _context.SaveChangesAsync(cancellationToken);
            return true;
        });

        if (result.IsFailure)
            return Result.Failure<IReadOnlyList<SessionAvailability>, BaseError>(result.Error);

        return await GetByEventAsync(eventId, cancellationToken);
    }

    public async Task<Result<SessionReservation, BaseError>> ReserveAsync(
        Guid eventId,
        string sessionId,
        Guid? registrationId,
        string? attendeeEmail,
        string? attendeeName,
        CancellationToken cancellationToken)
    {
        var normalizedSessionId = sessionId.Trim();
        var normalizedEmail = string.IsNullOrWhiteSpace(attendeeEmail)
            ? null
            : attendeeEmail.Trim().ToLowerInvariant();

        var isRelational = _context.Database.IsRelational();
        await using var transaction = isRelational
            ? await _context.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            SessionQuotaData? quota;
            if (isRelational)
            {
                // Bloqueo de fila para evitar overbooking concurrente.
                quota = await _context.SessionQuotas
                    .FromSqlInterpolated($@"
                        SELECT * FROM convocatorias.session_quota
                        WHERE event_id = {eventId} AND session_id = {normalizedSessionId}
                        FOR UPDATE")
                    .IgnoreQueryFilters()
                    .FirstOrDefaultAsync(cancellationToken);
            }
            else
            {
                quota = await _context.SessionQuotas
                    .IgnoreQueryFilters()
                    .FirstOrDefaultAsync(
                        s => s.EventId == eventId && s.SessionId == normalizedSessionId,
                        cancellationToken);
            }

            if (quota is null)
                return Result.Failure<SessionReservation, BaseError>(new SessionNotFoundError(normalizedSessionId));

            // Validar reglas de acceso según access_mode.
            if (quota.AccessMode is SessionAccessMode.RegisteredOnly or SessionAccessMode.CheckedInOnly)
            {
                var registration = await FindRegistrationAsync(eventId, registrationId, normalizedEmail, cancellationToken);
                if (registration is null)
                    return Result.Failure<SessionReservation, BaseError>(
                        new SessionRequiresRegistrationError(normalizedSessionId));

                if (quota.AccessMode == SessionAccessMode.CheckedInOnly && registration.CheckedInAt is null)
                    return Result.Failure<SessionReservation, BaseError>(
                        new SessionRequiresCheckInError(normalizedSessionId));

                registrationId = registration.Id;
                normalizedEmail ??= registration.EmailNormalized;
            }

            // Validar reserva duplicada para el mismo registro o correo.
            if (registrationId is { } regId)
            {
                var exists = await _context.RegistrationSessionReservations
                    .IgnoreQueryFilters()
                    .AnyAsync(
                        r => r.EventId == eventId && r.SessionId == normalizedSessionId && r.RegistrationId == regId,
                        cancellationToken);
                if (exists)
                    return Result.Failure<SessionReservation, BaseError>(
                        new SessionAlreadyReservedError(normalizedSessionId));
            }
            else if (normalizedEmail is not null)
            {
                var exists = await _context.RegistrationSessionReservations
                    .IgnoreQueryFilters()
                    .AnyAsync(
                        r => r.EventId == eventId && r.SessionId == normalizedSessionId && r.AttendeeEmail == normalizedEmail,
                        cancellationToken);
                if (exists)
                    return Result.Failure<SessionReservation, BaseError>(
                        new SessionAlreadyReservedError(normalizedSessionId));
            }

            // Validar capacidad disponible.
            if (quota.Capacity is { } maxCapacity)
            {
                var currentCount = await _context.RegistrationSessionReservations
                    .IgnoreQueryFilters()
                    .CountAsync(
                        r => r.EventId == eventId && r.SessionId == normalizedSessionId,
                        cancellationToken);

                if (currentCount >= maxCapacity)
                    return Result.Failure<SessionReservation, BaseError>(
                        new SessionCapacityReachedError(normalizedSessionId));
            }

            var entity = new RegistrationSessionReservationData
            {
                Id = Guid.CreateVersion7(),
                AccountId = quota.AccountId,
                EventId = eventId,
                SessionId = normalizedSessionId,
                RegistrationId = registrationId,
                AttendeeEmail = normalizedEmail,
                AttendeeName = attendeeName?.Trim(),
                ReservedAt = _clock.GetUtcNow(),
            };

            _context.RegistrationSessionReservations.Add(entity);
            await _context.SaveChangesAsync(cancellationToken);

            if (transaction is not null)
                await transaction.CommitAsync(cancellationToken);

            return Result.Success<SessionReservation, BaseError>(new SessionReservation
            {
                Id = entity.Id,
                AccountId = entity.AccountId,
                EventId = entity.EventId,
                SessionId = entity.SessionId,
                RegistrationId = entity.RegistrationId,
                AttendeeEmail = entity.AttendeeEmail,
                AttendeeName = entity.AttendeeName,
                ReservedAt = entity.ReservedAt,
            });
        }
        catch (Exception ex)
        {
            if (transaction is not null)
                await transaction.RollbackAsync(cancellationToken);

            _logger.LogError(ex, "Error al reservar la sesión {SessionId} del evento {EventId}", normalizedSessionId, eventId);
            return Result.Failure<SessionReservation, BaseError>(
                new ConvocatoriasDatabaseError("reservar la sesión"));
        }
    }

    private Task<RegistrationData?> FindRegistrationAsync(
        Guid eventId,
        Guid? registrationId,
        string? normalizedEmail,
        CancellationToken cancellationToken)
    {
        var query = _context.Registrations.IgnoreQueryFilters().AsNoTracking()
            .Where(r => r.EventId == eventId);

        if (registrationId is { } regId)
            return query.FirstOrDefaultAsync(r => r.Id == regId, cancellationToken);

        if (normalizedEmail is not null)
            return query.FirstOrDefaultAsync(r => r.EmailNormalized == normalizedEmail, cancellationToken);

        return Task.FromResult<RegistrationData?>(null);
    }

    private static SessionAvailability ToAvailability(SessionQuotaData row, int reservedCount) => new()
    {
        SessionId = row.SessionId,
        Name = row.Name,
        Room = row.Room,
        Capacity = row.Capacity,
        AccessMode = row.AccessMode,
        ReservedCount = reservedCount,
    };
}
