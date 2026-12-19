using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Doors;

public static class DoorAssignmentRole
{
    public const string Write = "write";
    public const string Read = "read";

    public static bool IsValid(string? role) => role is Write or Read;
}

public sealed record DoorAssignment(
    Guid Id,
    Guid EventId,
    Guid UserId,
    Guid? DoorId,
    string Role,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? RevokedAt,
    Guid CreatedById,
    DateTimeOffset CreatedAt);

public interface IDoorAssignmentRepository
{
    Task<Result<IReadOnlyList<DoorAssignment>, BaseError>> ListAsync(Guid eventId, CancellationToken cancellationToken);
    Task<Result<Maybe<DateTimeOffset>, BaseError>> GetDefaultExpirationAsync(Guid eventId, CancellationToken cancellationToken);
    Task<Result<DoorAssignment, BaseError>> CreateAsync(DoorAssignment assignment, CancellationToken cancellationToken);
    Task<Result<bool, BaseError>> RevokeAsync(Guid eventId, Guid assignmentId, DateTimeOffset now, CancellationToken cancellationToken);
    Task<UnitResult<BaseError>> CheckStaffAccessAsync(
        Guid eventId, Guid userId, Guid? doorId, string requiredRole, DateTimeOffset now, CancellationToken cancellationToken);
}

public sealed class DoorAssignmentService
{
    private readonly IDoorAssignmentRepository _repository;
    private readonly TimeProvider _clock;

    public DoorAssignmentService(IDoorAssignmentRepository repository, TimeProvider clock)
    {
        _repository = repository;
        _clock = clock;
    }

    public Task<Result<IReadOnlyList<DoorAssignment>, BaseError>> ListAsync(Guid eventId, CancellationToken cancellationToken) =>
        _repository.ListAsync(eventId, cancellationToken);

    public async Task<Result<DoorAssignment, BaseError>> CreateAsync(
        Guid eventId,
        Guid userId,
        Guid? doorId,
        string? role,
        DateTimeOffset? expiresAt,
        Guid createdById,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
            return Result.Failure<DoorAssignment, BaseError>(DoorErrors.Invalid("userId es obligatorio."));
        var normalizedRole = role?.Trim().ToLowerInvariant();
        if (!DoorAssignmentRole.IsValid(normalizedRole))
            return Result.Failure<DoorAssignment, BaseError>(DoorErrors.Invalid("role debe ser 'write' o 'read'."));

        var now = _clock.GetUtcNow();
        DateTimeOffset resolvedExpiresAt;
        if (expiresAt is { } explicitExpiry)
        {
            if (explicitExpiry <= now)
                return Result.Failure<DoorAssignment, BaseError>(DoorErrors.Invalid("expiresAt debe ser posterior a la hora actual."));
            resolvedExpiresAt = explicitExpiry;
        }
        else
        {
            var defaultExpiry = await _repository.GetDefaultExpirationAsync(eventId, cancellationToken);
            if (defaultExpiry.IsFailure)
                return Result.Failure<DoorAssignment, BaseError>(defaultExpiry.Error);
            if (!defaultExpiry.Value.HasValue)
                return Result.Failure<DoorAssignment, BaseError>(new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound));
            resolvedExpiresAt = defaultExpiry.Value.Value;
        }

        var assignment = new DoorAssignment(
            Guid.NewGuid(),
            eventId,
            userId,
            doorId,
            normalizedRole!,
            resolvedExpiresAt,
            null,
            createdById,
            now);

        return await _repository.CreateAsync(assignment, cancellationToken);
    }

    public async Task<UnitResult<BaseError>> RevokeAsync(Guid eventId, Guid assignmentId, CancellationToken cancellationToken)
    {
        var revoked = await _repository.RevokeAsync(eventId, assignmentId, _clock.GetUtcNow(), cancellationToken);
        if (revoked.IsFailure)
            return UnitResult.Failure(revoked.Error);
        return revoked.Value
            ? UnitResult.Success<BaseError>()
            : UnitResult.Failure(new BaseError("La asignación no existe o ya fue revocada.", "DOOR_ASSIGNMENT_NOT_FOUND", ErrorKind.NotFound));
    }

    public Task<UnitResult<BaseError>> CheckStaffAccessAsync(
        Guid eventId, Guid userId, Guid? doorId, string requiredRole, CancellationToken cancellationToken) =>
        _repository.CheckStaffAccessAsync(eventId, userId, doorId, requiredRole, _clock.GetUtcNow(), cancellationToken);
}
