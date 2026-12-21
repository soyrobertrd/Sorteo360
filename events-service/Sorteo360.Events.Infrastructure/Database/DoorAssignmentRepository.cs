using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class DoorAssignmentRepository : IDoorAssignmentRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<DoorAssignmentRepository> _logger;

    public DoorAssignmentRepository(EventsDbContext context, ILogger<DoorAssignmentRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    private async Task<Guid?> ResolveRosterIdAsync(Guid eventId, CancellationToken cancellationToken)
    {
        var found = await _context.Events.AsNoTracking()
            .Where(e => e.Id == eventId)
            .Select(e => new { e.ParentEventId })
            .FirstOrDefaultAsync(cancellationToken);
        return found is null ? null : (found.ParentEventId ?? eventId);
    }

    private static DoorAssignment Map(DoorAssignmentData a) =>
        new(a.Id, a.EventId, a.UserId, a.DoorId, a.Role, a.ExpiresAt, a.RevokedAt, a.CreatedById, a.CreatedAt);

    public Task<Result<IReadOnlyList<DoorAssignment>, BaseError>> ListAsync(Guid eventId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<DoorAssignment>>(_logger, "listar asignaciones de puerta", async () =>
        {
            var rosterId = await ResolveRosterIdAsync(eventId, cancellationToken);
            if (rosterId is null)
                return [];
            return (await _context.DoorAssignments.AsNoTracking()
                .Where(a => a.EventId == rosterId.Value)
                .OrderByDescending(a => a.CreatedAt)
                .ToListAsync(cancellationToken))
                .Select(Map)
                .ToList();
        });

    public Task<Result<Maybe<DateTimeOffset>, BaseError>> GetDefaultExpirationAsync(Guid eventId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<DateTimeOffset>>(_logger, "calcular caducidad del evento", async () =>
        {
            var rosterId = await ResolveRosterIdAsync(eventId, cancellationToken);
            if (rosterId is null)
                return Maybe<DateTimeOffset>.None;
            var ev = await _context.Events.AsNoTracking()
                .Where(e => e.Id == rosterId.Value)
                .Select(e => new { e.EndDate, e.EndTime })
                .FirstOrDefaultAsync(cancellationToken);
            if (ev is null)
                return Maybe<DateTimeOffset>.None;
            var endTime = ev.EndTime ?? new TimeOnly(23, 59, 59);
            var endUtc = new DateTimeOffset(ev.EndDate.ToDateTime(endTime), TimeSpan.Zero);
            return Maybe.From(endUtc.AddHours(4));
        });

    public Task<Result<DoorAssignment, BaseError>> CreateAsync(DoorAssignment assignment, CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "crear asignación de puerta", async () =>
        {
            var rosterId = await ResolveRosterIdAsync(assignment.EventId, cancellationToken);
            if (rosterId is null)
                return Result.Failure<DoorAssignment, BaseError>(new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound));

            if (assignment.DoorId is { } doorId)
            {
                var doorExists = await _context.EventDoors.AnyAsync(d => d.Id == doorId && d.EventId == rosterId.Value, cancellationToken);
                if (!doorExists)
                    return Result.Failure<DoorAssignment, BaseError>(DoorErrors.NotFound());
            }

            var existsActive = await _context.DoorAssignments.AnyAsync(
                a => a.EventId == rosterId.Value && a.UserId == assignment.UserId && a.DoorId == assignment.DoorId && a.RevokedAt == null,
                cancellationToken);
            if (existsActive)
                return Result.Failure<DoorAssignment, BaseError>(
                    new BaseError("El usuario ya tiene una asignación activa para esa puerta.", "DOOR_ASSIGNMENT_EXISTS", ErrorKind.Conflict));

            var data = new DoorAssignmentData
            {
                Id = assignment.Id,
                AccountId = _context.CurrentAccountId,
                EventId = rosterId.Value,
                UserId = assignment.UserId,
                DoorId = assignment.DoorId,
                Role = assignment.Role,
                ExpiresAt = assignment.ExpiresAt,
                RevokedAt = null,
                CreatedById = assignment.CreatedById,
                CreatedAt = assignment.CreatedAt,
            };
            _context.DoorAssignments.Add(data);
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<DoorAssignment, BaseError>(Map(data));
        });

    public Task<Result<bool, BaseError>> RevokeAsync(Guid eventId, Guid assignmentId, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "revocar asignación de puerta", async () =>
        {
            var rosterId = await ResolveRosterIdAsync(eventId, cancellationToken);
            if (rosterId is null)
                return false;
            var rows = await _context.DoorAssignments
                .Where(a => a.Id == assignmentId && a.EventId == rosterId.Value && a.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(a => a.RevokedAt, now), cancellationToken);
            return rows > 0;
        });

    public async Task<UnitResult<BaseError>> CheckStaffAccessAsync(
        Guid eventId, Guid userId, Guid? doorId, string requiredRole, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "verificar asignación de puerta", async () =>
        {
            var rosterId = await ResolveRosterIdAsync(eventId, cancellationToken);
            if (rosterId is null)
                return DoorErrors.AccessDenied();

            var assignments = await _context.DoorAssignments.AsNoTracking()
                .IgnoreQueryFilters()
                .Where(a => a.EventId == rosterId.Value && a.UserId == userId)
                .ToListAsync(cancellationToken);

            var active = assignments.Where(a => a.RevokedAt == null && a.ExpiresAt > now).ToList();
            if (active.Count == 0)
            {
                if (assignments.Any(a => a.RevokedAt != null))
                    return DoorErrors.AccessRevoked();
                if (assignments.Any(a => a.ExpiresAt <= now))
                    return DoorErrors.AccessExpired();
                return DoorErrors.AccessDenied();
            }

            var doorMatched = doorId is null
                ? active.Where(a => a.DoorId is null).ToList()
                : active.Where(a => a.DoorId is null || a.DoorId == doorId).ToList();
            if (doorMatched.Count == 0)
                return DoorErrors.WrongDoor();

            var roleMatched = requiredRole == DoorAssignmentRole.Read
                ? doorMatched.Any(a => a.Role is DoorAssignmentRole.Read or DoorAssignmentRole.Write)
                : doorMatched.Any(a => a.Role == DoorAssignmentRole.Write);

            return roleMatched ? (BaseError?)null : DoorErrors.AccessDenied();
        });

        if (result.IsFailure)
            return UnitResult.Failure(result.Error);
        return result.Value is null ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Value);
    }
}
