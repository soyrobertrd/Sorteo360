using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Sessions;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class SessionRepository : ISessionRepository
{
    private readonly EventsDbContext _context;
    private readonly IRaffleParticipantRepository _participants;
    private readonly ILogger<SessionRepository> _logger;

    public SessionRepository(EventsDbContext context, IRaffleParticipantRepository participants, ILogger<SessionRepository> logger)
    {
        _context = context;
        _participants = participants;
        _logger = logger;
    }

    private bool _anonymous;

    public Task<Result<Maybe<Guid>, BaseError>> RosterOfAsync(Guid eventId, bool anonymous, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<Guid>>(_logger, "resolver el padrón del evento", async () =>
        {
            _anonymous = anonymous;
            var events = anonymous
                ? _context.Events.IgnoreQueryFilters().Where(e => e.DeletedAt == null)
                : _context.Events;
            var found = await events.AsNoTracking()
                .Where(e => e.Id == eventId)
                .Select(e => new { e.ParentEventId })
                .FirstOrDefaultAsync(cancellationToken);
            return found is null ? Maybe<Guid>.None : Maybe.From(found.ParentEventId ?? eventId);
        });

    public Task<Result<IReadOnlyList<string>?, BaseError>> ModulesOfAsync(Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<string>?>(_logger, "leer los módulos del evento", async () =>
        {
            var events = _anonymous ? _context.Events.IgnoreQueryFilters() : _context.Events;
            return await events.AsNoTracking().Where(e => e.Id == rosterId).Select(e => e.Modules).FirstOrDefaultAsync(cancellationToken);
        });

    private static EventSession Map(SessionData s) => new(
        s.Id, s.EventId, s.Name, s.StartsAt, s.EndsAt, s.Location, s.Capacity,
        s.RequiresRegistration, s.AllowsOverlap, s.PublicRegistration, s.CancelledAt);

    public Task<Result<IReadOnlyList<EventSessionWithCounts>, BaseError>> ListAsync(Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<EventSessionWithCounts>>(_logger, "listar las sesiones", async () =>
        {
            var rows = await _context.Sessions.AsNoTracking()
                .Where(s => s.EventId == rosterId)
                .OrderBy(s => s.StartsAt).ThenBy(s => s.Name)
                .Select(s => new
                {
                    Session = s,
                    Registered = _context.SessionRegistrations.Count(r => r.SessionId == s.Id && r.CancelledAt == null),
                    CheckedIn = _context.CheckIns.Count(c => c.SessionId == s.Id && c.UndoneAt == null),
                })
                .ToListAsync(cancellationToken);
            return rows.Select(r => new EventSessionWithCounts(Map(r.Session), r.Registered, r.CheckedIn)).ToList();
        });

    public async Task<UnitResult<BaseError>> AddAsync(EventSession session, CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "crear la sesión", async () =>
        {
            _context.Sessions.Add(new SessionData
            {
                Id = session.Id,
                EventId = session.EventId,
                Name = session.Name,
                StartsAt = session.StartsAt,
                EndsAt = session.EndsAt,
                Location = session.Location,
                Capacity = session.Capacity,
                RequiresRegistration = session.RequiresRegistration,
                AllowsOverlap = session.AllowsOverlap,
                PublicRegistration = session.PublicRegistration,
                CreatedAt = DateTimeOffset.UtcNow,
            });
            return await _context.SaveChangesAsync(cancellationToken);
        });
        return result.IsFailure ? UnitResult.Failure(result.Error) : UnitResult.Success<BaseError>();
    }

    public Task<Result<Maybe<EventSession>, BaseError>> UpdateAsync(EventSession session, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<EventSession>>(_logger, "editar la sesión", async () =>
        {
            var data = await _context.Sessions.FirstOrDefaultAsync(
                s => s.Id == session.Id && s.EventId == session.EventId, cancellationToken);
            if (data is null)
                return Maybe<EventSession>.None;
            data.Name = session.Name;
            data.StartsAt = session.StartsAt;
            data.EndsAt = session.EndsAt;
            data.Location = session.Location;
            data.Capacity = session.Capacity;
            data.RequiresRegistration = session.RequiresRegistration;
            data.AllowsOverlap = session.AllowsOverlap;
            data.PublicRegistration = session.PublicRegistration;
            await _context.SaveChangesAsync(cancellationToken);
            return Maybe.From(Map(data));
        });

    public Task<Result<bool, BaseError>> CancelAsync(Guid rosterId, Guid sessionId, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "cancelar la sesión", async () =>
            await _context.Sessions
                .Where(s => s.Id == sessionId && s.EventId == rosterId && s.CancelledAt == null)
                .ExecuteUpdateAsync(u => u.SetProperty(s => s.CancelledAt, now), cancellationToken) > 0);

    public Task<Result<Maybe<Guid>, BaseError>> FindPersonAsync(Guid rosterId, string idOrEmail, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<Guid>>(_logger, "buscar a la persona", async () =>
        {
            var lower = idOrEmail.Trim().ToLowerInvariant();
            // Un correo no se compara con IDs: "ana-x-com" como ID volvería ambiguo "ana@x.com".
            var id = idOrEmail.Contains('@') ? null : PersonText.NormalizeId(idOrEmail);
            // La puerta inscribe a quien ya identificó: le basta el id de la persona.
            var isGuid = Guid.TryParse(idOrEmail.Trim(), out var participantId);
            var ids = await _context.RaffleParticipants.AsNoTracking()
                .Where(p => p.EventId == rosterId && (
                    (isGuid && p.Id == participantId)
                    || p.EmailNormalized == lower
                    || (id != null && p.EmployeeCodeNormalized == id)))
                .Select(p => p.Id)
                .Take(2)
                .ToListAsync(cancellationToken);
            // Dos personas con el mismo dato: no se adivina cuál.
            return ids.Count == 1 ? Maybe.From(ids[0]) : Maybe<Guid>.None;
        });

    public async Task<Result<Guid, BaseError>> AddPersonAsync(
        Guid rosterId, string fullName, string? email, string? employeeCode, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var imported = await _participants.ImportAsync(
            rosterId,
            [new RaffleParticipantInput(fullName, Email: email, EmployeeCode: employeeCode)],
            replaceExisting: false,
            markCheckedIn: false,
            source: "manual",
            now,
            cancellationToken,
            bypassAccountFilter: _anonymous,
            preserveExisting: _anonymous);
        if (imported.IsFailure)
            return Result.Failure<Guid, BaseError>(imported.Error);
        var found = await FindPersonAsync(rosterId, email ?? employeeCode ?? string.Empty, cancellationToken);
        if (found.IsFailure)
            return Result.Failure<Guid, BaseError>(found.Error);
        return found.Value.HasValue
            ? Result.Success<Guid, BaseError>(found.Value.Value)
            : Result.Failure<Guid, BaseError>(SessionErrors.Invalid("No se pudo agregar a la persona: revisa el correo o el ID."));
    }

    public Task<Result<IReadOnlyList<EventSession>, BaseError>> RegisteredSessionsAsync(
        Guid rosterId, Guid participantId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<EventSession>>(_logger, "leer las inscripciones", async () =>
            (await (from r in _context.SessionRegistrations.AsNoTracking()
                    join s in _context.Sessions.AsNoTracking() on r.SessionId equals s.Id
                    where r.ParticipantId == participantId && r.CancelledAt == null
                        && s.EventId == rosterId && s.CancelledAt == null
                    select s).ToListAsync(cancellationToken))
            .Select(Map).ToList());

    public Task<Result<bool, BaseError>> RegisterAsync(
        EventSession session, Guid participantId, string source, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "inscribir en la sesión", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            // Bloquea la sesión: el cupo se cuenta y se escribe sin que otra inscripción se cuele.
            await _context.Database
                .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM events.event_session WHERE id = {session.Id} FOR UPDATE")
                .ToListAsync(cancellationToken);
            if (session.Capacity is { } cap)
            {
                var count = await _context.SessionRegistrations.CountAsync(
                    r => r.SessionId == session.Id && r.CancelledAt == null, cancellationToken);
                if (count >= cap)
                    return false;
            }
            _context.SessionRegistrations.Add(new SessionRegistrationData
            {
                Id = Guid.NewGuid(),
                SessionId = session.Id,
                ParticipantId = participantId,
                Source = source,
                CreatedAt = now,
            });
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return true;
        });

    public Task<Result<bool, BaseError>> UnregisterAsync(
        Guid rosterId, Guid sessionId, Guid participantId, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "cancelar la inscripción", async () =>
            await _context.SessionRegistrations
                .Where(r => r.SessionId == sessionId && r.ParticipantId == participantId && r.CancelledAt == null
                    && _context.Sessions.Any(s => s.Id == sessionId && s.EventId == rosterId))
                .ExecuteUpdateAsync(u => u.SetProperty(r => r.CancelledAt, now), cancellationToken) > 0);
}
