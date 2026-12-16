using Shouldly;
using Sorteo360.Events.Core.Loyalty;
using Sorteo360.Events.Core.Sessions;
using Sorteo360.Events.Core.Social;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class RoadmapRemainingItemsTests
{
    [Fact]
    public void MultiNetworkGiveaway_FiltersKeywordMentionsAndDeduplicatesAcrossNetworks()
    {
        var entries = new[]
        {
            new SocialCommentEntry("instagram", "@ana_rd", "Ana", "Participo #verano con @amigo1 @amigo2"),
            new SocialCommentEntry("youtube", "ana_rd", "Ana YT", "Participo #verano con @amigo1 @amigo2"),
            new SocialCommentEntry("facebook", "@luis_rd", "Luis", "Participo #verano con @solo_uno"),
        };

        var qualified = MultiNetworkGiveaway.FilterAndDeduplicate(entries, keyword: "#verano", minMentions: 2);
        qualified.Count.ShouldBe(1);
        qualified[0].Handle.ShouldBe("@ana_rd");
    }

    [Fact]
    public void LoyaltyLedger_TracksPurchasesRedemptionsVoidsAndTicketConversion()
    {
        var accountId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        var ledger = new LoyaltyLedger();

        var p1 = ledger.Record(accountId, "cliente@ejemplo.com", LoyaltyMovementKind.Purchase, 350, "Compra #1", "NCF01", now);
        p1.IsSuccess.ShouldBeTrue();

        var r1 = ledger.Record(accountId, "cliente@ejemplo.com", LoyaltyMovementKind.Redeem, 100, "Canje bono", null, now);
        r1.IsSuccess.ShouldBeTrue();

        ledger.BalanceOf(accountId, "cliente@ejemplo.com").ShouldBe(250);
        LoyaltyLedger.TicketsFromBalance(250, 100).ShouldBe(2);

        var voidWithoutReason = ledger.Void(accountId, r1.Value.Id, "", now);
        voidWithoutReason.IsFailure.ShouldBeTrue();

        var voided = ledger.Void(accountId, r1.Value.Id, "Devolución", now);
        voided.IsSuccess.ShouldBeTrue();
        ledger.BalanceOf(accountId, "cliente@ejemplo.com").ShouldBe(350);
    }

    [Fact]
    public void SessionRoomOverlapAndWaitlist_DetectsRoomClashRequiresTermsAndPromotesOnCancel()
    {
        var eventId = Guid.NewGuid();
        var t0 = DateTimeOffset.UtcNow;
        var s1 = new EventSession(Guid.NewGuid(), eventId, "Charla A", t0, t0.AddHours(2), "Salón Coral", 50, true, false, true, null);
        var s2 = new EventSession(Guid.NewGuid(), eventId, "Charla B", t0.AddHours(1), t0.AddHours(3), "salón coral", 50, true, false, true, null);

        var overlaps = SessionRoomOverlapDetector.Detect([s1, s2]);
        overlaps.Count.ShouldBe(1);

        var waitlist = new SessionWaitlistQueue();
        waitlist.Enqueue(s1.Id, "Ana", "ana@a.com", acceptedTerms: false, t0).IsFailure.ShouldBeTrue();
        waitlist.Enqueue(s1.Id, "Ana", "ana@a.com", acceptedTerms: true, t0).IsSuccess.ShouldBeTrue();

        waitlist.CancelAndPromoteNext(s1.Id, "", t0).IsFailure.ShouldBeTrue();
        var promoted = waitlist.CancelAndPromoteNext(s1.Id, "No podré asistir", t0);
        promoted.IsSuccess.ShouldBeTrue();
        promoted.Value!.Email.ShouldBe("ana@a.com");
    }

    [Fact]
    public void CalendarIcsGenerator_EmitsValidVCalendar()
    {
        var now = DateTimeOffset.UtcNow;
        var ics = CalendarIcsGenerator.Build("evt-1", "Sorteo Anual", "Gran gala", "Santo Domingo", now, now.AddHours(2));
        ics.ShouldContain("BEGIN:VCALENDAR");
        ics.ShouldContain("SUMMARY:Sorteo Anual");
        ics.ShouldContain("END:VCALENDAR");
    }
}
