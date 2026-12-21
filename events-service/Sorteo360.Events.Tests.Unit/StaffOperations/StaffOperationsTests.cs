using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.StaffOperations;
using Sorteo360.Platform.Errors;
using Xunit;

namespace Sorteo360.Events.Tests.Unit.StaffOperations;

public sealed class StaffOperationsTests
{
    private sealed class FakeClock(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    private sealed class InMemoryStaffShiftRepository : IStaffShiftRepository
    {
        public List<StaffShift> Shifts { get; } = [];

        public Task<Result<IReadOnlyList<StaffShift>, BaseError>> ListAsync(Guid eventId, StaffShiftFilter filter, CancellationToken cancellationToken)
        {
            IEnumerable<StaffShift> q = Shifts.Where(s => s.EventId == eventId);
            if (filter.DoorId.HasValue) q = q.Where(s => s.DoorId == filter.DoorId.Value);
            if (filter.Status is not null) q = q.Where(s => s.Status == filter.Status);
            if (filter.ActiveAt.HasValue) q = q.Where(s => s.StartsAt <= filter.ActiveAt.Value && s.EndsAt > filter.ActiveAt.Value);
            if (filter.AssigneeUserId.HasValue) q = q.Where(s => s.AssigneeUserId == filter.AssigneeUserId.Value);
            return Task.FromResult(Result.Success<IReadOnlyList<StaffShift>, BaseError>(q.ToList()));
        }

        public Task<Result<Maybe<StaffShift>, BaseError>> GetByIdAsync(Guid eventId, Guid shiftId, CancellationToken cancellationToken)
        {
            var found = Shifts.FirstOrDefault(s => s.EventId == eventId && s.Id == shiftId);
            return Task.FromResult(Result.Success<Maybe<StaffShift>, BaseError>(found is null ? Maybe<StaffShift>.None : Maybe.From(found)));
        }

        public Task<Result<StaffShift, BaseError>> CreateAsync(StaffShift shift, CancellationToken cancellationToken)
        {
            if (shift.AssigneeUserId.HasValue && Shifts.Any(s =>
                    s.EventId == shift.EventId &&
                    s.AssigneeUserId == shift.AssigneeUserId &&
                    (s.Status == StaffShiftStatus.Scheduled || s.Status == StaffShiftStatus.Active) &&
                    s.StartsAt < shift.EndsAt &&
                    s.EndsAt > shift.StartsAt))
                return Task.FromResult(Result.Failure<StaffShift, BaseError>(StaffShiftErrors.AssigneeOverlap()));

            Shifts.Add(shift);
            return Task.FromResult(Result.Success<StaffShift, BaseError>(shift));
        }

        public Task<Result<StaffShift, BaseError>> UpdateAsync(StaffShift shift, CancellationToken cancellationToken)
        {
            var idx = Shifts.FindIndex(s => s.EventId == shift.EventId && s.Id == shift.Id);
            if (idx < 0)
                return Task.FromResult(Result.Failure<StaffShift, BaseError>(StaffShiftErrors.NotFound()));
            Shifts[idx] = shift;
            return Task.FromResult(Result.Success<StaffShift, BaseError>(shift));
        }

        public Task<Result<bool, BaseError>> DeleteAsync(Guid eventId, Guid shiftId, CancellationToken cancellationToken)
        {
            var removed = Shifts.RemoveAll(s => s.EventId == eventId && s.Id == shiftId);
            return Task.FromResult(removed > 0
                ? Result.Success<bool, BaseError>(true)
                : Result.Failure<bool, BaseError>(StaffShiftErrors.NotFound()));
        }

        public Task<Result<StaffShiftTask, BaseError>> AddTaskAsync(StaffShiftTask task, CancellationToken cancellationToken)
        {
            var idx = Shifts.FindIndex(s => s.EventId == task.EventId && s.Id == task.ShiftId);
            if (idx < 0)
                return Task.FromResult(Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.NotFound()));
            var shift = Shifts[idx];
            var tasks = shift.Tasks.Append(task).ToList();
            Shifts[idx] = shift with { Tasks = tasks };
            return Task.FromResult(Result.Success<StaffShiftTask, BaseError>(task));
        }

        public Task<Result<StaffShiftTask, BaseError>> UpdateTaskAsync(StaffShiftTask task, CancellationToken cancellationToken)
        {
            var sIdx = Shifts.FindIndex(s => s.EventId == task.EventId && s.Id == task.ShiftId);
            if (sIdx < 0)
                return Task.FromResult(Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.NotFound()));
            var shift = Shifts[sIdx];
            var tIdx = shift.Tasks.ToList().FindIndex(t => t.Id == task.Id);
            if (tIdx < 0)
                return Task.FromResult(Result.Failure<StaffShiftTask, BaseError>(StaffShiftErrors.TaskNotFound()));
            var list = shift.Tasks.ToList();
            list[tIdx] = task;
            Shifts[sIdx] = shift with { Tasks = list };
            return Task.FromResult(Result.Success<StaffShiftTask, BaseError>(task));
        }

