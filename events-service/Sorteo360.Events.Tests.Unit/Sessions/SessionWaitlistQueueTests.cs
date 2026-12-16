using Shouldly;
using Sorteo360.Events.Core.Sessions;

namespace Sorteo360.Events.Tests.Unit.Sessions;

public sealed class SessionWaitlistQueueTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 15, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Enqueue_RefusesTheSession_WhenItAlreadyHoldsTheMaximum()
    {
        var queue = new SessionWaitlistQueue();
        var session = Guid.NewGuid();
        for (var i = 0; i < SessionWaitlistQueue.MaxPerSession; i++)
            queue.Enqueue(session, $"Persona {i}", $"p{i}@x.com", true, Now).IsSuccess.ShouldBeTrue();

        var extra = queue.Enqueue(session, "Una más", "una@x.com", true, Now);

        extra.IsFailure.ShouldBeTrue();
        extra.Error.Code.ShouldBe("WAITLIST_FULL");
        // Otra sesión no se ve afectada.
        queue.Enqueue(Guid.NewGuid(), "Una más", "una@x.com", true, Now).IsSuccess.ShouldBeTrue();
    }

    [Fact]
    public void Enqueue_ReturnsTheSameEntry_WhenTheEmailIsAlreadyWaiting()
    {
        var queue = new SessionWaitlistQueue();
        var session = Guid.NewGuid();

        var first = queue.Enqueue(session, "Ana", "Ana@X.com", true, Now);
        var again = queue.Enqueue(session, "Ana", " ana@x.com ", true, Now.AddMinutes(1));

        again.Value.Id.ShouldBe(first.Value.Id);
        queue.ListForSession(session).Count.ShouldBe(1);
    }

    [Fact]
    public void Enqueue_Fails_WhenTheNameOrTheEmailIsTooLong()
    {
        var queue = new SessionWaitlistQueue();

        queue.Enqueue(Guid.NewGuid(), new string('a', SessionWaitlistQueue.MaxNameLength + 1), "a@x.com", true, Now)
            .Error.Code.ShouldBe("WAITLIST_INVALID_INPUT");
        queue.Enqueue(Guid.NewGuid(), "Ana", new string('a', SessionWaitlistQueue.MaxEmailLength) + "@x.com", true, Now)
            .Error.Code.ShouldBe("WAITLIST_INVALID_INPUT");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    public void ValidateReason_Fails_WhenThereIsNoReason(string? reason) =>
        SessionWaitlistQueue.ValidateReason(reason).Error.Code.ShouldBe("CANCEL_REASON_REQUIRED");

    [Fact]
    public void ValidateReason_Fails_WhenTheReasonIsTooLong() =>
        SessionWaitlistQueue.ValidateReason(new string('x', SessionWaitlistQueue.MaxReasonLength + 1))
            .Error.Code.ShouldBe("CANCEL_REASON_REQUIRED");

    [Fact]
    public void ValidateReason_ReturnsTheTrimmedReason() =>
        SessionWaitlistQueue.ValidateReason("  Cambio de agenda ").Value.ShouldBe("Cambio de agenda");

    [Fact]
    public void CancelAndPromoteNext_PromotesTheFirstWaitingPerson_AndNobodyTwice()
    {
        var queue = new SessionWaitlistQueue();
        var session = Guid.NewGuid();
        queue.Enqueue(session, "Ana", "ana@x.com", true, Now);
        queue.Enqueue(session, "Luis", "luis@x.com", true, Now.AddMinutes(1));

        var first = queue.CancelAndPromoteNext(session, "Viaje", Now.AddMinutes(2));
        var second = queue.CancelAndPromoteNext(session, "Viaje", Now.AddMinutes(3));
        var third = queue.CancelAndPromoteNext(session, "Viaje", Now.AddMinutes(4));

        first.Value!.Email.ShouldBe("ana@x.com");
        second.Value!.Email.ShouldBe("luis@x.com");
        third.Value.ShouldBeNull();
    }
}
