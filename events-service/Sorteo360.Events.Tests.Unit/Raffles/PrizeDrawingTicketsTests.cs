using Sorteo360.Events.Core.Raffles;
using Shouldly;
using static Sorteo360.Events.Tests.Unit.Raffles.DrawFixtures;

namespace Sorteo360.Events.Tests.Unit.Raffles;

/// <summary>El sorteo ponderado: cada boleto tiene la misma probabilidad.</summary>
public sealed class PrizeDrawingTicketsTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Raffle InProgress =
        Raffle.CreateDraft(Guid.NewGuid(), UserId, Now.AddDays(-1)) with { State = RaffleState.InProgress };
    private static readonly Prize ThePrize =
        new(Guid.NewGuid(), Guid.NewGuid(), "Televisor", null, null, Now, Now, UserId, UserId);

    private static PrizeDraw Draw(Raffle raffle, IReadOnlyList<RaffleAttendee> attendees, Func<int, int> pick) =>
        PrizeDrawing.Draw(raffle, ThePrize, attendees, [], pick, UserId, Now, RedemptionCode.Generate()).Value;

    [Fact]
    public void Draw_GivesEachPersonAsManyOutcomesAsTickets()
    {
        var one = Attendee("Ana");
        var five = Attendee("Juan") with { Tickets = 5 };

        var winners = Enumerable.Range(0, 6).Select(i => Draw(InProgress, [one, five], total =>
        {
            total.ShouldBe(6);
            return i;
        })).ToList();

        winners.Count(w => w.WinnerAttendeeId == one.Id).ShouldBe(1);
        winners.Count(w => w.WinnerAttendeeId == five.Id).ShouldBe(5);
        winners.ShouldAllBe(w => w.PoolTickets == 6 && w.EligiblePoolSize == 2);
        winners.First(w => w.WinnerAttendeeId == five.Id).WinnerTickets.ShouldBe(5);
    }

    [Fact]
    public void Draw_NeverRepeatsAPersonAmongAlternates()
    {
        var attendees = new[] { Attendee("Ana") with { Tickets = 100 }, Attendee("Juan"), Attendee("Luz") };

        var draw = Draw(InProgress with { AlternatesPerPrize = 3 }, attendees, _ => 0);

        draw.AlternateAttendeeIds.Count.ShouldBe(2);
        draw.AlternateAttendeeIds.Append(draw.WinnerAttendeeId).Distinct().Count().ShouldBe(3);
    }

    [Fact]
    public void Freeze_CarriesTheTicketsOfTheDoorList()
    {
        var door = new Attendee("ana@agencia.com", "Ana", "Pérez", null, AttendeeOrigin.Invited, Now) { Tickets = 7 };

        var frozen = Qualification.Classify([door], []).Attendees.Select(RaffleAttendee.From).Single();

        frozen.Tickets.ShouldBe(7);
    }
}