        public Task<Result<bool, BaseError>> DeleteTaskAsync(Guid eventId, Guid shiftId, Guid taskId, CancellationToken cancellationToken)
        {
            var sIdx = Shifts.FindIndex(s => s.EventId == eventId && s.Id == shiftId);
            if (sIdx < 0)
                return Task.FromResult(Result.Failure<bool, BaseError>(StaffShiftErrors.NotFound()));
            var shift = Shifts[sIdx];
            var list = shift.Tasks.Where(t => t.Id != taskId).ToList();
            Shifts[sIdx] = shift with { Tasks = list };
            return Task.FromResult(Result.Success<bool, BaseError>(true));
        }
    }

    private sealed class InMemoryTeamShareLinkRepository : ITeamShareLinkRepository
    {
        public List<TeamShareLink> Links { get; } = [];

        public Task<Result<IReadOnlyList<TeamShareLink>, BaseError>> ListAsync(Guid eventId, CancellationToken cancellationToken) =>
            Task.FromResult(Result.Success<IReadOnlyList<TeamShareLink>, BaseError>(Links.Where(l => l.EventId == eventId).ToList()));

        public Task<Result<Maybe<TeamShareLink>, BaseError>> GetByIdAsync(Guid eventId, Guid linkId, CancellationToken cancellationToken)
        {
            var found = Links.FirstOrDefault(l => l.EventId == eventId && l.Id == linkId);
            return Task.FromResult(Result.Success<Maybe<TeamShareLink>, BaseError>(found is null ? Maybe<TeamShareLink>.None : Maybe.From(found)));
        }

        public Task<Result<Maybe<TeamShareLink>, BaseError>> GetByTokenHashPublicAsync(string tokenHash, CancellationToken cancellationToken)
        {
            var found = Links.FirstOrDefault(l => l.TokenHash == tokenHash);
            return Task.FromResult(Result.Success<Maybe<TeamShareLink>, BaseError>(found is null ? Maybe<TeamShareLink>.None : Maybe.From(found)));
        }

        public Task<Result<TeamShareLink, BaseError>> CreateAsync(TeamShareLink link, CancellationToken cancellationToken)
        {
            Links.Add(link);
            return Task.FromResult(Result.Success<TeamShareLink, BaseError>(link));
        }

        public Task<Result<TeamShareLink, BaseError>> RevokeAsync(Guid eventId, Guid linkId, Guid revokedById, DateTimeOffset revokedAt, CancellationToken cancellationToken)
        {
            var idx = Links.FindIndex(l => l.EventId == eventId && l.Id == linkId);
            if (idx < 0)
                return Task.FromResult(Result.Failure<TeamShareLink, BaseError>(TeamShareLinkErrors.NotFound()));
            var link = Links[idx];
            if (!link.RevokedAt.HasValue)
            {
                link = link with { RevokedAt = revokedAt, RevokedById = revokedById };
                Links[idx] = link;
            }
            return Task.FromResult(Result.Success<TeamShareLink, BaseError>(link));
        }

        public Task<Result<bool, BaseError>> RecordUsePublicAsync(Guid linkId, DateTimeOffset usedAt, CancellationToken cancellationToken)
        {
            var idx = Links.FindIndex(l => l.Id == linkId);
            if (idx >= 0)
            {
                var l = Links[idx];
                Links[idx] = l with { LastUsedAt = usedAt, UseCount = l.UseCount + 1 };
            }
            return Task.FromResult(Result.Success<bool, BaseError>(true));
        }
    }

    [Fact]
    public async Task CreateShift_InvalidTimeRange_ReturnsShiftInvalidTimeRange()
    {
        var clock = new FakeClock(new DateTimeOffset(2026, 12, 21, 15, 0, 0, TimeSpan.Zero));
        var svc = new StaffShiftService(new InMemoryStaffShiftRepository(), clock);

        var res = await svc.CreateAsync(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            new CreateStaffShiftInput(null, "Escáner", "Puerta Norte", null, "Ana", null, clock.Now, clock.Now, null),
            CancellationToken.None);

        Assert.True(res.IsFailure);
        Assert.Equal("SHIFT_INVALID_TIME_RANGE", res.Error.Code);
    }

    [Fact]
    public async Task UpdateShift_TerminalStatus_RejectsTransition()
    {
        var clock = new FakeClock(new DateTimeOffset(2026, 12, 21, 15, 0, 0, TimeSpan.Zero));
        var svc = new StaffShiftService(new InMemoryStaffShiftRepository(), clock);
        var eventId = Guid.NewGuid();

        var created = await svc.CreateAsync(
            Guid.NewGuid(),
            eventId,
            Guid.NewGuid(),
            new CreateStaffShiftInput(null, "Escáner", "Puerta Norte", null, "Ana", null, clock.Now, clock.Now.AddHours(2), null),
            CancellationToken.None);
        Assert.True(created.IsSuccess);

        var cancelled = await svc.UpdateAsync(eventId, created.Value.Id, new UpdateStaffShiftInput(Status: StaffShiftStatus.Cancelled), CancellationToken.None);
        Assert.True(cancelled.IsSuccess);

        var reopen = await svc.UpdateAsync(eventId, created.Value.Id, new UpdateStaffShiftInput(Status: StaffShiftStatus.Active), CancellationToken.None);
        Assert.True(reopen.IsFailure);
        Assert.Equal("SHIFT_INVALID_STATUS_TRANSITION", reopen.Error.Code);
    }

    [Fact]
    public async Task UpdateTask_CompletesAndUncompletes_AndBlocksOnCancelledShift()
    {
        var clock = new FakeClock(new DateTimeOffset(2026, 12, 21, 15, 0, 0, TimeSpan.Zero));
        var svc = new StaffShiftService(new InMemoryStaffShiftRepository(), clock);
        var eventId = Guid.NewGuid();

        var created = await svc.CreateAsync(
            Guid.NewGuid(),
            eventId,
            Guid.NewGuid(),
            new CreateStaffShiftInput(
                null, "Escáner", "Puerta Norte", null, "Ana", null,
                clock.Now, clock.Now.AddHours(2), null,
                [new CreateStaffShiftTaskInput("Probar lector QR")]),
            CancellationToken.None);
        Assert.True(created.IsSuccess);
        var taskId = created.Value.Tasks[0].Id;

        var done = await svc.UpdateTaskAsync(eventId, created.Value.Id, taskId, new UpdateStaffShiftTaskInput(IsCompleted: true), "Ana", false, CancellationToken.None);
        Assert.True(done.IsSuccess);
        Assert.True(done.Value.IsCompleted);
        Assert.Equal(clock.Now, done.Value.CompletedAt);
        Assert.Equal("Ana", done.Value.CompletedByName);

        var undone = await svc.UpdateTaskAsync(eventId, created.Value.Id, taskId, new UpdateStaffShiftTaskInput(IsCompleted: false), "Ana", false, CancellationToken.None);
        Assert.True(undone.IsSuccess);
        Assert.False(undone.Value.IsCompleted);
        Assert.Null(undone.Value.CompletedAt);

        await svc.UpdateAsync(eventId, created.Value.Id, new UpdateStaffShiftInput(Status: StaffShiftStatus.Cancelled), CancellationToken.None);
        var blocked = await svc.UpdateTaskAsync(eventId, created.Value.Id, taskId, new UpdateStaffShiftTaskInput(IsCompleted: true), "Ana", false, CancellationToken.None);
        Assert.True(blocked.IsFailure);
        Assert.Equal("SHIFT_CANCELLED", blocked.Error.Code);
    }

    [Fact]
    public async Task TeamShareLink_HashesToken_ExpiresAndRevokesImmediately()
    {
        var clock = new FakeClock(new DateTimeOffset(2026, 12, 21, 15, 0, 0, TimeSpan.Zero));
        var repo = new InMemoryTeamShareLinkRepository();
        var svc = new TeamShareLinkService(repo, clock);
        var eventId = Guid.NewGuid();
        var doorId = Guid.NewGuid();

        var created = await svc.CreateAsync(
            Guid.NewGuid(),
            eventId,
            Guid.NewGuid(),
            new CreateTeamShareLinkInput(doorId, null, "Puerta Norte", TeamShareLinkScope.DoorCheckin, clock.Now.AddHours(2)),
            CancellationToken.None);

        Assert.True(created.IsSuccess);
        Assert.Equal(64, created.Value.Link.TokenHash.Length);
        Assert.NotEqual(created.Value.Token, created.Value.Link.TokenHash);
        Assert.StartsWith("/puerta-equipo#t=", created.Value.SharePath);
        Assert.Equal(TeamShareLinkToken.Hash(created.Value.Token), created.Value.Link.TokenHash);

        var resolved = await svc.ResolveAsync(created.Value.Token, recordUse: true, CancellationToken.None);
        Assert.True(resolved.IsSuccess);
        Assert.Equal(doorId, resolved.Value.DoorId);
        Assert.Equal(1, repo.Links[0].UseCount);

        clock.Now = clock.Now.AddHours(3);
        var expired = await svc.ResolveAsync(created.Value.Token, recordUse: false, CancellationToken.None);
        Assert.True(expired.IsFailure);
        Assert.Equal("TEAM_LINK_EXPIRED", expired.Error.Code);

        clock.Now = clock.Now.AddHours(-2);
        await svc.RevokeAsync(eventId, created.Value.Link.Id, Guid.NewGuid(), CancellationToken.None);
        var revoked = await svc.ResolveAsync(created.Value.Token, recordUse: false, CancellationToken.None);
        Assert.True(revoked.IsFailure);
        Assert.Equal("TEAM_LINK_REVOKED", revoked.Error.Code);
    }

    [Fact]
    public async Task TeamShareLink_RejectsExpiryOver7Days()
    {
        var clock = new FakeClock(new DateTimeOffset(2026, 12, 21, 15, 0, 0, TimeSpan.Zero));
        var svc = new TeamShareLinkService(new InMemoryTeamShareLinkRepository(), clock);

        var res = await svc.CreateAsync(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            new CreateTeamShareLinkInput(Guid.NewGuid(), null, "Puerta Norte", TeamShareLinkScope.DoorRead, clock.Now.AddDays(8)),
            CancellationToken.None);

        Assert.True(res.IsFailure);
        Assert.Equal("TEAM_LINK_INVALID_EXPIRY", res.Error.Code);
    }
}
