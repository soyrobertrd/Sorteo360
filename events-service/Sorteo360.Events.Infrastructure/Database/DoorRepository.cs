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

    private static Door Map(EventDoorData d) => new(d.Id, d.EventId, d.Name, d.Active, d.SessionId, d.CreatedAt, d.Audience);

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
            });
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<Door, BaseError>(door);
        });

    public Task<Result<Maybe<Door>, BaseError>> UpdateAsync(
        Guid rosterId, Guid doorId, string name, bool active, CancellationToken cancellationToken, string? audience = null) =>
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
                p.CheckedInByName));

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
            if (door?.SessionId is { } sessionId)
            {
                // La entrada a una sesión: una por persona y sesión, bajo el bloqueo de la persona.
                await _context.Database
                    .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM events.raffle_participant WHERE id = {participantId} FOR UPDATE")
                    .ToListAsync(cancellationToken);
                if (await _context.CheckIns.AnyAsync(
                        c => c.ParticipantId == participantId && c.SessionId == sessionId && c.UndoneAt == null, cancellationToken))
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
                    CheckedInById = byId,
                    CheckedInByName = byName,
                    At = now,
                });
                await _context.SaveChangesAsync(cancellationToken);
                // Quien entra a una sesión también está en el evento.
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
                    .SetProperty(p => p.CheckedInDoorName, door != null ? door.Name : null)
                    .SetProperty(p => p.CheckedInByName, byName)
                    .SetProperty(p => p.UpdatedAt, now), cancellationToken);
            if (rows == 0)
                return (Guid?)null;

            var id = Guid.NewGuid();
            _context.CheckIns.Add(new CheckInData
            {
                Id = id,
                EventId = rosterId,
                ParticipantId = participantId,
                DoorId = door?.Id,
                SessionId = door?.SessionId,
                Method = method,
                CheckedInById = byId,
                CheckedInByName = byName,
                At = now,
            });
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return id;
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
            await _context.RaffleParticipants
                .Where(p => p.Id == entry.ParticipantId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(p => p.CheckedIn, false)
                    .SetProperty(p => p.CheckedInAt, (DateTimeOffset?)null)
                    .SetProperty(p => p.CheckedInDoorName, (string?)null)
                    .SetProperty(p => p.CheckedInByName, (string?)null)
                    .SetProperty(p => p.UpdatedAt, now), cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return true;
        });

    public Task<Result<DoorSummary, BaseError>> SummaryAsync(Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "resumir las entradas", async () =>
        {
            var registered = await _context.RaffleParticipants.CountAsync(p => p.EventId == rosterId, cancellationToken);
            var checkedIn = await _context.RaffleParticipants.CountAsync(p => p.EventId == rosterId && p.CheckedIn, cancellationToken);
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
            return new DoorSummary(
                registered,
                checkedIn,
                byDoor.OrderByDescending(r => r.Count).ToList(),
                byOperator.OrderByDescending(r => r.Count).ToList());
        });
}
