using Microsoft.Extensions.Caching.Memory;
using Shouldly;
using Sorteo360.Events.Web.RaffleEndpoints;

namespace Sorteo360.Events.Tests.Unit.PeerMessages;

public sealed class WebhookReplayGuardTests
{
    [Fact]
    public void A_signature_is_accepted_once_per_event()
    {
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var evento = Guid.NewGuid();

        WebhookReplayGuard.FirstUse(cache, evento, "t=1,v1=aa").ShouldBeTrue();
        WebhookReplayGuard.FirstUse(cache, evento, "t=1,v1=aa").ShouldBeFalse();
        WebhookReplayGuard.FirstUse(cache, evento, "t=2,v1=bb").ShouldBeTrue();
        WebhookReplayGuard.FirstUse(cache, Guid.NewGuid(), "t=1,v1=aa").ShouldBeTrue();
    }
}
