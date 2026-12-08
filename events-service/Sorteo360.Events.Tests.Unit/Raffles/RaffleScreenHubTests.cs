using Shouldly;
using Sorteo360.Events.Web.RaffleEndpoints;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class RaffleScreenHubTests
{
    [Fact]
    public void ASubscriber_GetsTheLastStateAndWhatIsPublishedAfter_OnlyForItsRaffle()
    {
        var hub = new RaffleScreenHub();
        var raffle = Guid.NewGuid();
        hub.Publish(raffle, "state", """{"lote":1}""");

        var (id, reader, last) = hub.Subscribe(raffle);
        hub.Publish(raffle, "command", """{"accion":"sortear"}""");
        hub.Publish(Guid.NewGuid(), "command", """{"accion":"otra"}""");

        last.ShouldBe("event: state\ndata: {\"lote\":1}\n\n");
        reader.TryRead(out var message).ShouldBeTrue();
        message.ShouldBe("event: command\ndata: {\"accion\":\"sortear\"}\n\n");
        reader.TryRead(out _).ShouldBeFalse();

        hub.Unsubscribe(raffle, id);
        hub.Publish(raffle, "command", """{"accion":"sortear"}""");
        reader.TryRead(out _).ShouldBeFalse();
    }
}
