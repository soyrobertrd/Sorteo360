using Microsoft.Extensions.Caching.Memory;
using Shouldly;
using Sorteo360.Events.Web.PeerMessageEndpoints;

namespace Sorteo360.Events.Tests.Unit.PeerMessages;

public sealed class AttemptLimiterTests
{
    [Fact]
    public void Blocks_after_the_limit_and_only_for_that_key()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        for (var i = 0; i < AttemptLimiter.MaxFailedCodes - 1; i++) AttemptLimiter.Register(cache, "a");
        AttemptLimiter.IsBlocked(cache, "a", AttemptLimiter.MaxFailedCodes).ShouldBeFalse();

        AttemptLimiter.Register(cache, "a");

        AttemptLimiter.IsBlocked(cache, "a", AttemptLimiter.MaxFailedCodes).ShouldBeTrue();
        AttemptLimiter.IsBlocked(cache, "b", AttemptLimiter.MaxFailedCodes).ShouldBeFalse();
    }

    [Fact]
    public async Task Concurrent_attempts_are_all_counted()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        await Task.WhenAll(Enumerable.Range(0, 200).Select(_ => Task.Run(() => AttemptLimiter.Register(cache, "c"))));

        cache.Get<int>("c").ShouldBe(200);
    }

    [Fact]
    public void Search_needs_three_letters()
    {
        Sorteo360.Events.Core.PeerMessages.PeerMessageRules.MinSearchLength.ShouldBe(3);
    }
}
