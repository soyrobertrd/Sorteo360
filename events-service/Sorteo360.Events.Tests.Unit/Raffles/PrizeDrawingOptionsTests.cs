using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Errors;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Platform.Errors;
using Shouldly;
using static Sorteo360.Events.Tests.Unit.Raffles.DrawFixtures;

namespace Sorteo360.Events.Tests.Unit.Raffles;

/// <summary>Las tres opciones de sorteo: rondas por segmento, suplentes y premios grupales.</summary>
public sealed class PrizeDrawingOptionsTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly Raffle InProgress =
        Raffle.CreateDraft(Guid.NewGuid(), UserId, Now.AddDays(-1)) with { State = RaffleState.InProgress };
    private static readonly Prize ThePrize =
        new(Guid.NewGuid(), Guid.NewGuid(), "Cena para el equipo", null, null, Now, Now, UserId, UserId);

    private static RaffleAttendee In(string first, string? department) => Attendee(first) with { Department = department };

    // ----- Rondas por segmento -----

    [Fact]
    public void Draw_OnlyPicksFromTheSegment_WhenSegmentedRoundsIsOn()
    {
        var norte = In("María", "Región  Norte");
        var sur = In("Juan", "Región Sur");
        var segment = new PoolSegment(RaffleGroupField.Department, "region norte");

        var result = Draw(InProgress with { SegmentedRounds = true }, [norte, sur], [], segment: segment);

        result.Value.WinnerAttendeeId.ShouldBe(norte.Id);
        result.Value.EligiblePoolSize.ShouldBe(1);
    }

    [Fact]
    public void Draw_IgnoresTheSegment_WhenSegmentedRoundsIsOff()
    {
        var segment = new PoolSegment(RaffleGroupField.Department, "Región Norte");

        var result = Draw(InProgress, [In("María", "Región Norte"), In("Juan", "Región Sur")], [], segment: segment);

        result.Value.EligiblePoolSize.ShouldBe(2);
    }

    [Fact]
    public void Draw_ReturnsPoolExhaustedCountingTheSegment_WhenNobodyIsInIt()
    {
        var segment = new PoolSegment(RaffleGroupField.Department, "Región Este");

        var result = Draw(InProgress with { SegmentedRounds = true }, [In("María", "Región Norte"), In("Juan", null)], [], segment: segment);

        result.Error.ShouldBeOfType<PoolExhaustedError>().ProblemExtensions["excludedBySegment"].ShouldBe(2);
    }

    // ----- Suplentes -----

    [Fact]
    public void Draw_PicksNoAlternates_WhenTheOptionIsOff()
    {
        var result = Draw(InProgress, [Attendee("María"), Attendee("Juan")], []);

        result.Value.AlternateAttendeeIds.ShouldBeEmpty();
    }

    [Fact]
    public void Draw_PicksDistinctAlternatesOtherThanTheWinner_WhenTheOptionIsOn()
    {
        var people = new[] { Attendee("María"), Attendee("Juan"), Attendee("Ana"), Attendee("Luis") };

        var draw = Draw(InProgress with { AlternatesPerPrize = 2 }, people, []).Value;

        draw.AlternateAttendeeIds.Count.ShouldBe(2);
        draw.AlternateAttendeeIds.ShouldNotContain(draw.WinnerAttendeeId);
        draw.AlternateAttendeeIds.Distinct().Count().ShouldBe(2);
        draw.AlternateNames.Count.ShouldBe(2);
    }

    [Fact]
    public void Draw_PassesThePrizeToTheFirstStillEligibleAlternate_AfterTheWinnerIsVoided()
    {
        var maria = Attendee("María");
        var juan = Attendee("Juan");
        var ana = Attendee("Ana");
        var raffle = InProgress with { AlternatesPerPrize = 2 };
        var voided = VoidedDraw(ThePrize.Id, maria, PrizeDrawVoidCode.Absent) with { AlternateAttendeeIds = [juan.Id, ana.Id] };
        // Juan ya ganó otro premio: deja de ser elegible y el premio pasa a Ana.
        var juanWon = LiveDraw(Guid.NewGuid(), juan);

        var draw = Draw(raffle, [maria, juan, ana, Attendee("Luis")], [voided, juanWon]).Value;

        draw.WinnerAttendeeId.ShouldBe(ana.Id);
        draw.FromAlternate.ShouldBeTrue();
        draw.AlternateAttendeeIds.ShouldBeEmpty();
    }

    [Fact]
    public void Draw_SpinsAgain_WhenNoAlternateIsStillEligible()
    {
        var maria = Attendee("María");
        var juan = Attendee("Juan");
        var voided = VoidedDraw(ThePrize.Id, maria, PrizeDrawVoidCode.Absent) with { AlternateAttendeeIds = [juan.Id] };

        var draw = Draw(InProgress with { AlternatesPerPrize = 1 }, [maria, juan], [voided, LiveDraw(Guid.NewGuid(), juan)]);

        draw.Error.Code.ShouldBe("RAFFLE_POOL_EXHAUSTED");
    }

    // ----- Premios grupales -----

    [Fact]
    public void Draw_PicksAGroupThenAMember_ForAGroupPrize()
    {
        var people = new[] { In("María", "Ventas"), In("Juan", "Ventas"), In("Ana", "TI"), In("Luis", null) };
        var raffle = InProgress with { GroupPrizes = true, AlternatesPerPrize = 3 };

        var draw = Draw(raffle, people, [], ThePrize with { GroupField = RaffleGroupField.Department }).Value;

        // Grupos por clave: "TI" < "VENTAS", y el índice 0 elige TI; dentro de TI solo está Ana.
        draw.WinnerGroupField.ShouldBe(RaffleGroupField.Department);
        draw.WinnerGroup.ShouldBe("TI");
        draw.WinnerName.ShouldStartWith("Ana");
        draw.AlternateAttendeeIds.ShouldBeEmpty();
    }

    [Fact]
    public void Draw_SkipsGroupsThatAlreadyWonAGroupPrizeByTheSameField()
    {
        var ana = In("Ana", "TI");
        var maria = In("María", "Ventas");
        var tiWon = LiveDraw(Guid.NewGuid(), ana) with { WinnerGroupField = RaffleGroupField.Department, WinnerGroup = "ti" };
        var raffle = InProgress with { GroupPrizes = true };

        var draw = Draw(raffle, [ana, maria, In("Juan", "TI")], [tiWon], ThePrize with { GroupField = RaffleGroupField.Department }).Value;

        draw.WinnerGroup.ShouldBe("Ventas");
    }

    [Fact]
    public void Draw_TreatsAGroupPrizeAsIndividual_WhenGroupPrizesIsOff()
    {
        var draw = Draw(InProgress, [In("Ana", "TI")], [], ThePrize with { GroupField = RaffleGroupField.Department }).Value;

        draw.WinnerGroup.ShouldBeNull();
        draw.WinnerGroupField.ShouldBeNull();
    }

    private static Result<PrizeDraw, BaseError> Draw(
        Raffle raffle,
        IReadOnlyList<RaffleAttendee> attendees,
        IReadOnlyList<PrizeDraw> draws,
        Prize? prize = null,
        PoolSegment? segment = null) =>
        PrizeDrawing.Draw(raffle, prize ?? ThePrize, attendees, draws, _ => 0, UserId, Now, RedemptionCode.Generate(), segment);
}
