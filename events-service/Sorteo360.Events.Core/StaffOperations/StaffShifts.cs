using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.StaffOperations;

public static class StaffShiftStatus
{
    public const string Scheduled = "scheduled";
    public const string Active = "active";
    public const string Completed = "completed";
    public const string Cancelled = "cancelled";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
        { Scheduled, Active, Completed, Cancelled };

    public static bool IsValid(string? status) =>
        status is not null && All.Contains(status);

    public static bool CanTransition(string current, string next)
    {
        if (current == next)
            return true;

        return current switch
        {
            Scheduled => next is Active or Completed or Cancelled,
            Active => next is Completed or Cancelled,
            Completed => false,
            Cancelled => false,
            _ => false,
        };
    }
}

public sealed record StaffShiftTask(
    Guid Id,
    Guid AccountId,
    Guid EventId,
    Guid ShiftId,
    string Title,
    string? Details,
    int SortOrder,
    bool IsCompleted,
    DateTimeOffset? CompletedAt,
    string? CompletedByName,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record StaffShift(
    Guid Id,
    Guid AccountId,
    Guid EventId,
    Guid? DoorId,
    string RoleTitle,
    string LocationLabel,
    Guid? AssigneeUserId,
    string AssigneeName,
    string? AssigneeContact,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string Status,
    string? Notes,
    Guid CreatedById,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<StaffShiftTask> Tasks);

public sealed record StaffShiftFilter(
    Guid? DoorId = null,
    string? Status = null,
    DateTimeOffset? ActiveAt = null,
    Guid? AssigneeUserId = null);

public sealed record CreateStaffShiftTaskInput(
    string Title,
    string? Details = null,
    int? SortOrder = null);

public sealed record CreateStaffShiftInput(
    Guid? DoorId,
    string RoleTitle,
    string LocationLabel,
    Guid? AssigneeUserId,
    string AssigneeName,
    string? AssigneeContact,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string? Notes,
    IReadOnlyList<CreateStaffShiftTaskInput>? Tasks = null);

public sealed record UpdateStaffShiftInput(
    bool UpdateDoorId = false,
    Guid? DoorId = null,
    string? RoleTitle = null,
    string? LocationLabel = null,
    bool UpdateAssigneeUserId = false,
    Guid? AssigneeUserId = null,
    string? AssigneeName = null,
    bool UpdateAssigneeContact = false,
    string? AssigneeContact = null,
    DateTimeOffset? StartsAt = null,
    DateTimeOffset? EndsAt = null,
    string? Status = null,
    bool UpdateNotes = false,
    string? Notes = null);

public sealed record UpdateStaffShiftTaskInput(
    bool? IsCompleted = null,
    string? Title = null,
    bool UpdateDetails = false,
    string? Details = null,
    int? SortOrder = null);

public static class StaffShiftErrors
{
    public static BaseError InvalidTimeRange() =>
        new("La hora de fin del turno debe ser posterior a la de inicio.", "SHIFT_INVALID_TIME_RANGE", ErrorKind.Conflict);

    public static BaseError NotFound() =>
        new("El turno no existe.", "SHIFT_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError TaskNotFound() =>
        new("La tarea del turno no existe.", "SHIFT_TASK_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError AssigneeOverlap() =>
        new("El operador ya tiene un turno solapado en este evento.", "SHIFT_ASSIGNEE_OVERLAP", ErrorKind.Conflict);

    public static BaseError InvalidStatusTransition() =>
        new("Transición de estado de turno no permitida.", "SHIFT_INVALID_STATUS_TRANSITION", ErrorKind.Conflict);

    public static BaseError Cancelled() =>
        new("No se pueden modificar tareas de un turno cancelado.", "SHIFT_CANCELLED", ErrorKind.Conflict);

    public static BaseError DeleteNotAllowed() =>
        new("Solo se pueden eliminar turnos en estado scheduled.", "SHIFT_DELETE_NOT_ALLOWED", ErrorKind.Conflict);

    public static BaseError DoorNotFound() =>
        new("La puerta indicada no existe en este evento.", "DOOR_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError InvalidInput(string message) =>
        new(message, "SHIFT_INVALID_INPUT", ErrorKind.Conflict);
}

public interface IStaffShiftRepository
{
    Task<Result<IReadOnlyList<StaffShift>, BaseError>> ListAsync(
        Guid eventId,
        StaffShiftFilter filter,
        CancellationToken cancellationToken);

    Task<Result<Maybe<StaffShift>, BaseError>> GetByIdAsync(
        Guid eventId,
        Guid shiftId,
        CancellationToken cancellationToken);

    Task<Result<StaffShift, BaseError>> CreateAsync(
        StaffShift shift,
        CancellationToken cancellationToken);

    Task<Result<StaffShift, BaseError>> UpdateAsync(
        StaffShift shift,
        CancellationToken cancellationToken);

    Task<Result<bool, BaseError>> DeleteAsync(
        Guid eventId,
        Guid shiftId,
        CancellationToken cancellationToken);

    Task<Result<StaffShiftTask, BaseError>> AddTaskAsync(
        StaffShiftTask task,
        CancellationToken cancellationToken);

    Task<Result<StaffShiftTask, BaseError>> UpdateTaskAsync(
        StaffShiftTask task,
        CancellationToken cancellationToken);

    Task<Result<bool, BaseError>> DeleteTaskAsync(
        Guid eventId,
        Guid shiftId,
        Guid taskId,
        CancellationToken cancellationToken);
}

public sealed class StaffShiftService
{
    private readonly IStaffShiftRepository _repository;
    private readonly TimeProvider _clock;

    public StaffShiftService(IStaffShiftRepository repository, TimeProvider clock)
    {
        _repository = repository;
        _clock = clock;
    }

    public Task<Result<IReadOnlyList<StaffShift>, BaseError>> ListAsync(
        Guid eventId,
        StaffShiftFilter filter,
        CancellationToken cancellationToken)
    {
        if (filter.Status is not null && !StaffShiftStatus.IsValid(filter.Status))
            return Task.FromResult(Result.Failure<IReadOnlyList<StaffShift>, BaseError>(
                StaffShiftErrors.InvalidInput("Estado de turno inválido.")));

        return _repository.ListAsync(eventId, filter, cancellationToken);
    }

    public Task<Result<Maybe<StaffShift>, BaseError>> GetByIdAsync(
        Guid eventId,
        Guid shiftId,
        CancellationToken cancellationToken) =>
        _repository.GetByIdAsync(eventId, shiftId, cancellationToken);

    public Task<Result<StaffShift, BaseError>> CreateAsync(
        Guid accountId,
        Guid eventId,
        Guid createdById,
        CreateStaffShiftInput input,
        CancellationToken cancellationToken)
    {
        if (input.EndsAt <= input.StartsAt)
            return Task.FromResult(Result.Failure<StaffShift, BaseError>(StaffShiftErrors.InvalidTimeRange()));

        var roleTitle = (input.RoleTitle ?? string.Empty).Trim();
        var locationLabel = (input.LocationLabel ?? string.Empty).Trim();
        var assigneeName = (input.AssigneeName ?? string.Empty).Trim();

        if (string.IsNullOrEmpty(roleTitle) || roleTitle.Length > 80)
            return Task.FromResult(Result.Failure<StaffShift, BaseError>(
                StaffShiftErrors.InvalidInput("roleTitle es obligatorio (máx. 80 caracteres).")));
        if (string.IsNullOrEmpty(locationLabel) || locationLabel.Length > 120)
            return Task.FromResult(Result.Failure<StaffShift, BaseError>(
                StaffShiftErrors.InvalidInput("locationLabel es obligatorio (máx. 120 caracteres).")));
        if (string.IsNullOrEmpty(assigneeName) || assigneeName.Length > 120)
            return Task.FromResult(Result.Failure<StaffShift, BaseError>(
                StaffShiftErrors.InvalidInput("assigneeName es obligatorio (máx. 120 caracteres).")));

        var now = _clock.GetUtcNow();
        var shiftId = Guid.NewGuid();
        var tasks = new List<StaffShiftTask>();

        if (input.Tasks is { Count: > 0 })
        {
            for (var i = 0; i < input.Tasks.Count; i++)
            {
                var t = input.Tasks[i];
                var title = (t.Title ?? string.Empty).Trim();
                if (string.IsNullOrEmpty(title) || title.Length > 160)
                    return Task.FromResult(Result.Failure<StaffShift, BaseError>(
                        StaffShiftErrors.InvalidInput("El título de cada tarea es obligatorio (máx. 160 caracteres).")));

                tasks.Add(new StaffShiftTask(
                    Id: Guid.NewGuid(),
                    AccountId: accountId,
                    EventId: eventId,
                    ShiftId: shiftId,
                    Title: title,
                    Details: string.IsNullOrWhiteSpace(t.Details) ? null : t.Details.Trim(),
                    SortOrder: t.SortOrder ?? i,
                    IsCompleted: false,
                    CompletedAt: null,
                    CompletedByName: null,
                    CreatedAt: now,
                    UpdatedAt: now));
            }
        }

        var shift = new StaffShift(
            Id: shiftId,
            AccountId: accountId,
            EventId: eventId,
            DoorId: input.DoorId,
            RoleTitle: roleTitle,
            LocationLabel: locationLabel,
            AssigneeUserId: input.AssigneeUserId,
            AssigneeName: assigneeName,
            AssigneeContact: string.IsNullOrWhiteSpace(input.AssigneeContact) ? null : input.AssigneeContact.Trim(),
            StartsAt: input.StartsAt.ToUniversalTime(),
            EndsAt: input.EndsAt.ToUniversalTime(),
            Status: StaffShiftStatus.Scheduled,
            Notes: string.IsNullOrWhiteSpace(input.Notes) ? null : input.Notes.Trim(),
            CreatedById: createdById,
            CreatedAt: now,
            UpdatedAt: now,
            Tasks: tasks);

        return _repository.CreateAsync(shift, cancellationToken);
    }

    public async Task<Result<StaffShift, BaseError>> UpdateAsync(
        Guid eventId,
        Guid shiftId,
        UpdateStaffShiftInput input,
        CancellationToken cancellationToken)
    {
        var existingResult = await _repository.GetByIdAsync(eventId, shiftId, cancellationToken);
        if (existingResult.IsFailure)
            return Result.Failure<StaffShift, BaseError>(existingResult.Error);
        if (existingResult.Value.HasNoValue)
            return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.NotFound());

        var existing = existingResult.Value.Value;
        var nextStatus = input.Status ?? existing.Status;
        if (!StaffShiftStatus.IsValid(nextStatus))
            return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.InvalidInput("Estado de turno inválido."));
        if (!StaffShiftStatus.CanTransition(existing.Status, nextStatus))
            return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.InvalidStatusTransition());

        var nextStartsAt = (input.StartsAt ?? existing.StartsAt).ToUniversalTime();
        var nextEndsAt = (input.EndsAt ?? existing.EndsAt).ToUniversalTime();
        if (nextEndsAt <= nextStartsAt)
            return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.InvalidTimeRange());

        var nextRoleTitle = input.RoleTitle is null ? existing.RoleTitle : input.RoleTitle.Trim();
        var nextLocation = input.LocationLabel is null ? existing.LocationLabel : input.LocationLabel.Trim();
        var nextAssigneeName = input.AssigneeName is null ? existing.AssigneeName : input.AssigneeName.Trim();

        if (string.IsNullOrEmpty(nextRoleTitle) || nextRoleTitle.Length > 80)
            return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.InvalidInput("roleTitle es obligatorio (máx. 80 caracteres)."));
        if (string.IsNullOrEmpty(nextLocation) || nextLocation.Length > 120)
            return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.InvalidInput("locationLabel es obligatorio (máx. 120 caracteres)."));
        if (string.IsNullOrEmpty(nextAssigneeName) || nextAssigneeName.Length > 120)
            return Result.Failure<StaffShift, BaseError>(StaffShiftErrors.InvalidInput("assigneeName es obligatorio (máx. 120 caracteres)."));

        var updated = existing with
        {
            DoorId = input.UpdateDoorId ? input.DoorId : existing.DoorId,
            RoleTitle = nextRoleTitle,
            LocationLabel = nextLocation,
            AssigneeUserId = input.UpdateAssigneeUserId ? input.AssigneeUserId : existing.AssigneeUserId,
            AssigneeName = nextAssigneeName,
            AssigneeContact = input.UpdateAssigneeContact
                ? (string.IsNullOrWhiteSpace(input.AssigneeContact) ? null : input.AssigneeContact.Trim())
                : existing.AssigneeContact,
            StartsAt = nextStartsAt,
            EndsAt = nextEndsAt,
            Status = nextStatus,
            Notes = input.UpdateNotes
                ? (string.IsNullOrWhiteSpace(input.Notes) ? null : input.Notes.Trim())
                : existing.Notes,
            UpdatedAt = _clock.GetUtcNow(),
        };

        return await _repository.UpdateAsync(updated, cancellationToken);
    }

    public async Task<Result<bool, BaseError>> DeleteAsync(
        Guid eventId,
        Guid shiftId,
        CancellationToken cancellationToken)
    {
        var existingResult = await _repository.GetByIdAsync(eventId, shiftId, cancellationToken);
        if (existingResult.IsFailure)
            return Result.Failure<bool, BaseError>(existingResult.Error);
        if (existingResult.Value.HasNoValue)
            return Result.Failure<bool, BaseError>(StaffShiftErrors.NotFound());

        if (existingResult.Value.Value.Status != StaffShiftStatus.Scheduled)
            return Result.Failure<bool, BaseError>(StaffShiftErrors.DeleteNotAllowed());

        return await _repository.DeleteAsync(eventId, shiftId, cancellationToken);
    }

    public async Task<Result<StaffShiftTask, BaseError>> AddTaskAsync(
        Guid eventId,
        Guid shiftId,
        CreateStaffShiftTaskInput input,
        CancellationToken cancellationToken)
    {
        var existingResult = await _repository.GetByIdAsync(eventId, shiftId, cancellationToken);
        if (existingResult.IsFailure)
            return Result.Failure<StaffShiftTask, BaseError>(existingResult.Error);
        if (existingResult.Value.HasNoValue)
            return Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.NotFound());

        var shift = existingResult.Value.Value;
        if (shift.Status == StaffShiftStatus.Cancelled)
            return Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.Cancelled());

        var title = (input.Title ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(title) || title.Length > 160)
            return Result.Failure<StaffShiftTask, BaseError>(
                StaffShiftErrors.InvalidInput("El título de la tarea es obligatorio (máx. 160 caracteres)."));

        var now = _clock.GetUtcNow();
        var nextOrder = input.SortOrder ?? (shift.Tasks.Count == 0 ? 0 : shift.Tasks.Max(t => t.SortOrder) + 1);

        var task = new StaffShiftTask(
            Id: Guid.NewGuid(),
            AccountId: shift.AccountId,
            EventId: shift.EventId,
            ShiftId: shift.Id,
            Title: title,
            Details: string.IsNullOrWhiteSpace(input.Details) ? null : input.Details.Trim(),
            SortOrder: nextOrder,
            IsCompleted: false,
            CompletedAt: null,
            CompletedByName: null,
            CreatedAt: now,
            UpdatedAt: now);

        return await _repository.AddTaskAsync(task, cancellationToken);
    }

    public async Task<Result<StaffShiftTask, BaseError>> UpdateTaskAsync(
        Guid eventId,
        Guid shiftId,
        Guid taskId,
        UpdateStaffShiftTaskInput input,
        string actorName,
        bool isAdmin,
        CancellationToken cancellationToken)
    {
        var existingResult = await _repository.GetByIdAsync(eventId, shiftId, cancellationToken);
        if (existingResult.IsFailure)
            return Result.Failure<StaffShiftTask, BaseError>(existingResult.Error);
        if (existingResult.Value.HasNoValue)
            return Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.NotFound());

        var shift = existingResult.Value.Value;
        if (shift.Status == StaffShiftStatus.Cancelled)
            return Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.Cancelled());

        var task = shift.Tasks.FirstOrDefault(t => t.Id == taskId);
        if (task is null)
            return Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.TaskNotFound());

        var now = _clock.GetUtcNow();
        var nextIsCompleted = input.IsCompleted ?? task.IsCompleted;
        var nextCompletedAt = nextIsCompleted
            ? (task.IsCompleted && task.CompletedAt.HasValue ? task.CompletedAt : now)
            : null;
        var nextCompletedBy = nextIsCompleted
            ? (task.IsCompleted && task.CompletedByName is not null ? task.CompletedByName : actorName)
            : null;

        var nextTitle = isAdmin && input.Title is not null ? input.Title.Trim() : task.Title;
        if (string.IsNullOrEmpty(nextTitle) || nextTitle.Length > 160)
            return Result.Failure<StaffShiftTask, BaseError>(
                StaffShiftErrors.InvalidInput("El título de la tarea es obligatorio (máx. 160 caracteres)."));

        var nextDetails = isAdmin && input.UpdateDetails
            ? (string.IsNullOrWhiteSpace(input.Details) ? null : input.Details.Trim())
            : task.Details;
        var nextOrder = isAdmin && input.SortOrder.HasValue ? input.SortOrder.Value : task.SortOrder;

        var updated = task with
        {
            Title = nextTitle,
            Details = nextDetails,
            SortOrder = nextOrder,
            IsCompleted = nextIsCompleted,
            CompletedAt = nextCompletedAt,
            CompletedByName = nextCompletedBy,
            UpdatedAt = now,
        };

        return await _repository.UpdateTaskAsync(updated, cancellationToken);
    }

    public async Task<Result<bool, BaseError>> DeleteTaskAsync(
        Guid eventId,
        Guid shiftId,
        Guid taskId,
        CancellationToken cancellationToken)
    {
        var existingResult = await _repository.GetByIdAsync(eventId, shiftId, cancellationToken);
        if (existingResult.IsFailure)
            return Result.Failure<bool, BaseError>(existingResult.Error);
        if (existingResult.Value.HasNoValue)
            return Result.Failure<bool, BaseError>(StaffShiftErrors.NotFound());

        return await _repository.DeleteTaskAsync(eventId, shiftId, taskId, cancellationToken);
    }
}
