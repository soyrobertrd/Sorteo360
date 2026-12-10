using Sorteo360.Events.Core.Raffles;
using Shouldly;

namespace Sorteo360.Events.Tests.Unit.Raffles;

/// <summary>
/// La fila congelada de un asistente (spec 01 §4.1): lo que el pipeline dijo de él, con la decisión
/// manual copiada entera para que una sola lectura de la tabla responda al acta sin un join.
/// </summary>
public sealed class RaffleAttendeeTests
{
    private static readonly Guid DeciderId = Guid.NewGuid();
    private static readonly DateTimeOffset CheckedInAt = new(2026, 10, 4, 19, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset DecidedAt = new(2026, 10, 4, 19, 30, 0, TimeSpan.Zero);

    [Fact]
    public void From_ReturnsAQualifiedRowWithNoDecision_WhenTheAttendeeQualified()
    {
        var ana = Invitee("ana@agencia.com");

        var row = RaffleAttendee.From(Classify(ana));

        row.IdentityKey.ShouldBe("ana@agencia.com");
        row.FirstName.ShouldBe("Ana");
        row.LastName.ShouldBe("Pérez");
        row.Company.ShouldBe("Agencia");
        row.CheckedInAt.ShouldBe(CheckedInAt);
        row.Qualified.ShouldBeTrue();
        row.ExclusionReason.ShouldBeNull();
        row.ManualDecision.ShouldBeNull();
        row.ManualDecidedById.ShouldBeNull();
        row.ManualDecidedAt.ShouldBeNull();
        row.ManualNote.ShouldBeNull();
        row.OverruledReason.ShouldBeNull();
    }

    [Fact]
    public void From_ReturnsAQualifiedRow_WhenTheAddressIsDominican()
    {
        var row = RaffleAttendee.From(Classify(Invitee("ana@sorteo360.local")));

        row.Qualified.ShouldBeTrue();
        row.ExclusionReason.ShouldBeNull();
        row.ManualDecision.ShouldBeNull();
        row.OverruledReason.ShouldBeNull();
    }

    [Fact]
    public void From_CopiesTheDecisionWithNoOverruledReason_WhenAnExcludeWon()
    {
        var exclude = Override("ana@agencia.com", AttendeeOverrideDecision.Excluded, null);

        var row = RaffleAttendee.From(Classify(Invitee("ana@agencia.com"), exclude));

        row.Qualified.ShouldBeFalse();
        row.ExclusionReason.ShouldBe(ExclusionReason.ManuallyExcluded);
        row.ManualDecision.ShouldBe(AttendeeOverrideDecision.Excluded);
        row.ManualDecidedById.ShouldBe(DeciderId);
        row.ManualDecidedAt.ShouldBe(DecidedAt);
        row.ManualNote.ShouldBeNull();
        row.OverruledReason.ShouldBeNull();
    }

    private static QualifiedAttendee Classify(Attendee attendee, params AttendeeOverride[] overrides) =>
        Qualification.Classify([attendee], overrides).Attendees[0];

    private static AttendeeOverride Override(string email, string decision, string? note) =>
        new(email, decision, note, DeciderId, DecidedAt);

    private static Attendee Invitee(string email) => new(
        IdentityKey: email,
        FirstName: "Ana",
        LastName: "Pérez",
        Company: "Agencia",
        Origin: AttendeeOrigin.Invited,
        CheckedInAt: CheckedInAt);
}
