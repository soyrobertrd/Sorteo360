using CSharpFunctionalExtensions;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Tests.Unit.Shared;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.Doors;

public sealed class DoorFase1Tests
{
    private static readonly Guid EventId = Guid.NewGuid();
    private static readonly Guid RosterId = Guid.NewGuid();
    private static readonly Guid UserId = Guid.NewGuid();

    private readonly IDoorRepository _repository = Substitute.For<IDoorRepository>();
    private readonly TestTimeProvider _clock = new();
    private DateTimeOffset Now => _clock.GetUtcNow();
    private readonly DoorService _sut;

    public DoorFase1Tests()
    {
        _sut = new DoorService(_repository, _clock);
        _repository.RosterOfAsync(EventId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe.From(RosterId)));
        _repository.ListAsync(RosterId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<Door>, BaseError>([]));
    }

    [Fact]
    public async Task Create_RefusesNonPositiveCapacity_OrInvertedWindow()
    {
        var badCap = await _sut.CreateAsync(EventId, "VIP", null, CancellationToken.None, capacity: 0);
        badCap.Error.Code.ShouldBe("DOOR_INVALID");

        var badWindow = await _sut.CreateAsync(
            EventId, "VIP", null, CancellationToken.None,
            opensAt: Now.AddHours(2), closesAt: Now.AddHours(1));
        badWindow.Error.Code.ShouldBe("DOOR_INVALID");
    }

    [Fact]
    public async Task CheckIn_RefusesEntry_WhenBeforeOpensAt_OrAfterClosesAt()
    {
        var doorEarly = new Door(Guid.NewGuid(), RosterId, "VIP", true, null, Now,
            OpensAt: Now.AddMinutes(10), ClosesAt: Now.AddHours(2));
        var doorLate = new Door(Guid.NewGuid(), RosterId, "Norte", true, null, Now,
            OpensAt: Now.AddHours(-2), ClosesAt: Now.AddMinutes(-5));
        _repository.ListAsync(RosterId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<Door>, BaseError>([doorEarly, doorLate]));

        var resEarly = await _sut.CheckInAsync(EventId, "A1", null, doorEarly.Id, "qr", UserId, null, CancellationToken.None);
        resEarly.Error.Code.ShouldBe("DOOR_OUTSIDE_WINDOW");

        var resLate = await _sut.CheckInAsync(EventId, "A1", null, doorLate.Id, "qr", UserId, null, CancellationToken.None);
        resLate.Error.Code.ShouldBe("DOOR_OUTSIDE_WINDOW");
    }

    [Fact]
    public async Task CheckIn_RefusesEntry_WhenParticipantTypeIsNotAllowed()
    {
        var door = new Door(Guid.NewGuid(), RosterId, "VIP", true, null, Now, AllowedTypes: ["vip", "ponente"]);
        _repository.ListAsync(RosterId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<Door>, BaseError>([door]));
        var generalPerson = new DoorPerson(Guid.NewGuid(), "Juan", "E1", null, false, null, null, null, false, "general");
        _repository.FindByCodeAsync(RosterId, "E1", Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<DoorPerson>, BaseError>([generalPerson]));

        var result = await _sut.CheckInAsync(EventId, "E1", null, door.Id, "qr", UserId, null, CancellationToken.None);

        result.Error.Code.ShouldBe("DOOR_AUDIENCE_NOT_ALLOWED");
    }

    [Fact]
    public async Task CheckIn_AllowsEntry_WhenParticipantTypeMatchesAllowedTypesCaseInsensitive()
    {
        var door = new Door(Guid.NewGuid(), RosterId, "VIP", true, null, Now, AllowedTypes: ["vip"]);
        _repository.ListAsync(RosterId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<Door>, BaseError>([door]));
        var vipPerson = new DoorPerson(Guid.NewGuid(), "Ana", "V1", null, false, null, null, null, false, "VIP");
        _repository.FindByCodeAsync(RosterId, Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<DoorPerson>, BaseError>([vipPerson]));
        _repository.CheckInAsync(default, default, default, default!, default, default, default, default)
            .ReturnsForAnyArgs(Result.Success<Guid?, BaseError>(Guid.NewGuid()));

        var result = await _sut.CheckInAsync(EventId, "V1", null, door.Id, "qr", UserId, null, CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        result.Value.Status.ShouldBe(DoorCheckInStatus.Entered);
    }

    [Fact]
    public async Task CheckIn_RefusesEntry_WhenDoorCapacityReached_UnlessAuthorizedOverLimit()
    {
        var door = new Door(Guid.NewGuid(), RosterId, "Salón A", true, null, Now, Capacity: 10);
        _repository.ListAsync(RosterId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<Door>, BaseError>([door]));
        _repository.CountInsideDoorAsync(RosterId, door.Id, Arg.Any<CancellationToken>())
            .Returns(Result.Success<int, BaseError>(10));

        var blocked = await _sut.CheckInAsync(EventId, "A1", null, door.Id, "qr", UserId, null, CancellationToken.None);
        blocked.Error.Code.ShouldBe("DOOR_DOOR_CAPACITY_REACHED");

        var person = new DoorPerson(Guid.NewGuid(), "Ana", "A1", null, false, null, null, null);
        _repository.FindByCodeAsync(RosterId, Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<DoorPerson>, BaseError>([person]));
        _repository.CheckInAsync(default, default, default, default!, default, default, default, default)
            .ReturnsForAnyArgs(Result.Success<Guid?, BaseError>(Guid.NewGuid()));

        var allowed = await _sut.CheckInAsync(
            EventId, "A1", null, door.Id, "qr", UserId, null, CancellationToken.None, authorizeOverLimit: true);
        allowed.IsSuccess.ShouldBeTrue();
        allowed.Value.Status.ShouldBe(DoorCheckInStatus.Entered);
    }

    [Fact]
    public async Task CheckOut_ReturnsExited_OrNotInside()
    {
        var person = new DoorPerson(Guid.NewGuid(), "Ana", "A1", null, true, Now.AddHours(-1), "Norte", "Op", InsideEvent: true);
        _repository.FindByCodeAsync(RosterId, Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<DoorPerson>, BaseError>([person]));
        _repository.CheckOutAsync(default, default, default, default!, default, default, default, default)
            .ReturnsForAnyArgs(
                Result.Success<Guid?, BaseError>(Guid.NewGuid()),
                Result.Success<Guid?, BaseError>(null));

        var exited = await _sut.CheckOutAsync(EventId, "A1", null, null, "qr", UserId, "Op", CancellationToken.None);
        exited.Value.Status.ShouldBe(DoorCheckInStatus.Exited);

        var notInside = await _sut.CheckOutAsync(EventId, "A1", null, null, "qr", UserId, "Op", CancellationToken.None);
        notInside.Value.Status.ShouldBe(DoorCheckInStatus.NotInside);
    }

    [Fact]
    public async Task BatchCheckIn_RejectsFutureActionAt_AndOver200Items()
    {
        var tooMany = Enumerable.Range(0, 201)
            .Select(i => new BatchCheckInItem($"k-{i}", null, "A1", null, BatchCheckInAction.In, Now))
            .ToList();
        var overLimit = await _sut.BatchCheckInAsync(EventId, tooMany, UserId, "Op", CancellationToken.None);
        overLimit.Error.Code.ShouldBe("DOOR_INVALID");

        _repository.FindExistingIdempotencyKeysAsync(RosterId, Arg.Any<IReadOnlyCollection<string>>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyDictionary<string, BatchCheckInEntryOutcome>, BaseError>(
                new Dictionary<string, BatchCheckInEntryOutcome>()));

        var futureItem = new BatchCheckInItem("k-fut", null, "A1", null, BatchCheckInAction.In, Now.AddMinutes(6));
        var missingCode = new BatchCheckInItem("k-miss", null, null, null, BatchCheckInAction.In, Now);
        var batch = await _sut.BatchCheckInAsync(EventId, [futureItem, missingCode], UserId, "Op", CancellationToken.None);

        batch.IsSuccess.ShouldBeTrue();
        batch.Value.Count.ShouldBe(2);
        batch.Value.ShouldContain(r => r.IdempotencyKey == "k-fut" && r.Status == DoorCheckInStatus.Invalid && r.ErrorCode == "DOOR_INVALID_ACTION_TIME");
        batch.Value.ShouldContain(r => r.IdempotencyKey == "k-miss" && r.Status == DoorCheckInStatus.Invalid && r.ErrorCode == "DOOR_INVALID");
    }

    [Fact]
    public async Task BatchCheckIn_OrdersByActionAtAsc_AndHandlesIdempotentDuplicate()
    {
        var existingId = Guid.NewGuid();
        _repository.FindExistingIdempotencyKeysAsync(RosterId, Arg.Any<IReadOnlyCollection<string>>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyDictionary<string, BatchCheckInEntryOutcome>, BaseError>(
                new Dictionary<string, BatchCheckInEntryOutcome>
                {
                    ["k-dup"] = new BatchCheckInEntryOutcome(DoorCheckInStatus.Duplicate, existingId, Now.AddMinutes(-10), false, null),
                }));

        var p1 = new DoorPerson(Guid.NewGuid(), "Ana", "A1", null, false, null, null, null);
        _repository.FindByCodeAsync(RosterId, "A1", Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<DoorPerson>, BaseError>([p1]));

        var processedOrder = new List<DateTimeOffset>();
        _repository.BatchCheckInEntryAsync(
                RosterId, p1.Id, null, "qr", UserId, "Op",
                Arg.Do<DateTimeOffset>(t => processedOrder.Add(t)), Arg.Any<string>(), false, Arg.Any<CancellationToken>())
            .Returns(ci => Result.Success<BatchCheckInEntryOutcome, BaseError>(
                new BatchCheckInEntryOutcome(DoorCheckInStatus.Entered, Guid.NewGuid(), ci.ArgAt<DateTimeOffset>(6), false, p1)));

        var tLate = Now.AddMinutes(-2);
        var tEarly = Now.AddMinutes(-15);
        var items = new[]
        {
            new BatchCheckInItem("k-late", null, "A1", null, BatchCheckInAction.In, tLate, "qr"),
            new BatchCheckInItem("k-dup", null, "A1", null, BatchCheckInAction.In, Now.AddMinutes(-5), "qr"),
            new BatchCheckInItem("k-early", null, "A1", null, BatchCheckInAction.In, tEarly, "qr"),
        };

        var result = await _sut.BatchCheckInAsync(EventId, items, UserId, "Op", CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        processedOrder.ShouldBe([tEarly, tLate]);
        result.Value.ShouldContain(r => r.IdempotencyKey == "k-dup" && r.Status == DoorCheckInStatus.Duplicate && r.CheckInId == existingId);
    }

    [Fact]
    public async Task DoorAssignmentService_ValidatesRole_AndUsesDefaultEventExpiration()
    {
        var repo = Substitute.For<IDoorAssignmentRepository>();
        var svc = new DoorAssignmentService(repo, _clock);

        var badRole = await svc.CreateAsync(EventId, UserId, null, "admin", null, UserId, CancellationToken.None);
        badRole.Error.Code.ShouldBe("DOOR_INVALID");

        var defaultExp = Now.AddHours(6);
        repo.GetDefaultExpirationAsync(EventId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<DateTimeOffset>, BaseError>(Maybe.From(defaultExp)));
        repo.CreateAsync(Arg.Any<DoorAssignment>(), Arg.Any<CancellationToken>())
            .Returns(ci => Result.Success<DoorAssignment, BaseError>(ci.Arg<DoorAssignment>()));

        var created = await svc.CreateAsync(EventId, UserId, null, DoorAssignmentRole.Write, null, UserId, CancellationToken.None);
        created.IsSuccess.ShouldBeTrue();
        created.Value.ExpiresAt.ShouldBe(defaultExp);
        created.Value.Role.ShouldBe(DoorAssignmentRole.Write);
    }
}
