using System.Text.Json;
using Shouldly;
using Sorteo360.Events.Core.Bingo;
using Sorteo360.Events.Core.Loyalty;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Core.Sessions;
using Sorteo360.Events.Core.TicketBook;

namespace Sorteo360.Events.Tests.Unit.Sessions;

/// <summary>Lo que se guarda de una dinámica tiene que volver igual tras un reinicio.</summary>
public sealed class ModalityStateSnapshotTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 15, 12, 0, 0, TimeSpan.Zero);

    private static T RoundTrip<T>(T value) => JsonSerializer.Deserialize<T>(JsonSerializer.Serialize(value))!;

    [Fact]
    public void Jackpot_KeepsAmountAndHistory_AfterRestoring()
    {
        var pool = new JackpotPool(1000, "dop");
        pool.Rollover(250, "Ganador ausente", Now);
        pool.Claim("Ana", Now);
        pool.Rollover(100, "", Now);

        var back = JackpotPool.Restore(RoundTrip(pool.Snapshot()));

        back.CurrentAmount.ShouldBe(pool.CurrentAmount);
        back.BaseAmount.ShouldBe(1000);
        back.Currency.ShouldBe("DOP");
        back.History.Count.ShouldBe(3);
        back.History[1].Detail.ShouldBe("Entregado a Ana");
    }

    [Fact]
    public void PinVault_StillRefusesARedeemedPin_AfterRestoring()
    {
        var vault = new PromoPinVault { MaxPinsPerPerson = 2 };
        var pins = vault.MintBatch(3, "ab");
        vault.Redeem(pins[0], "ana@x.com").IsSuccess.ShouldBeTrue();

        var back = PromoPinVault.Restore(RoundTrip(vault.Snapshot()));

        back.Redeem(pins[0], "otra@x.com").Error.Code.ShouldBe("PIN_ALREADY_REDEEMED");
        back.Redeem(pins[1], "ana@x.com").IsSuccess.ShouldBeTrue();
        back.Redeem(pins[2], "ana@x.com").Error.Code.ShouldBe("PIN_PERSON_LIMIT_REACHED");
        back.Stats().TotalMinted.ShouldBe(3);
        back.MaxPinsPerPerson.ShouldBe(2);
    }

    [Fact]
    public void TicketBook_KeepsReservedAndPaidSlots_AfterRestoring()
    {
        var grid = new TicketBookGrid(10);
        grid.Reserve(3, "Luis", "809", null, Now);
        grid.Reserve(5, "Eva", null, "e@x.com", Now);
        grid.MarkPaid(5, null, Now);

        var back = TicketBookGrid.Restore(RoundTrip(grid.Slots.ToList()));

        back.TotalNumbers.ShouldBe(10);
        back.Slots[2].State.ShouldBe(TicketSlotState.Reserved);
        back.Slots[2].BuyerName.ShouldBe("Luis");
        back.Slots[4].State.ShouldBe(TicketSlotState.Paid);
        back.Reserve(5, "Otro", null, null, Now).Error.Code.ShouldBe("TICKET_NOT_AVAILABLE");
    }

    [Fact]
    public void Album_KeepsWhatEachPersonCollected_AfterRestoring()
    {
        var album = new CollectibleAlbumTracker(new[] { "a", "b" });
        album.ClaimPiece("Ana@x.com", "a");

        var back = CollectibleAlbumTracker.Restore(RoundTrip(album.Snapshot()));

        back.GetBoard("ana@x.com").CollectedIds.ShouldBe(["a"]);
        back.ClaimPiece("ana@x.com", "b").Value.Completed.ShouldBeTrue();
    }

    [Fact]
    public void Baskets_KeepAllocationsAndWinners_AfterRestoring()
    {
        var urns = new RaffleBasketUrns(new[] { ("c1", "Canasta 1") });
        urns.Allocate("ana@x.com", "Ana", 5, [new BasketAllocation("c1", 3)]).IsSuccess.ShouldBeTrue();

        var back = RaffleBasketUrns.Restore(RoundTrip(urns.Snapshot()));

        back.GetUrnsStatus().Single().TotalTicketsInUrn.ShouldBe(3);
        back.PersonAllocations("ana@x.com")["c1"].ShouldBe(3);
    }

    [Fact]
    public void Passport_KeepsScans_AfterRestoring()
    {
        var tracker = new BoothPassportTracker(new[] { "s1", "s2" }, 2);
        tracker.RecordScan("Ana@x.com", "s1");

        var back = BoothPassportTracker.Restore(RoundTrip(tracker.Snapshot()));

        back.RecordScan("ana@x.com", "s2").Value.UnlockedRaffle.ShouldBeTrue();
    }

    [Fact]
    public void Survey_KeepsResponsesAndRefusesRepeats_AfterRestoring()
    {
        var tracker = new SurveyToWinTracker { QuestionPrompt = "¿Nos recomiendas?" };
        tracker.Submit("Ana", "ana@x.com", 10, "bien", Now);

        var back = SurveyToWinTracker.Restore(RoundTrip(tracker.Snapshot()));

        back.QuestionPrompt.ShouldBe("¿Nos recomiendas?");
        back.Summary().Promoters.ShouldBe(1);
        back.Submit("Ana", "ANA@x.com", 5, null, Now).Error.Code.ShouldBe("SURVEY_ALREADY_SUBMITTED");
    }

    [Fact]
    public void SellOutBoard_KeepsTheSales_AfterRestoring()
    {
        var board = new SellOutIncentiveBoard(2, 5);
        board.RecordSale("v1", "Vera", "Norte", 6);

        var back = SellOutIncentiveBoard.Restore(RoundTrip(board.Snapshot()));

        back.Leaderboard().Single().UnitsSold.ShouldBe(6);
        back.RecordSale("V1", "Vera", "Norte", 4).UnitsSold.ShouldBe(10);
    }

    [Fact]
    public void Bingo_ResumesTheDrawOrder_AfterRestoring()
    {
        var caller = new BingoCaller();
        var first = caller.DrawNext()!;

        var back = BingoCaller.Restore(RoundTrip(caller.Snapshot()));

        back.Called.Single().Number.ShouldBe(first.Number);
        back.RemainingCount.ShouldBe(74);
        back.DrawNext()!.Number.ShouldNotBe(first.Number);
    }

    [Fact]
    public void SessionWaitlistQueue_KeepsEntriesAndPromotions_AfterRestoring()
    {
        var sessionId = Guid.NewGuid();
        var queue = new SessionWaitlistQueue();
        queue.Enqueue(sessionId, "Ana", "ana@x.com", acceptedTerms: true, Now).IsSuccess.ShouldBeTrue();
        queue.Enqueue(sessionId, "Luis", "luis@x.com", acceptedTerms: true, Now.AddMinutes(1)).IsSuccess.ShouldBeTrue();
        queue.CancelAndPromoteNext(sessionId, "No puedo asistir", Now.AddMinutes(2)).Value!.Email.ShouldBe("ana@x.com");

        var back = SessionWaitlistQueue.Restore(RoundTrip(queue.Snapshot()));

        back.ListForSession(sessionId).Select(e => e.Email).ShouldBe(["luis@x.com"]);
        back.CancelAndPromoteNext(sessionId, "Cambio de planes", Now.AddMinutes(3)).Value!.Email.ShouldBe("luis@x.com");
        back.ListForSession(sessionId).ShouldBeEmpty();
    }

    [Fact]
    public void LoyaltyLedger_KeepsBalancesAndVoids_AfterRestoring()
    {
        var accountId = Guid.NewGuid();
        var ledger = new LoyaltyLedger();
        var m1 = ledger.Record(accountId, "ana@x.com", LoyaltyMovementKind.Purchase, 300, "Compra 1", "FAC-1", Now).Value;
        ledger.Record(accountId, "ana@x.com", LoyaltyMovementKind.Redeem, 100, "Canje", null, Now.AddMinutes(1)).IsSuccess.ShouldBeTrue();
        ledger.Void(accountId, m1.Id, "Devolución", Now.AddMinutes(2)).IsSuccess.ShouldBeTrue();

        var back = LoyaltyLedger.Restore(RoundTrip(ledger.Snapshot()));

        back.BalanceOf(accountId, "ana@x.com").ShouldBe(-100);
        back.MovementsOf(accountId, "ana@x.com").Count.ShouldBe(2);
        back.MovementsOf(accountId, "ana@x.com").Single(m => m.Id == m1.Id).VoidReason.ShouldBe("Devolución");
    }

    [Fact]
    public void LoyaltyLedger_Record_RejectsNullKindWithoutThrowing()
    {
        var ledger = new LoyaltyLedger();
        var res = ledger.Record(Guid.NewGuid(), "ana@x.com", null!, 50, "Test", null, Now);
        res.IsFailure.ShouldBeTrue();
        res.Error.Code.ShouldBe("LOYALTY_INVALID_KIND");
    }
}
