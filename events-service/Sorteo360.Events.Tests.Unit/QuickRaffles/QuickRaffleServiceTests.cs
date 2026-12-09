using CSharpFunctionalExtensions;
using Shouldly;
using Sorteo360.Events.Core.QuickRaffles;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.QuickRaffles;

public sealed class QuickRaffleServiceTests
{
    private sealed class FakeUsage : IQuickRaffleUsageRepository
    {
        public bool Allow = true;
        public int Claims;
        public Task<Result<bool, BaseError>> TryClaimAsync(string ipHash, DateTimeOffset now, TimeSpan window, CancellationToken ct)
        {
            Claims++;
            return Task.FromResult(Result.Success<bool, BaseError>(Allow));
        }
        public Task<Result<DateTimeOffset?, BaseError>> LastUseAsync(string ipHash, CancellationToken ct) =>
            Task.FromResult(Result.Success<DateTimeOffset?, BaseError>(null));
    }

    private static IReadOnlyList<string> Names(int n) => Enumerable.Range(1, n).Select(i => $"Persona {i}").ToList();

    private static (QuickRaffleService, FakeUsage) Make(bool allow = true)
    {
        var usage = new FakeUsage { Allow = allow };
        return (new QuickRaffleService(usage, TimeProvider.System), usage);
    }

    [Fact]
    public async Task Draw_GivesEachPrizeADifferentWinner()
    {
        var (s, _) = Make();
        var r = await s.DrawAsync(new QuickRaffleInput(Names(30), Names(20).Select(x => "Premio " + x).ToList(), null), "ip", default);
        r.IsSuccess.ShouldBeTrue();
        r.Value.Winners.Count.ShouldBe(20);
        r.Value.Winners.Select(w => w.Winner).Distinct().Count().ShouldBe(20);
    }

    [Theory]
    [InlineData(31, 1)]
    [InlineData(5, 21)]
    [InlineData(2, 3)]
    [InlineData(0, 1)]
    public async Task Draw_RejectsOutOfLimitsWithoutSpendingTheQuota(int people, int prizes)
    {
        var (s, usage) = Make();
        var r = await s.DrawAsync(new QuickRaffleInput(Names(people), Names(prizes), null), "ip", default);
        r.IsFailure.ShouldBeTrue();
        r.Error.Code.ShouldBe("QUICK_RAFFLE_INVALID");
        usage.Claims.ShouldBe(0);
    }

    [Fact]
    public async Task Draw_RejectsRepeatedNamesWithoutSpendingTheQuota()
    {
        var (s, usage) = Make();
        var r = await s.DrawAsync(new QuickRaffleInput(["Ana", " ana ", "Luis"], ["Premio"], null), "ip", default);
        r.Error.Code.ShouldBe("QUICK_RAFFLE_INVALID");
        usage.Claims.ShouldBe(0);
    }

    [Theory]
    [InlineData("203.0.113.7", "203.0.113.7")]
    [InlineData("::ffff:203.0.113.7", "203.0.113.7")]
    [InlineData("2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:db8:1:2::/64")]
    public void ClientKey_GroupsIpv6ByPrefixAndKeepsIpv4(string ip, string expected) =>
        QuickRaffleLimits.ClientKey(System.Net.IPAddress.Parse(ip)).ShouldBe(expected);

    [Fact]
    public async Task Draw_ReturnsLocked_WhenTheIpAlreadyUsedItsQuota()
    {
        var (s, _) = Make(allow: false);
        var r = await s.DrawAsync(new QuickRaffleInput(Names(3), Names(1), null), "ip", default);
        r.Error.Code.ShouldBe("QUICK_RAFFLE_LOCKED");
    }

    [Fact]
    public async Task Draw_IgnoresBotTrapWithoutClaiming()
    {
        var (s, usage) = Make();
        var r = await s.DrawAsync(new QuickRaffleInput(Names(3), Names(1), "http://spam"), "ip", default);
        r.IsSuccess.ShouldBeTrue();
        usage.Claims.ShouldBe(0);
    }
}
