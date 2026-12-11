using Shouldly;
using Sorteo360.Events.Core.Raffles;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class EntryMathTests
{
    private static readonly EntryRule Rule = new(1000m, 50, MaxTicketsPerEntry: 5, MaxTicketsPerPerson: 8);

    [Fact]
    public void Requested_RoundsDownPerInvoice_AndIsNullWithoutThatUnit()
    {
        EntryMath.Requested(Rule, 1999.99m, null).ShouldBe(1);
        EntryMath.Requested(Rule, 600m, null).ShouldBe(0);
        EntryMath.Requested(Rule, null, 149).ShouldBe(2);
        EntryMath.Requested(Rule with { PointsPerTicket = null }, null, 100).ShouldBeNull();
    }

    [Theory]
    [InlineData(2, 0, 2, false)]
    [InlineData(9, 0, 5, true)]
    [InlineData(3, 6, 2, true)]
    [InlineData(1, 8, 0, true)]
    [InlineData(1, 20, 0, true)]
    public void Grant_AppliesBothCaps(long requested, int current, int tickets, bool capped) =>
        EntryMath.Grant(Rule, requested, current).ShouldBe((tickets, capped));

    [Fact]
    public void Validate_RejectsBadInput()
    {
        var person = new EntryPerson("Ana", "ana@cliente.com");
        EntryMath.Validate(new EntryInput("F-1", 10m, null, person)).ShouldBeEmpty();
        EntryMath.Validate(new EntryInput("F-1", 10m, 5, person)).Keys.ShouldContain("amount");
        EntryMath.Validate(new EntryInput("F-1", 10.001m, null, person)).Keys.ShouldContain("amount");
        EntryMath.Validate(new EntryInput("F-1", null, -1, person)).Keys.ShouldContain("points");
        EntryMath.Validate(new EntryInput(" ", 10m)).Keys.ShouldContain("reference");
        EntryMath.Validate(new EntryInput("F-1", 10m, null, new EntryPerson("Ana"))).Keys.ShouldContain("participant");
        EntryMath.Validate(new EntryRule(null, null, null, null)).ShouldNotBeEmpty();
    }
}
