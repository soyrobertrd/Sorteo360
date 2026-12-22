using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Las puertas y las entradas. Todo cuelga del evento dueño del padrón, que se resuelve con el
/// filtro de cuenta del contexto: un evento ajeno no existe, y sus puertas tampoco.
/// </summary>
public sealed class DoorRepository : IDoorRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<DoorRepository> _logger;

    public DoorRepository(EventsDbContext context, ILogger<DoorRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    public Task<Result<Maybe<Guid>, BaseError>> RosterOfAsync(Guid eventId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<Guid>>(_logger, "resolver el padrón del evento", async () =>
        {
            var found = await _context.Events.AsNoTracking()
                .Where(e => e.Id == eventId)
                .Select(e => new { e.ParentEventId })
                .FirstOrDefaultAsync(cancellationToken);
            return found is null ? Maybe<Guid>.None : Maybe.From(found.ParentEventId ?? eventId);
        });

    public Task<Result<IReadOnlyList<string>?, BaseError>> ModulesOfAsync(Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<string>?>(_logger, "leer los módulos del evento", async () =>
            await _context.Events.AsNoTracking().Where(e => e.Id == rosterId).Select(e => e.Modules).FirstOrDefaultAsync(cancellationToken));

    private static Door Map(EventDoorData d) =>
        new(d.Id, d.EventId, d.Name, d.Active, d.SessionId, d.CreatedAt, d.Audience, d.Capacity, d.OpensAt, d.ClosesAt, d.AllowedTypes);

    public Task<Result<IReadOnlyList<Door>, BaseError>> ListAsync(Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<Door>>(_logger, "listar las puertas", async () =>
            (await _context.EventDoors.AsNoTracking()
                .Where(d => d.EventId == rosterId)
                .OrderBy(d => d.Name)
                .ToListAsync(cancellationToken))
            .Select(Map).ToList());

    public Task<Result<Door, BaseError>> AddAsync(Door door, CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "crear la puerta", async () =>
        {
            if (await _context.EventDoors.AnyAsync(d => d.EventId == door.EventId && d.Name == door.Name, cancellationToken))
                return Result.Failure<Door, BaseError>(DoorErrors.NameTaken());
            _context.EventDoors.Add(new EventDoorData
            {
                Id = door.Id,
                EventId = door.EventId,
                Name = door.Name,
                Active = door.Active,
                SessionId = door.SessionId,
                CreatedAt = door.CreatedAt,
                Audience = door.Audience,
                Capacity = door.Capacity,
                OpensAt = door.OpensAt,
                ClosesAt = door.ClosesAt,
                AllowedTypes = door.AllowedTypes?.ToList(),
            });
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<Door, BaseError>(door);
        });

    public Task<Result<Maybe<Door>, BaseError>> UpdateAsync(
        Guid rosterId, Guid doorId, string name, bool active, CancellationToken cancellationToken,
        string? audience = null, int? capacity = null, DateTimeOffset? opensAt = null,
        DateTimeOffset? closesAt = null, IReadOnlyList<string>? allowedTypes = null) =>
        DbResult.TryResultAsync(_logger, "editar la puerta", async () =>
        {
            var data = await _context.EventDoors.FirstOrDefaultAsync(d => d.Id == doorId && d.EventId == rosterId, cancellationToken);
            if (data is null)
                return Result.Success<Maybe<Door>, BaseError>(Maybe<Door>.None);
            if (data.Name != name && await _context.EventDoors.AnyAsync(d => d.EventId == rosterId && d.Name == name, cancellationToken))
                return Result.Failure<Maybe<Door>, BaseError>(DoorErrors.NameTaken());
            data.Name = name;
            data.Active = active;
            data.Audience = audience ?? data.Audience;
            data.Capacity = capacity;
            data.OpensAt = opensAt;
            data.ClosesAt = closesAt;
            data.AllowedTypes = allowedTypes?.ToList();
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<Maybe<Door>, BaseError>(Maybe.From(Map(data)));
        });

    public Task<Result<bool, BaseError>> DeleteAsync(Guid rosterId, Guid doorId, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "borrar la puerta", async () =>
        {
            var data = await _context.EventDoors.FirstOrDefaultAsync(d => d.Id == doorId && d.EventId == rosterId, cancellationToken);
            if (data is null)
                return false;
            // Con entradas no se borra: el historial dice por dónde entró cada quien.
            if (await _context.CheckIns.AnyAsync(c => c.DoorId == doorId, cancellationToken))
                data.Active = false;
            else
                _context.EventDoors.Remove(data);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        });

    // El filtro va antes de proyectar: EF no traduce un Where sobre el record ya construido.
    private IQueryable<DoorPerson> People(Guid rosterId, List<Guid> ids) =>
        _context.RaffleParticipants.AsNoTracking()
            .Where(p => p.EventId == rosterId && ids.Contains(p.Id))
            .Select(p => new DoorPerson(
                p.Id,
                p.FullName,
                p.EmployeeCode,
                p.Location ?? p.Department ?? p.Company,
                p.CheckedIn,
                p.CheckedInAt,
                p.CheckedInDoorName,
                p.CheckedInByName,
                p.InsideEvent,
                p.ParticipantType));

    public Task<Result<IReadOnlyList<DoorPerson>, BaseError>> FindByCodeAsync(
        Guid rosterId, string code, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<DoorPerson>>(_logger, "buscar por código en la puerta", async () =>
        {
            var trimmed = code.Trim();
            var lower = trimmed.ToLowerInvariant();
            var id = PersonText.NormalizeId(trimmed);
            var isGuid = Guid.TryParse(trimmed, out var guid);
            var ids = await _context.RaffleParticipants.AsNoTracking()
                .Where(p => p.EventId == rosterId && (
                    (isGuid && p.Id == guid)
                    || p.QrCode == trimmed
                    || p.TicketNumber == trimmed
                    || p.EmailNormalized == lower
                    || (id != null && p.EmployeeCodeNormalized == id)))
                .Select(p => p.Id)
                .Distinct()
                .ToListAsync(cancellationToken);
            return await People(rosterId, ids).ToListAsync(cancellationToken);
        });

    public Task<Result<(IReadOnlyList<DoorPerson> Items, int Total), BaseError>> SearchAsync(
        Guid rosterId, string? query, bool? checkedIn, int page, int pageSize, CancellationToken cancellationToken) =>
        DbResult.TryAsync<(IReadOnlyList<DoorPerson>, int)>(_logger, "buscar en la lista de la puerta", async () =>
        {
            var rows = _context.RaffleParticipants.AsNoTracking().Where(p => p.EventId == rosterId);
            if (checkedIn is { } c)
                rows = rows.Where(p => p.CheckedIn == c);
            // Cada palabra tiene que aparecer: "ana nunez" encuentra a "Ana Lucía Núñez".
            foreach (var term in PersonText.Fold(query).Split(' ', StringSplitOptions.RemoveEmptyEntries).Take(5))
            {
                var pattern = $"%{term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
                rows = rows.Where(p => EF.Functions.Like(p.SearchText, pattern));
            }
            var total = await rows.CountAsync(cancellationToken);
            var ids = await rows.OrderBy(p => p.FullName).ThenBy(p => p.Id)
                .Skip((page - 1) * pageSize).Take(pageSize)
                .Select(p => p.Id)
                .ToListAsync(cancellationToken);
            var people = await People(rosterId, ids).ToListAsync(cancellationToken);
            return ((IReadOnlyList<DoorPerson>)people.OrderBy(p => ids.IndexOf(p.Id)).ToList(), total);
        });

    public Task<Result<Guid?, BaseError>> CheckInAsync(
        Guid rosterId, Guid participantId, Door? door, string method, Guid byId, string? byName, DateTimeOffset now,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<Guid?>(_logger, "registrar la entrada", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            if (door?.Capacity is { } _)
            {
                await _context.Database
                    .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM events.event_door WHERE id = {door.Id} FOR UPDATE")
                    .ToListAsync(cancellationToken);
            }
            if (door?.SessionId is { } sessionId)
            {
                // La entrada a una sesión: una por persona y sesión, bajo el bloqueo de la persona.
                await _context.Database
                    .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM events.raffle_participant WHERE id = {participantId} FOR UPDATE")
                    .ToListAsync(cancellationToken);
                if (await _context.CheckIns.AnyAsync(
                        c => c.ParticipantId == participantId && c.SessionId == sessionId && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == null, cancellationToken))
                    return (Guid?)null;
                var sessionEntry = Guid.NewGuid();
                _context.CheckIns.Add(new CheckInData
                {
                    Id = sessionEntry,
                    EventId = rosterId,
                    ParticipantId = participantId,
                    DoorId = door.Id,
                    SessionId = sessionId,
                    Method = method,
                    Direction = "in",
                    CheckedInById = byId,
                    CheckedInByName = byName,
                    At = now,
                });
                await _context.SaveChangesAsync(cancellationToken);
                // Quien entra a una sesión también está en el evento.
                await _context.RaffleParticipants
                    .Where(p => p.Id == participantId)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(p => p.InsideEvent, true)
                        .SetProperty(p => p.UpdatedAt, now), cancellationToken);
                await _context.RaffleParticipants
                    .Where(p => p.Id == participantId && !p.CheckedIn)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(p => p.CheckedIn, true)
                        .SetProperty(p => p.CheckedInAt, now)
                        .SetProperty(p => p.CheckedInDoorName, door.Name)
                        .SetProperty(p => p.CheckedInByName, byName)
                        .SetProperty(p => p.UpdatedAt, now), cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                return sessionEntry;
            }

            // Un solo UPDATE condicionado: de dos puertas que leen a la misma persona a la vez, gana una.
            var rows = await _context.RaffleParticipants
                .Where(p => p.Id == participantId && p.EventId == rosterId && !p.CheckedIn)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(p => p.CheckedIn, true)
                    .SetProperty(p => p.CheckedInAt, now)
                    .SetProperty(p => p.InsideEvent, true)
                    .SetProperty(p => p.CheckedInDoorName, door != null ? door.Name : null)
                    .SetProperty(p => p.CheckedInByName, byName)
                    .SetProperty(p => p.UpdatedAt, now), cancellationToken);
            if (rows == 0)
            {
                // Si ya había entrado antes al evento pero había salido (InsideEvent == false), permitir reingreso.
                var reentered = await _context.RaffleParticipants
                    .Where(p => p.Id == participantId && p.EventId == rosterId && p.CheckedIn && !p.InsideEvent)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(p => p.InsideEvent, true)
                        .SetProperty(p => p.UpdatedAt, now), cancellationToken);
                if (reentered == 0)
                    return (Guid?)null;
            }

            var id = Guid.NewGuid();
            _context.CheckIns.Add(new CheckInData
            {
                Id = id,
                EventId = rosterId,
                ParticipantId = participantId,
                DoorId = door?.Id,
                SessionId = door?.SessionId,
                Method = method,
                Direction = "in",
                CheckedInById = byId,
                CheckedInByName = byName,
                At = now,
            });
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return id;
        });

    public Task<Result<int, BaseError>> CountInsideDoorAsync(Guid rosterId, Guid doorId, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "contar ocupación de la puerta", async () =>
            await _context.CheckIns.AsNoTracking()
                .Where(c => c.EventId == rosterId && c.DoorId == doorId && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == null)
                .Select(c => c.ParticipantId)
                .Distinct()
                .CountAsync(cancellationToken));

    public Task<Result<Guid?, BaseError>> CheckOutAsync(
        Guid rosterId, Guid participantId, Door? door, string method, Guid byId, string? byName, DateTimeOffset now,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<Guid?>(_logger, "registrar la salida", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            await _context.Database
                .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM events.raffle_participant WHERE id = {participantId} FOR UPDATE")
                .ToListAsync(cancellationToken);

            var rows = await _context.RaffleParticipants
                .Where(p => p.Id == participantId && p.EventId == rosterId && p.InsideEvent)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(p => p.InsideEvent, false)
                    .SetProperty(p => p.UpdatedAt, now), cancellationToken);
            if (rows == 0)
                return (Guid?)null;

            await _context.CheckIns
                .Where(c => c.EventId == rosterId && c.ParticipantId == participantId && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.CheckedOutAt, now), cancellationToken);

            var outId = Guid.NewGuid();
            _context.CheckIns.Add(new CheckInData
            {
                Id = outId,
                EventId = rosterId,
                ParticipantId = participantId,
                DoorId = door?.Id,
                SessionId = door?.SessionId,
                Method = method,
                Direction = "out",
                CheckedInById = byId,
                CheckedInByName = byName,
                At = now,
            });
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return outId;
        });

    public Task<Result<BatchCheckInEntryOutcome?, BaseError>> FindIdempotentCheckInAsync(
        Guid rosterId, string idempotencyKey, CancellationToken cancellationToken) =>
        DbResult.TryAsync<BatchCheckInEntryOutcome?>(_logger, "consultar idempotencia de check-in", async () =>
        {
            var found = await _context.CheckIns.AsNoTracking()
                .FirstOrDefaultAsync(c => c.EventId == rosterId && c.IdempotencyKey == idempotencyKey, cancellationToken);
            return found is null
                ? null
                : new BatchCheckInEntryOutcome(DoorCheckInStatus.Duplicate, found.Id, found.At, false, null);
        });

    public Task<Result<IReadOnlyDictionary<string, BatchCheckInEntryOutcome>, BaseError>> FindExistingIdempotencyKeysAsync(
        Guid rosterId, IReadOnlyCollection<string> keys, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyDictionary<string, BatchCheckInEntryOutcome>>(_logger, "consultar idempotencia de lote", async () =>
        {
            if (keys.Count == 0)
                return new Dictionary<string, BatchCheckInEntryOutcome>(StringComparer.Ordinal);
            var found = await _context.CheckIns.AsNoTracking()
                .Where(c => c.EventId == rosterId && c.IdempotencyKey != null && keys.Contains(c.IdempotencyKey))
                .Select(c => new { c.IdempotencyKey, c.Id, c.At })
                .ToListAsync(cancellationToken);
            return found.ToDictionary(
                c => c.IdempotencyKey!,
                c => new BatchCheckInEntryOutcome(DoorCheckInStatus.Duplicate, c.Id, c.At, false, null),
                StringComparer.Ordinal);
        });

    public Task<Result<Guid?, BaseError>> GetCheckInDoorIdAsync(
        Guid rosterId, Guid checkInId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Guid?>(_logger, "obtener puerta de la entrada", () =>
            _context.CheckIns.AsNoTracking()
                .Where(c => c.Id == checkInId && c.EventId == rosterId)
                .Select(c => c.DoorId)
                .FirstOrDefaultAsync(cancellationToken));

    public Task<Result<BatchCheckInEntryOutcome, BaseError>> BatchCheckInEntryAsync(
        Guid rosterId, Guid participantId, Door? door, string method, Guid byId, string? byName,
        DateTimeOffset actionAt, string idempotencyKey, bool authorizeOverLimit, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "procesar entrada por lote", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            // Mismo orden de bloqueos que CheckInAsync: event_door → raffle_participant para evitar deadlocks.
            if (door?.Capacity is { } && !authorizeOverLimit)
            {
                await _context.Database
                    .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM events.event_door WHERE id = {door.Id} FOR UPDATE")
                    .ToListAsync(cancellationToken);
            }
            await _context.Database
                .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM events.raffle_participant WHERE id = {participantId} FOR UPDATE")
                .ToListAsync(cancellationToken);

            var existingIdem = await _context.CheckIns.AsNoTracking()
                .FirstOrDefaultAsync(c => c.EventId == rosterId && c.IdempotencyKey == idempotencyKey, cancellationToken);
            if (existingIdem is not null)
                return new BatchCheckInEntryOutcome(DoorCheckInStatus.Duplicate, existingIdem.Id, existingIdem.At, false, null);

            if (door?.Capacity is { } cap && !authorizeOverLimit)
            {
                var inside = await _context.CheckIns.AsNoTracking()
                    .Where(c => c.EventId == rosterId && c.DoorId == door.Id && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == null)
                    .Select(c => c.ParticipantId)
                    .Distinct()
                    .CountAsync(cancellationToken);
                if (inside >= cap)
                    return new BatchCheckInEntryOutcome(
                        DoorCheckInStatus.Denied, null, null, false, null,
                        DoorErrors.DoorCapacityReached(cap).Message, "DOOR_DOOR_CAPACITY_REACHED");
            }

            var participant = await _context.RaffleParticipants
                .FirstAsync(p => p.Id == participantId && p.EventId == rosterId, cancellationToken);

            if (door?.SessionId is { } sessionId)
            {
                var liveSessionIn = await _context.CheckIns
                    .Where(c => c.EventId == rosterId && c.ParticipantId == participantId && c.SessionId == sessionId && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == null)
                    .OrderBy(c => c.At)
                    .FirstOrDefaultAsync(cancellationToken);

                if (liveSessionIn is not null && liveSessionIn.At <= actionAt)
                {
                    var currentPerson = (await People(rosterId, [participantId]).ToListAsync(cancellationToken)).FirstOrDefault();
                    return new BatchCheckInEntryOutcome(DoorCheckInStatus.Already, liveSessionIn.Id, liveSessionIn.At, false, currentPerson);
                }

                var supersededSession = liveSessionIn is not null && liveSessionIn.At > actionAt;
                var sessionCheckInId = Guid.NewGuid();
                _context.CheckIns.Add(new CheckInData
                {
                    Id = sessionCheckInId,
                    EventId = rosterId,
                    ParticipantId = participantId,
                    DoorId = door.Id,
                    SessionId = sessionId,
                    Method = method,
                    Direction = "in",
                    CheckedInById = byId,
                    CheckedInByName = byName,
                    At = actionAt,
                    IdempotencyKey = idempotencyKey,
                });

                participant.InsideEvent = true;
                if (!participant.CheckedIn || participant.CheckedInAt is null || actionAt < participant.CheckedInAt)
                {
                    participant.CheckedIn = true;
                    participant.CheckedInAt = actionAt;
                    participant.CheckedInDoorName = door.Name;
                    participant.CheckedInByName = byName;
                }
                participant.UpdatedAt = actionAt;
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
                var pAfterSession = (await People(rosterId, [participantId]).ToListAsync(cancellationToken)).FirstOrDefault();
                return new BatchCheckInEntryOutcome(DoorCheckInStatus.Entered, sessionCheckInId, actionAt, supersededSession, pAfterSession);
            }

            var liveIn = await _context.CheckIns
                .Where(c => c.EventId == rosterId && c.ParticipantId == participantId && c.SessionId == null && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == null)
                .OrderBy(c => c.At)
                .FirstOrDefaultAsync(cancellationToken);

            if (liveIn is not null && liveIn.At <= actionAt)
            {
                var currentPerson = (await People(rosterId, [participantId]).ToListAsync(cancellationToken)).FirstOrDefault();
                return new BatchCheckInEntryOutcome(DoorCheckInStatus.Already, liveIn.Id, liveIn.At, false, currentPerson);
            }

            var nextOut = await _context.CheckIns.AsNoTracking()
                .Where(c => c.EventId == rosterId && c.ParticipantId == participantId && c.Direction == "out" && c.UndoneAt == null && c.At > actionAt)
                .OrderBy(c => c.At)
                .Select(c => (DateTimeOffset?)c.At)
                .FirstOrDefaultAsync(cancellationToken);

            var superseded = liveIn is not null && liveIn.At > actionAt;
            var newId = Guid.NewGuid();
            _context.CheckIns.Add(new CheckInData
            {
                Id = newId,
                EventId = rosterId,
                ParticipantId = participantId,
                DoorId = door?.Id,
                SessionId = null,
                Method = method,
                Direction = "in",
                CheckedInById = byId,
                CheckedInByName = byName,
                At = actionAt,
                CheckedOutAt = nextOut,
                IdempotencyKey = idempotencyKey,
            });

            if (nextOut is null)
                participant.InsideEvent = true;
            if (!participant.CheckedIn || participant.CheckedInAt is null || actionAt < participant.CheckedInAt)
            {
                participant.CheckedIn = true;
                participant.CheckedInAt = actionAt;
                participant.CheckedInDoorName = door?.Name;
                participant.CheckedInByName = byName;
            }
            participant.UpdatedAt = actionAt;
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            var updatedPerson = (await People(rosterId, [participantId]).ToListAsync(cancellationToken)).FirstOrDefault();
            return new BatchCheckInEntryOutcome(DoorCheckInStatus.Entered, newId, actionAt, superseded, updatedPerson);
        });

    public Task<Result<BatchCheckInEntryOutcome, BaseError>> BatchCheckOutEntryAsync(
        Guid rosterId, Guid participantId, Door? door, string method, Guid byId, string? byName,
        DateTimeOffset actionAt, string idempotencyKey, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "procesar salida por lote", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            await _context.Database
                .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM events.raffle_participant WHERE id = {participantId} FOR UPDATE")
                .ToListAsync(cancellationToken);

            var existingIdem = await _context.CheckIns.AsNoTracking()
                .FirstOrDefaultAsync(c => c.EventId == rosterId && c.IdempotencyKey == idempotencyKey, cancellationToken);
            if (existingIdem is not null)
                return new BatchCheckInEntryOutcome(DoorCheckInStatus.Duplicate, existingIdem.Id, existingIdem.At, false, null);

            var participant = await _context.RaffleParticipants
                .FirstAsync(p => p.Id == participantId && p.EventId == rosterId, cancellationToken);

            if (!participant.InsideEvent)
            {
                var currentPerson = (await People(rosterId, [participantId]).ToListAsync(cancellationToken)).FirstOrDefault();
                return new BatchCheckInEntryOutcome(DoorCheckInStatus.NotInside, null, null, false, currentPerson);
            }

            await _context.CheckIns
                .Where(c => c.EventId == rosterId && c.ParticipantId == participantId && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.CheckedOutAt, actionAt), cancellationToken);

            participant.InsideEvent = false;
            participant.UpdatedAt = actionAt;

            var outId = Guid.NewGuid();
            _context.CheckIns.Add(new CheckInData
            {
                Id = outId,
                EventId = rosterId,
                ParticipantId = participantId,
                DoorId = door?.Id,
                SessionId = door?.SessionId,
                Method = method,
                Direction = "out",
                CheckedInById = byId,
                CheckedInByName = byName,
                At = actionAt,
                IdempotencyKey = idempotencyKey,
            });
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            var updatedPerson = (await People(rosterId, [participantId]).ToListAsync(cancellationToken)).FirstOrDefault();
            return new BatchCheckInEntryOutcome(DoorCheckInStatus.Exited, outId, actionAt, false, updatedPerson);
        });

    public Task<Result<string?, BaseError>> SessionGateAsync(
        Guid rosterId, Guid sessionId, Guid participantId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<string?>(_logger, "revisar la inscripción en la sesión", async () =>
        {
            var session = await _context.Sessions.AsNoTracking()
                .FirstOrDefaultAsync(s => s.Id == sessionId && s.EventId == rosterId, cancellationToken);
            if (session is null || !session.RequiresRegistration)
                return null;
            var registered = await _context.SessionRegistrations.AnyAsync(
                r => r.SessionId == sessionId && r.ParticipantId == participantId && r.CancelledAt == null, cancellationToken);
            if (registered)
                return null;
            var clash = await (from r in _context.SessionRegistrations.AsNoTracking()
                               join s in _context.Sessions.AsNoTracking() on r.SessionId equals s.Id
                               where r.ParticipantId == participantId && r.CancelledAt == null && s.CancelledAt == null
                                   && s.Id != sessionId && s.StartsAt < session.EndsAt && session.StartsAt < s.EndsAt
                               select s.Name).FirstOrDefaultAsync(cancellationToken);
            return clash is null
                ? $"No está inscrita en «{session.Name}»."
                : $"Inscrita a la misma hora en «{clash}».";
        });

    public Task<Result<bool, BaseError>> UndoAsync(Guid rosterId, Guid checkInId, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "deshacer la entrada", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            var entry = await _context.CheckIns
                .FirstOrDefaultAsync(c => c.Id == checkInId && c.EventId == rosterId && c.UndoneAt == null, cancellationToken);
            if (entry is null)
                return false;
            entry.UndoneAt = now;
            await _context.SaveChangesAsync(cancellationToken);
            // Deshacer la entrada a una sesión no saca a la persona del evento.
            if (entry.SessionId is not null)
            {
                await transaction.CommitAsync(cancellationToken);
                return true;
            }
            if (entry.Direction == "out")
            {
                await _context.CheckIns
                    .Where(c => c.EventId == rosterId && c.ParticipantId == entry.ParticipantId
                        && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == entry.At)
                    .ExecuteUpdateAsync(s => s.SetProperty(c => c.CheckedOutAt, (DateTimeOffset?)null), cancellationToken);

                var hasActiveIn = await _context.CheckIns.AsNoTracking()
                    .AnyAsync(c => c.EventId == rosterId && c.ParticipantId == entry.ParticipantId
                        && c.SessionId == null && c.Direction == "in" && c.UndoneAt == null && c.CheckedOutAt == null, cancellationToken);

                if (hasActiveIn)
                {
                    await _context.RaffleParticipants
                        .Where(p => p.Id == entry.ParticipantId)
                        .ExecuteUpdateAsync(s => s
                            .SetProperty(p => p.InsideEvent, true)
                            .SetProperty(p => p.UpdatedAt, now), cancellationToken);
                }
                await transaction.CommitAsync(cancellationToken);
                return true;
            }
            var nextIn = await _context.CheckIns.AsNoTracking()
                .Where(c => c.EventId == rosterId && c.ParticipantId == entry.ParticipantId
                    && c.SessionId == null && c.Direction == "in" && c.UndoneAt == null)
                .OrderBy(c => c.At)
                .Select(c => new { c.At, c.CheckedOutAt, c.DoorId, c.CheckedInByName })
                .FirstOrDefaultAsync(cancellationToken);
            if (nextIn is not null)
            {
                var nextDoorName = nextIn.DoorId is { } ndId
                    ? await _context.EventDoors.AsNoTracking()
                        .Where(d => d.Id == ndId)
                        .Select(d => d.Name)
                        .FirstOrDefaultAsync(cancellationToken)
                    : null;
                await _context.RaffleParticipants
                    .Where(p => p.Id == entry.ParticipantId)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(p => p.CheckedIn, true)
                        .SetProperty(p => p.CheckedInAt, nextIn.At)
                        .SetProperty(p => p.InsideEvent, nextIn.CheckedOutAt == null)
                        .SetProperty(p => p.CheckedInDoorName, nextDoorName)
                        .SetProperty(p => p.CheckedInByName, nextIn.CheckedInByName)
                        .SetProperty(p => p.UpdatedAt, now), cancellationToken);
            }
            else
            {
                await _context.RaffleParticipants
                    .Where(p => p.Id == entry.ParticipantId)
                    .ExecuteUpdateAsync(s => s
                        .SetProperty(p => p.CheckedIn, false)
                        .SetProperty(p => p.CheckedInAt, (DateTimeOffset?)null)
                        .SetProperty(p => p.InsideEvent, false)
                        .SetProperty(p => p.CheckedInDoorName, (string?)null)
                        .SetProperty(p => p.CheckedInByName, (string?)null)
                        .SetProperty(p => p.UpdatedAt, now), cancellationToken);
            }
            await transaction.CommitAsync(cancellationToken);
            return true;
        });

    public Task<Result<DoorSummary, BaseError>> SummaryAsync(Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "resumir las entradas", async () =>
        {
            var registered = await _context.RaffleParticipants.CountAsync(p => p.EventId == rosterId, cancellationToken);
            var checkedIn = await _context.RaffleParticipants.CountAsync(p => p.EventId == rosterId && p.CheckedIn, cancellationToken);
            var currentlyInside = await _context.RaffleParticipants.CountAsync(p => p.EventId == rosterId && p.InsideEvent, cancellationToken);
            var byDoor = await _context.RaffleParticipants
                .Where(p => p.EventId == rosterId && p.CheckedIn)
                .GroupBy(p => p.CheckedInDoorName ?? "Sin puerta")
                .Select(g => new DoorSummaryRow(g.Key, g.Count()))
                .ToListAsync(cancellationToken);
            var byOperator = await _context.RaffleParticipants
                .Where(p => p.EventId == rosterId && p.CheckedIn)
                .GroupBy(p => p.CheckedInByName ?? "Sin registrar")
                .Select(g => new DoorSummaryRow(g.Key, g.Count()))
                .ToListAsync(cancellationToken);

            var movements = await _context.CheckIns.AsNoTracking()
                .Where(c => c.EventId == rosterId && c.UndoneAt == null)
                .Select(c => new { c.DoorId, c.ParticipantId, c.Direction, c.Method, c.At, c.CheckedOutAt })
                .ToListAsync(cancellationToken);

            var checkedOutTotal = movements.Count(m => m.Direction == "out");

            var byHour = movements
                .GroupBy(m => new DateTimeOffset(m.At.UtcDateTime.Year, m.At.UtcDateTime.Month, m.At.UtcDateTime.Day, m.At.UtcDateTime.Hour, 0, 0, TimeSpan.Zero))
                .OrderBy(g => g.Key)
                .Select(g => new DoorSummaryHourRow(
                    g.Key,
                    g.Count(m => m.Direction == "in"),
                    g.Count(m => m.Direction == "out")))
                .ToList();

            var doors = await _context.EventDoors.AsNoTracking()
                .Where(d => d.EventId == rosterId)
                .OrderBy(d => d.Name)
                .ToListAsync(cancellationToken);

            var byDoorDetail = doors.Select(d => new DoorSummaryDoorRow(
                d.Id,
                d.Name,
                d.Capacity,
                movements.Count(m => m.DoorId == d.Id && m.Direction == "in"),
                movements.Where(m => m.DoorId == d.Id && m.Direction == "in" && m.CheckedOutAt == null)
                    .Select(m => m.ParticipantId).Distinct().Count()))
                .ToList();

            var byHost = await _context.RaffleParticipants.AsNoTracking()
                .Where(p => p.EventId == rosterId)
                .GroupBy(p => p.Department ?? p.Company ?? "Sin anfitrión")
                .Select(g => new { Host = g.Key, Registered = g.Count(), Entered = g.Count(p => p.CheckedIn) })
                .OrderByDescending(h => h.Registered)
                .ToListAsync(cancellationToken);

            var byMethod = movements
                .Where(m => m.Direction == "in")
                .GroupBy(m => string.IsNullOrWhiteSpace(m.Method) ? CheckInMethod.Manual : m.Method)
                .Select(g => new DoorSummaryMethodRow(g.Key, g.Count()))
                .OrderByDescending(m => m.Count)
                .ToList();

            return new DoorSummary(
                registered,
                checkedIn,
                byDoor.OrderByDescending(r => r.Count).ToList(),
                byOperator.OrderByDescending(r => r.Count).ToList(),
                checkedIn,
                currentlyInside,
                checkedOutTotal,
                byHour,
                byDoorDetail,
                byHost.Select(h => new DoorSummaryHostRow(h.Host, h.Registered, h.Entered)).ToList(),
                byMethod);
        });
}
