using Shouldly;
using Sorteo360.Events.Core.PeerMessages;

namespace Sorteo360.Events.Tests.Unit.PeerMessages;

public sealed class PeerMessageRulesTests
{
    private static readonly PeerMessageConfig Config = PeerMessageConfig.Default(Guid.NewGuid()) with { Enabled = true };
    private static readonly Guid Me = Guid.NewGuid();
    private static readonly Guid Other = Guid.NewGuid();

    private static string? Code(string body, string visibility = "public", bool anonymous = false, PeerMessageConfig? config = null) =>
        PeerMessageRules.ValidateSend(config ?? Config, Me, Other, body, visibility, anonymous)?.Code;

    [Fact]
    public void ValidateSend_rejects_what_the_event_does_not_allow()
    {
        Code("Gracias por todo <3").ShouldBeNull();
        Code("   ").ShouldBe("PEER_MESSAGE_BODY_INVALID");
        Code(new string('a', 281)).ShouldBe("PEER_MESSAGE_BODY_INVALID");
        Code("<script>x</script>").ShouldBe("PEER_MESSAGE_BODY_INVALID");
        Code("hola", "todos").ShouldBe("PEER_MESSAGE_VISIBILITY_INVALID");
        Code("hola", anonymous: true).ShouldBe("PEER_MESSAGE_ANONYMOUS_DISABLED");
        Code("hola", config: Config with { VisibilityMode = PeerMessageModes.PrivateOnly }).ShouldBe("PEER_MESSAGE_PUBLIC_DISABLED");
        PeerMessageRules.ValidateSend(Config, Me, Me, "hola", "public", false)!.Code.ShouldBe("PEER_MESSAGE_SELF_NOT_ALLOWED");
    }

    [Fact]
    public void Sending_closes_four_hours_after_the_event_ends_but_not_before()
    {
        var ends = new DateTimeOffset(2026, 12, 20, 22, 0, 0, TimeSpan.Zero);
        PeerMessageRules.IsClosed(ends, ends.AddHours(3)).ShouldBeFalse();
        PeerMessageRules.IsClosed(ends, ends.AddHours(4).AddMinutes(1)).ShouldBeTrue();
    }

    [Fact]
    public void Only_public_messages_outside_an_open_wall_wait_for_moderation()
    {
        PeerMessageRules.InitialStatus(Config, "public").ShouldBe("pending");
        PeerMessageRules.InitialStatus(Config, "private").ShouldBe("approved");
        PeerMessageRules.InitialStatus(Config with { VisibilityMode = PeerMessageModes.PublicWall }, "public").ShouldBe("approved");
    }
}
