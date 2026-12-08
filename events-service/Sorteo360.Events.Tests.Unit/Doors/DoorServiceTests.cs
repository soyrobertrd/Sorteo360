using CSharpFunctionalExtensions;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Tests.Unit.Shared;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.Doors;

public sealed class DoorServiceTests
{
    private static readonly Guid Event = Guid.NewGuid();
    private static readonly Guid Roster = Guid.NewGuid();
    private readonly IDoorRepository _repository = Substitute.For<IDoorRepository>();
    private readonly DoorService _sut;

    public DoorServiceTests()
    {
        _sut = new DoorService(_repository, new TestTimeProvider());
        _repository.RosterOfAsync(Event, Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe.From(Roster)));
        _repository.ListAsync(Roster, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<Door>, BaseError>([]));
    }

    [Theory]
    [InlineData("001-1234567-8", "11234567 8")]
    [InlineData("00112345678", "112345678")]
    [InlineData(" ab-12 ", "AB12")]
    public void NormalizeId_IgnoresDashesSpacesCaseAndLeadingZeros(string raw, string expected)
    {
        PersonText.NormalizeId(raw).ShouldBe(PersonText.NormalizeId(expected));
    }

    [Fact]
    public void Fold_RemovesAccents()
    {
        PersonText.Fold("  Núñez ÁVILA ").ShouldBe("nunez avila");
    }

    [Fact]
    public async Task CheckIn_RefusesParticipants_AtAVendorsOnlyDoor()
    {
        var door = new Door(Guid.NewGuid(), Roster, "Carga", true, null, DateTimeOffset.UtcNow, DoorAudience.Vendors);
        _repository.ListAsync(Roster, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<Door>, BaseError>([door]));

        var result = await _sut.CheckInAsync(Event, "123", null, door.Id, "qr", Guid.NewGuid(), null, CancellationToken.None);

        result.Error.Code.ShouldBe("DOOR_VENDORS_ONLY");
    }

    [Fact]
    public async Task Create_RefusesAnUnknownAudience()
    {
        var result = await _sut.CreateAsync(Event, "Principal", null, CancellationToken.None, "vip");

        result.Error.Code.ShouldBe("DOOR_INVALID");
    }

    [Fact]
    public async Task CheckIn_ReturnsTheCandidatesWithoutCheckingAnyoneIn_WhenTheCodeIsAmbiguous()
    {
        SetupFound(Person("Ana"), Person("Luis"));

        var result = await _sut.CheckInAsync(Event, "123", null, null, "typed_id", Guid.NewGuid(), "Portero", CancellationToken.None);

        result.Value.Status.ShouldBe(DoorCheckInStatus.Ambiguous);
        result.Value.Candidates.Count.ShouldBe(2);
        await _repository.DidNotReceiveWithAnyArgs().CheckInAsync(default, default, default, default!, default, default, default, default);
    }

    [Fact]
    public async Task CheckIn_ReturnsNotFound_WhenNobodyMatches()
    {
        SetupFound();

        var result = await _sut.CheckInAsync(Event, "999", null, null, "qr", Guid.NewGuid(), null, CancellationToken.None);

        result.Value.Status.ShouldBe(DoorCheckInStatus.NotFound);
    }

    [Fact]
    public async Task CheckIn_ReturnsAlready_WhenThePersonHadEnteredBefore()
    {
        SetupFound(Person("Ana"));
        _repository.CheckInAsync(default, default, default, default!, default, default, default, default)
            .ReturnsForAnyArgs(Result.Success<Guid?, BaseError>(null));

        var result = await _sut.CheckInAsync(Event, "A1", null, null, "qr", Guid.NewGuid(), null, CancellationToken.None);

        result.Value.Status.ShouldBe(DoorCheckInStatus.Already);
    }

    [Fact]
    public async Task CheckIn_RefusesAnInactiveDoor()
    {
        var door = new Door(Guid.NewGuid(), Roster, "Norte", false, null, DateTimeOffset.UnixEpoch);
        _repository.ListAsync(Roster, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<Door>, BaseError>([door]));

        var result = await _sut.CheckInAsync(Event, "A1", null, door.Id, "qr", Guid.NewGuid(), null, CancellationToken.None);

        result.Error.Code.ShouldBe("DOOR_INACTIVE");
    }

    private void SetupFound(params DoorPerson[] people) =>
        _repository.FindByCodeAsync(Roster, Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<DoorPerson>, BaseError>(people));

    private static DoorPerson Person(string name) =>
        new(Guid.NewGuid(), name, "A1", null, false, null, null, null);
}
