using Microsoft.Extensions.Caching.Memory;
using Shouldly;
using Sorteo360.Events.Web.PeerMessageEndpoints;

namespace Sorteo360.Events.Tests.Unit.PeerMessages;

public sealed class FailedCodeLimiterTests
{
    [Fact]
    public void Blocks_after_the_limit_and_only_for_that_key()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        for (var i = 0; i < FailedCodeLimiter.MaxFailedCodes - 1; i++) FailedCodeLimiter.Register(cache, "a");
        FailedCodeLimiter.IsBlocked(cache, "a").ShouldBeFalse();

        FailedCodeLimiter.Register(cache, "a");

        FailedCodeLimiter.IsBlocked(cache, "a").ShouldBeTrue();
        FailedCodeLimiter.IsBlocked(cache, "b").ShouldBeFalse();
    }
}
