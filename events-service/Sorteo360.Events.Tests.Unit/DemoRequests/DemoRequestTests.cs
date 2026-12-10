using CSharpFunctionalExtensions;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.DemoRequests;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.DemoRequests;

public sealed class DemoRequestTests
{
    private readonly IDemoRequestRepository _repo = Substitute.For<IDemoRequestRepository>();

    private readonly IDemoRequestNotifier _notifier = Substitute.For<IDemoRequestNotifier>();

    private DemoRequestService Sut()
    {
        _repo.AddAsync(default!, default).ReturnsForAnyArgs(UnitResult.Success<BaseError>());
        return new DemoRequestService(_repo, TimeProvider.System, _notifier);
    }

    private static DemoRequestInput Input(string? email = "ana@empresa.do", string? website = null) =>
        new("  Ana Pérez ", "Empresa SRL", email, null, "Fiesta de empresa", null, 300, "Hola", website);

    [Fact]
    public async Task Create_SavesATrimmedNewRequest()
    {
        var r = await Sut().CreateAsync(Input(), CancellationToken.None);

        r.IsSuccess.ShouldBeTrue();
        await _repo.Received(1).AddAsync(
            Arg.Is<DemoRequest>(d => d.FullName == "Ana Pérez" && d.Status == DemoRequestStatus.New && d.Attendees == 300),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Create_AnswersOkButSavesNothing_WhenTheBotTrapIsFilled()
    {
        var r = await Sut().CreateAsync(Input(website: "http://spam"), CancellationToken.None);

        r.IsSuccess.ShouldBeTrue();
        await _repo.DidNotReceiveWithAnyArgs().AddAsync(default!, default);
        await _notifier.DidNotReceiveWithAnyArgs().NotifyAsync(default!, default);
    }

    [Fact]
    public async Task Create_NotifiesTheTeam_OnlyWhenTheRequestWasSaved()
    {
        var sut = Sut();
        await sut.CreateAsync(Input(), CancellationToken.None);
        await _notifier.ReceivedWithAnyArgs(1).NotifyAsync(default!, default);

        _notifier.ClearReceivedCalls();
        _repo.AddAsync(default!, default).ReturnsForAnyArgs(UnitResult.Failure(DemoRequestErrors.NotFound()));
        await sut.CreateAsync(Input(), CancellationToken.None);
        await _notifier.DidNotReceiveWithAnyArgs().NotifyAsync(default!, default);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("sin-arroba")]
    [InlineData("@empresa.do")]
    public async Task Create_RefusesABadEmail(string? email)
    {
        var r = await Sut().CreateAsync(Input(email), CancellationToken.None);

        r.Error.Code.ShouldBe("DEMO_REQUEST_INVALID");
    }
}
