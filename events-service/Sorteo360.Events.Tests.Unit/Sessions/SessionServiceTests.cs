using CSharpFunctionalExtensions;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.Sessions;
using Sorteo360.Events.Tests.Unit.Shared;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.Sessions;

public sealed class SessionServiceTests
{
    private static readonly Guid Event = Guid.NewGuid();
    private static readonly Guid Person = Guid.NewGuid();
    private static readonly DateTimeOffset Day = new(2027, 3, 10, 0, 0, 0, TimeSpan.FromHours(-4));
    private readonly ISessionRepository _repository = Substitute.For<ISessionRepository>();
    private readonly SessionService _sut;

    private readonly EventSession _ia = Session("Conferencia IA", 10, 11);
    private readonly EventSession _ventas = Session("Conferencia Ventas", 10, 11);
    private readonly EventSession _cierre = Session("Cierre", 11, 12);

    public SessionServiceTests()
    {
        _sut = new SessionService(_repository, new TestTimeProvider());
        _repository.RosterOfAsync(Event, Arg.Any<bool>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe.From(Event)));
        _repository.FindPersonAsync(Event, Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe.From(Person)));
        _repository.RegisterAsync(default!, default, default!, default, default)
            .ReturnsForAnyArgs(Result.Success<bool, BaseError>(true));
        SetupSessions((_ia, 0), (_ventas, 0), (_cierre, 0));
        SetupRegistered();
    }

    [Fact]
    public async Task Register_RefusesASessionAtTheSameTimeAsOneTheyAlreadyHave()
    {
        SetupRegistered(_ia);

        var result = await Register(_ventas.Id);

        result.Error.Code.ShouldBe("SESSION_TIME_CONFLICT");
        result.Error.Message.ShouldContain("Conferencia IA");
    }

    [Fact]
    public async Task Register_AcceptsASessionThatStartsWhenTheOtherEnds()
    {
        SetupRegistered(_ia);

        var result = await Register(_cierre.Id);

        result.IsSuccess.ShouldBeTrue();
    }

    [Fact]
    public async Task Register_RefusesTwoSimultaneousSessionsInTheSameRequest()
    {
        var result = await Register(_ia.Id, _ventas.Id);

        result.Error.Code.ShouldBe("SESSION_TIME_CONFLICT");
        await _repository.DidNotReceiveWithAnyArgs().RegisterAsync(default!, default, default!, default, default);
    }

    [Fact]
    public async Task Register_RefusesAFullSession()
    {
        var full = _cierre with { Capacity = 2 };
        SetupSessions((full, 2));

        var result = await Register(full.Id);

        result.Error.Code.ShouldBe("SESSION_FULL");
    }

    [Fact]
    public async Task PublicRegister_HidesSessionsNotOpenToThePublic()
    {
        var result = await _sut.RegisterAsync(Event, "ana@x.do", "Ana", [_ia.Id], "public_form", anonymous: true, CancellationToken.None);

        result.Error.Code.ShouldBe("SESSION_NOT_FOUND");
    }

    [Fact]
    public async Task PublicRegister_DoesNotAddTheStranger_WhenTheSessionIsFull()
    {
        var open = _ia with { PublicRegistration = true, Capacity = 1 };
        SetupSessions((open, 1));
        SetupModules("walk_ins");
        _repository.FindPersonAsync(Event, "nuevo@x.do", Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe<Guid>.None));

        var result = await _sut.RegisterAsync(Event, "nuevo@x.do", "Nuevo", [open.Id], "public_form", anonymous: true, CancellationToken.None);

        result.Error.Code.ShouldBe("SESSION_FULL");
        await _repository.DidNotReceiveWithAnyArgs().AddPersonAsync(default, default!, default, default, default, default);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("sessions")]
    public async Task PublicRegister_RejectsAStranger_WhenTheListIsClosed(string? module)
    {
        var open = _ia with { PublicRegistration = true };
        SetupSessions((open, 0));
        SetupModules(module);
        _repository.FindPersonAsync(Event, "nuevo@x.do", Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe<Guid>.None));

        var result = await _sut.RegisterAsync(Event, "nuevo@x.do", "Nuevo", [open.Id], "public_form", anonymous: true, CancellationToken.None);

        result.Error.Code.ShouldBe("SESSION_PERSON_NOT_FOUND");
        await _repository.DidNotReceiveWithAnyArgs().AddPersonAsync(default, default!, default, default, default, default);
    }

    [Fact]
    public async Task PublicRegister_AddsAStranger_WhenTheEventTakesWalkIns()
    {
        var open = _ia with { PublicRegistration = true };
        SetupSessions((open, 0));
        SetupModules("walk_ins");
        _repository.FindPersonAsync(Event, "nuevo@x.do", Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe<Guid>.None));
        _repository.AddPersonAsync(default, default!, default, default, default, default)
            .ReturnsForAnyArgs(Result.Success<Guid, BaseError>(Person));

        var result = await _sut.RegisterAsync(Event, "nuevo@x.do", "Nuevo", [open.Id], "public_form", anonymous: true, CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
    }

    [Theory]
    [InlineData("walk_ins", "Nuevo", null)]
    [InlineData("sessions", "Nuevo", "SESSION_REGISTRATION_CLOSED")]
    [InlineData("walk_ins", null, "SESSION_INVALID")]
    public async Task PublicRegister_WithoutSessions_AddsToTheRosterOnlyWithWalkIns(string module, string? name, string? code)
    {
        SetupSessions();
        SetupModules(module);
        _repository.FindPersonAsync(Event, "nuevo@x.do", Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe<Guid>.None));
        _repository.AddPersonAsync(default, default!, default, default, default, default)
            .ReturnsForAnyArgs(Result.Success<Guid, BaseError>(Person));

        var result = await _sut.RegisterAsync(Event, "nuevo@x.do", name, [], "public_form", anonymous: true, CancellationToken.None);

        (result.IsSuccess ? null : result.Error.Code).ShouldBe(code);
        await _repository.ReceivedWithAnyArgs(code is null ? 1 : 0).AddPersonAsync(default, default!, default, default, default, default);
    }

    private void SetupModules(string? module) =>
        _repository.ModulesOfAsync(Event, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<string>?, BaseError>(module is null ? null : [module]));

    private Task<Result<IReadOnlyList<EventSession>, BaseError>> Register(params Guid[] ids) =>
        _sut.RegisterAsync(Event, "A1", null, ids, "manual", anonymous: false, CancellationToken.None);

    private void SetupSessions(params (EventSession Session, int Registered)[] sessions) =>
        _repository.ListAsync(Event, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<EventSessionWithCounts>, BaseError>(
                sessions.Select(s => new EventSessionWithCounts(s.Session, s.Registered, 0)).ToList()));

    private void SetupRegistered(params EventSession[] sessions) =>
        _repository.RegisteredSessionsAsync(Event, Person, Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<EventSession>, BaseError>(sessions));

    private static EventSession Session(string name, int from, int to) => new(
        Guid.NewGuid(), Event, name, Day.AddHours(from), Day.AddHours(to), null, null, true, false, false, null);
}
