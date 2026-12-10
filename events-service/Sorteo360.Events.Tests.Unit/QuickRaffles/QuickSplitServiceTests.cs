using CSharpFunctionalExtensions;
using Shouldly;
using Sorteo360.Events.Core.QuickRaffles;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.QuickRaffles;

public sealed class QuickSplitServiceTests
{
    private sealed class FakeSplits : IQuickSplitRepository
    {
        public bool Allow = true;
        public List<QuickSplitRecord> Saved = [];

        public Task<Result<bool, BaseError>> TrySaveAsync(
            string usageHash, DateTimeOffset now, TimeSpan window, IReadOnlyList<QuickSplitRecord> records, CancellationToken ct)
        {
            if (Allow) Saved.AddRange(records);
            return Task.FromResult(Result.Success<bool, BaseError>(Allow));
        }

        public Task<Result<QuickSplitRecord?, BaseError>> FindAsync(string id, DateTimeOffset now, CancellationToken ct) =>
            Task.FromResult(Result.Success<QuickSplitRecord?, BaseError>(Saved.FirstOrDefault(r => r.Id == id)));
    }

    private static readonly string[] People = ["Ana", "Luis", "Marta", "José", "Carla"];

    private static QuickSplitInput Input(
        string mode, string[]? people = null, string[]? topics = null, int? teams = null, string? website = null) =>
        new(mode, people ?? People, topics, teams, website);

    private static (QuickSplitService, FakeSplits) Make(bool allow = true)
    {
        var splits = new FakeSplits { Allow = allow };
        return (new QuickSplitService(splits, TimeProvider.System), splits);
    }

    [Fact]
    public async Task SecretFriend_GivesEachOneTheirOwnLinkAndNeverThemselves()
    {
        for (var i = 0; i < 100; i++)
        {
            var (s, splits) = Make();
            var view = (await s.DrawAsync(Input(QuickSplitModes.SecretFriend), "ip", default)).Value;
            view.ShareId.ShouldBeNull();
            view.Groups.SelectMany(g => g.Items).ShouldBe(splits.Saved.Select(r => r.Id));
            var pairs = splits.Saved.Select(r => r.Groups.Single()).ToList();
            pairs.ShouldAllBe(p => p.Name != p.Items[0]);
            pairs.Select(p => p.Items[0]).ShouldBe(People, ignoreOrder: true);
        }
    }

    [Fact]
    public async Task Teams_AreEvenAndKeepEveryone()
    {
        var (s, _) = Make();
        var view = (await s.DrawAsync(Input(QuickSplitModes.Teams, teams: 2), "ip", default)).Value;
        view.Groups.Select(g => g.Items.Count).ShouldBe([3, 2]);
        view.Groups.SelectMany(g => g.Items).ShouldBe(People, ignoreOrder: true);
        (await s.GetAsync(view.ShareId!, default)).Value.Groups.Count.ShouldBe(2);
    }

    [Theory]
    [InlineData(2)]
    [InlineData(9)]
    public async Task Topics_AssignsEveryTopicAndLeavesNobodyOut(int count)
    {
        var (s, _) = Make();
        var topics = Enumerable.Range(1, count).Select(i => $"Cap {i}").ToArray();
        var view = (await s.DrawAsync(Input(QuickSplitModes.Topics, topics: topics), "ip", default)).Value;
        view.Groups.ShouldAllBe(g => g.Items.Count > 0);
        view.Groups.SelectMany(g => g.Items).Distinct().ShouldBe(topics, ignoreOrder: true);
    }

    [Theory]
    [InlineData("secret_friend", 2, null)]
    [InlineData("teams", 3, 4)]
    [InlineData("topics", 3, null)]
    [InlineData("nope", 3, null)]
    public async Task Draw_RejectsBadInputWithoutSaving(string mode, int people, int? teams)
    {
        var (s, splits) = Make();
        var r = await s.DrawAsync(Input(mode, People.Take(people).ToArray(), teams: teams), "ip", default);
        r.Error.Code.ShouldBe("QUICK_SPLIT_INVALID");
        splits.Saved.ShouldBeEmpty();
    }

    [Fact]
    public async Task Draw_ReturnsLocked_AndTrapSavesNothing()
    {
        var (locked, _) = Make(allow: false);
        (await locked.DrawAsync(Input(QuickSplitModes.Turns), "ip", default)).Error.Code.ShouldBe("QUICK_RAFFLE_LOCKED");

        var (s, splits) = Make();
        (await s.DrawAsync(Input(QuickSplitModes.Turns, website: "spam"), "ip", default)).IsSuccess.ShouldBeTrue();
        splits.Saved.ShouldBeEmpty();
        (await s.GetAsync("nada", default)).Error.Code.ShouldBe("QUICK_SPLIT_NOT_FOUND");
    }
}
