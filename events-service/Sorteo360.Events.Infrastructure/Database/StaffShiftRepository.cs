using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.StaffOperations;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class StaffShiftRepository : IStaffShiftRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<StaffShiftRepository> _logger;

    public StaffShiftRepository(EventsDbContext context, ILogger<StaffShiftRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    private async Task<bool> DoorBelongsToEventAsync(Guid eventId, Guid doorId, CancellationToken cancellationToken)
    {
        var eventExists = await _context.Events.AsNoTracking().AnyAsync(e => e.Id == eventId, cancellationToken);
        if (!eventExists)
            return false;

        return await _context.EventDoors.AsNoTracking()
            .AnyAsync(d => d.Id == doorId && d.EventId == eventId, cancellationToken);
    }

    private async Task<bool> HasAssigneeOverlapAsync(
        Guid eventId,
        Guid assigneeUserId,
        DateTimeOffset startsAt,
        DateTimeOffset endsAt,
        Guid? excludeShiftId,
        CancellationToken cancellationToken)
    {
        return await _context.StaffShifts.AsNoTracking()
            .AnyAsync(s =>
                s.EventId == eventId &&
                s.AssigneeUserId == assigneeUserId &&
                (s.Status == StaffShiftStatus.Scheduled || s.Status == StaffShiftStatus.Active) &&
                (excludeShiftId == null || s.Id != excludeShiftId.Value) &&
                s.StartsAt < endsAt &&
                s.EndsAt > startsAt,
                cancellationToken);
    }

    private static StaffShiftTask MapTask(StaffShiftTaskData t) =>
        new(
            t.Id,
            t.AccountId,
            t.EventId,
            t.ShiftId,
            t.Title,
            t.Details,
            t.SortOrder,
            t.IsCompleted,
            t.CompletedAt,
            t.CompletedByName,
            t.CreatedAt,
            t.UpdatedAt);

    private static StaffShift MapShift(StaffShiftData s) =>
        new(
            s.Id,
            s.AccountId,
            s.EventId,
            s.DoorId,
            s.RoleTitle,
            s.LocationLabel,
            s.AssigneeUserId,
            s.AssigneeName,
            s.AssigneeContact,
            s.StartsAt,
            s.EndsAt,
            s.Status,
            s.Notes,
            s.CreatedById,
            s.CreatedAt,
            s.UpdatedAt,
            s.Tasks.OrderBy(t => t.SortOrder).ThenBy(t => t.CreatedAt).Select(MapTask).ToList());

    public Task<Result<IReadOnlyList<StaffShift>, BaseError>> ListAsync(
        Guid eventId,
        StaffShiftFilter filter,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<StaffShift>>(_logger, "listar turnos de personal", async () =>
        {
            var query = _context.StaffShifts.AsNoTracking()
                .Include(s => s.Tasks)
                .Where(s => s.EventId == eventId);

            if (filter.DoorId.HasValue)
                query = query.Where(s => s.DoorId == filter.DoorId.Value);

            if (filter.Status is not null)
                query = query.Where(s => s.Status == filter.Status);

            if (filter.ActiveAt.HasValue)
            {
                var at = filter.ActiveAt.Value.ToUniversalTime();
                query = query.Where(s => s.StartsAt <= at && s.EndsAt > at);
            }

            if (filter.AssigneeUserId.HasValue)
                query = query.Where(s => s.AssigneeUserId == filter.AssigneeUserId.Value);

            var rows = await query
                .OrderBy(s => s.StartsAt)
                .ThenBy(s => s.LocationLabel)
                .ToListAsync(cancellationToken);

            return rows.Select(MapShift).ToList();
        });

    public Task<Result<Maybe<StaffShift>, BaseError>> GetByIdAsync(
        Guid eventId,
        Guid shiftId,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<StaffShift>>(_logger, "obtener turno de personal", async () =>
        {
            var row = await _context.StaffShifts.AsNoTracking()
                .Include(s => s.Tasks)
                .FirstOrDefaultAsync(s => s.EventId == eventId && s.Id == shiftId, cancellationToken);

            return row is null ? Maybe<StaffShift>.None : Maybe.From(MapShift(row));
        });

    public Task<Result<StaffShift, BaseError>> CreateAsync(
        StaffShift shift,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "crear turno de personal", async () =>
        {
            if (shift.DoorId.HasValue && !await DoorBelongsToEventAsync(shift.EventId, shift.DoorId.Value, cancellationToken))
                return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.DoorNotFound());

            if (shift.AssigneeUserId.HasValue && await HasAssigneeOverlapAsync(
                    shift.EventId, shift.AssigneeUserId.Value, shift.StartsAt, shift.EndsAt, null, cancellationToken))
                return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.AssigneeOverlap());

            var data = new StaffShiftData
            {
                Id = shift.Id,
                AccountId = shift.AccountId,
                EventId = shift.EventId,
                DoorId = shift.DoorId,
                RoleTitle = shift.RoleTitle,
                LocationLabel = shift.LocationLabel,
                AssigneeUserId = shift.AssigneeUserId,
                AssigneeName = shift.AssigneeName,
                AssigneeContact = shift.AssigneeContact,
                StartsAt = shift.StartsAt,
                EndsAt = shift.EndsAt,
                Status = shift.Status,
                Notes = shift.Notes,
                CreatedById = shift.CreatedById,
                CreatedAt = shift.CreatedAt,
                UpdatedAt = shift.UpdatedAt,
                Tasks = shift.Tasks.Select(t => new StaffShiftTaskData
                {
                    Id = t.Id,
                    AccountId = t.AccountId,
                    EventId = t.EventId,
                    ShiftId = t.ShiftId,
                    Title = t.Title,
                    Details = t.Details,
                    SortOrder = t.SortOrder,
                    IsCompleted = t.IsCompleted,
                    CompletedAt = t.CompletedAt,
                    CompletedByName = t.CompletedByName,
                    CreatedAt = t.CreatedAt,
                    UpdatedAt = t.UpdatedAt,
                }).ToList(),
            };

            _context.StaffShifts.Add(data);
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<StaffShift, BaseError>(MapShift(data));
        });

    public Task<Result<StaffShift, BaseError>> UpdateAsync(
        StaffShift shift,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "actualizar turno de personal", async () =>
        {
            var data = await _context.StaffShifts
                .Include(s => s.Tasks)
                .FirstOrDefaultAsync(s => s.EventId == shift.EventId && s.Id == shift.Id, cancellationToken);
            if (data is null)
                return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.NotFound());

            if (shift.DoorId.HasValue && !await DoorBelongsToEventAsync(shift.EventId, shift.DoorId.Value, cancellationToken))
                return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.DoorNotFound());

            if (shift.AssigneeUserId.HasValue &&
                (shift.Status is StaffShiftStatus.Scheduled or StaffShiftStatus.Active) &&
                await HasAssigneeOverlapAsync(
                    shift.EventId, shift.AssigneeUserId.Value, shift.StartsAt, shift.EndsAt, shift.Id, cancellationToken))
                return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.AssigneeOverlap());

            data.DoorId = shift.DoorId;
            data.RoleTitle = shift.RoleTitle;
            data.LocationLabel = shift.LocationLabel;
            data.AssigneeUserId = shift.AssigneeUserId;
            data.AssigneeName = shift.AssigneeName;
            data.AssigneeContact = shift.AssigneeContact;
            data.StartsAt = shift.StartsAt;
            data.EndsAt = shift.EndsAt;
            data.Status = shift.Status;
            data.Notes = shift.Notes;
            data.UpdatedAt = shift.UpdatedAt;

            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<StaffShift, BaseError>(MapShift(data));
        });

    public Task<Result<bool, BaseError>> DeleteAsync(
        Guid eventId,
        Guid shiftId,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "eliminar turno de personal", async () =>
        {
            var data = await _context.StaffShifts
                .FirstOrDefaultAsync(s => s.EventId == eventId && s.Id == shiftId, cancellationToken);
            if (data is null)
                return Result.Failure<bool, BaseError>(StaffShiftErrors.NotFound());

            _context.StaffShifts.Remove(data);
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<bool, BaseError>(true);
        });

    public Task<Result<StaffShiftTask, BaseError>> AddTaskAsync(
        StaffShiftTask task,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "agregar tarea a turno", async () =>
        {
            var shiftExists = await _context.StaffShifts.AnyAsync(
                s => s.EventId == task.EventId && s.Id == task.ShiftId, cancellationToken);
            if (!shiftExists)
                return Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.NotFound());

            var data = new StaffShiftTaskData
            {
                Id = task.Id,
                AccountId = task.AccountId,
                EventId = task.EventId,
                ShiftId = task.ShiftId,
                Title = task.Title,
                Details = task.Details,
                SortOrder = task.SortOrder,
                IsCompleted = task.IsCompleted,
                CompletedAt = task.CompletedAt,
                CompletedByName = task.CompletedByName,
                CreatedAt = task.CreatedAt,
                UpdatedAt = task.UpdatedAt,
            };

            _context.StaffShiftTasks.Add(data);
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<StaffShiftTask, BaseError>(MapTask(data));
        });

    public Task<Result<StaffShiftTask, BaseError>> UpdateTaskAsync(
        StaffShiftTask task,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "actualizar tarea de turno", async () =>
        {
            var data = await _context.StaffShiftTasks
                .FirstOrDefaultAsync(
                    t => t.EventId == task.EventId && t.ShiftId == task.ShiftId && t.Id == task.Id,
                    cancellationToken);
            if (data is null)
                return Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.TaskNotFound());

            data.Title = task.Title;
            data.Details = task.Details;
            data.SortOrder = task.SortOrder;
            data.IsCompleted = task.IsCompleted;
            data.CompletedAt = task.CompletedAt;
            data.CompletedByName = task.CompletedByName;
            data.UpdatedAt = task.UpdatedAt;

            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<StaffShiftTask, BaseError>(MapTask(data));
        });

    public Task<Result<bool, BaseError>> DeleteTaskAsync(
        Guid eventId,
        Guid shiftId,
        Guid taskId,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "eliminar tarea de turno", async () =>
        {
            var data = await _context.StaffShiftTasks
                .FirstOrDefaultAsync(
                    t => t.EventId == eventId && t.ShiftId == shiftId && t.Id == taskId,
                    cancellationToken);
            if (data is null)
                return Result.Failure<bool, BaseError>(StaffShiftErrors.TaskNotFound());

            _context.StaffShiftTasks.Remove(data);
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<bool, BaseError>(true);
        });
}
