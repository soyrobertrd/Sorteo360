using Sorteo360.Events.Core.Raffles;
using Shouldly;

namespace Sorteo360.Events.Tests.Unit.Raffles;

/// <summary>El pipeline que convierte la lista de la puerta en el bombo (spec 01 §2, §6).</summary>
public sealed class QualificationTests
{
    [Theory]
    [InlineData("ana@agencia.com")]
    [InlineData("ana@agencia.com.do")]
    [InlineData("id:0001")]
    public void Classify_ReturnsQualified_WhenNobodyExcludedThem(string key)
    {
        var result = Qualification.Classify([Invitee(key)], []);

        var classified = result.Attendees.ShouldHaveSingleItem();
        classified.Qualified.ShouldBeTrue();
        classified.ExclusionReason.ShouldBeNull();
        classified.Override.ShouldBeNull();
    }

    [Fact]
    public void Classify_AppliesOnlyTheDecisionThatNamesThem_AndTheCountsAddUp()
    {
        Attendee[] door = [Invitee("ana@agencia.com"), Invitee("luis@agencia.com"), Invitee("marta@agencia.com")];
        var excluded = Override("luis@agencia.com", AttendeeOverrideDecision.Excluded);
        var included = Override("marta@agencia.com", AttendeeOverrideDecision.Included);

        var result = Qualification.Classify(door, [excluded, included, Override("otra@agencia.com", AttendeeOverrideDecision.Excluded)]);

        result.Attendees.Select(a => a.Attendee).ShouldBe(door);
        result.Attendees.Select(a => a.ExclusionReason).ShouldBe([null, ExclusionReason.ManuallyExcluded, null]);
        result.Attendees[2].Override.ShouldBe(included);
        result.CheckedIn.ShouldBe(3);
        result.Qualified.ShouldBe(2);
        result.NotQualified.ShouldBe(1);
    }

    private static AttendeeOverride Override(string key, string decision) => new(
        key, decision, Note: null, DecidedById: Guid.NewGuid(), DecidedAt: new DateTimeOffset(2026, 10, 1, 18, 0, 0, TimeSpan.Zero));

    private static Attendee Invitee(string key) => new(
        IdentityKey: key,
        FirstName: "Nombre",
        LastName: "Apellido",
        Company: "Agencia",
        Origin: AttendeeOrigin.Invited,
        CheckedInAt: new DateTimeOffset(2026, 10, 1, 19, 0, 0, TimeSpan.Zero));
}
