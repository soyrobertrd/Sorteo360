using Shouldly;
using Sorteo360.Events.Core.Bingo;
using Sorteo360.Events.Core.TicketBook;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class TicketBookAndBingoTests
{
    [Fact]
    public void TicketBook_TransitionsAvailableReservedPaidAndBlocksReleasingPaid()
    {
        var now = DateTimeOffset.UtcNow;
        var grid = new TicketBookGrid(50);

        var reserved = grid.Reserve(7, "Ana Pérez", "809-555-0100", "ana@ejemplo.com", now);
        reserved.IsSuccess.ShouldBeTrue();
        reserved.Value.State.ShouldBe(TicketSlotState.Reserved);

        var doubleReserve = grid.Reserve(7, "Otro", null, null, now);
        doubleReserve.IsFailure.ShouldBeTrue();
        doubleReserve.Error.Code.ShouldBe("TICKET_NOT_AVAILABLE");

        var paid = grid.MarkPaid(7, null, now);
        paid.IsSuccess.ShouldBeTrue();
        paid.Value.State.ShouldBe(TicketSlotState.Paid);

        var releasePaid = grid.Release(7, now);
        releasePaid.IsFailure.ShouldBeTrue();
        releasePaid.Error.Code.ShouldBe("TICKET_ALREADY_PAID");
    }

    [Fact]
    public void Bingo_GeneratesValid5x5CardsAndCalls75UniqueBalls()
    {
        var cards = BingoGame.GenerateCards(10);
        cards.Count.ShouldBe(10);
        cards[0].Grid[2][2].ShouldBeNull(); // Centro FREE

        var caller = new BingoCaller();
        var drawn = new HashSet<int>();
        for (var i = 0; i < 75; i++)
        {
            var ball = caller.DrawNext();
            ball.ShouldNotBeNull();
            drawn.Add(ball.Number).ShouldBeTrue();
        }

        caller.DrawNext().ShouldBeNull();
        BingoGame.HasLine(cards[0], drawn).ShouldBeTrue();
    }
}
