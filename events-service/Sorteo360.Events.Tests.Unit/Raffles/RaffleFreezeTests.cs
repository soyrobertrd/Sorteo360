using Sorteo360.Events.Core.Raffles;
using Shouldly;

namespace Sorteo360.Events.Tests.Unit.Raffles;

/// <summary>
/// Lo que el arranque decide bajo el bloqueo (spec 01 §4, §9): el pipeline una vez más, una fila
/// por cada persona en la puerta, y ningún bombo vacío.
/// </summary>
public sealed class RaffleFreezeTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly DateTimeOffset Now = new(2026, 10, 4, 20, 0, 0, TimeSpan.Zero);
    private static readonly Raffle Draft = Raffle.CreateDraft(Guid.NewGuid(), UserId, Now.AddDays(-1));

    [Fact]
    public void Create_ReturnsTheStartedRaffleAndOneRowPerPersonAtTheDoor_WhenSomebodyQualifies()
    {
        var door = new[] { Invitee("ana@agencia.com"), Invitee("luis@sorteo360.local"), Invitee("pedro@agencia.com") with { Origin = AttendeeOrigin.WalkIn } };
        var exclude = new AttendeeOverride("pedro@agencia.com", AttendeeOverrideDecision.Excluded, "Sin premio", UserId, Now);

        var result = RaffleFreeze.Create(Draft, door, [exclude], UserId, Now);

        var freeze = result.Value;
        freeze.Started.State.ShouldBe(RaffleState.InProgress);
        freeze.Started.StartedAt.ShouldBe(Now);
        freeze.Attendees.Select(a => a.IdentityKey).ShouldBe(door.Select(a => a.IdentityKey), ignoreOrder: true);
        freeze.Attendees.Count(a => a.Qualified).ShouldBe(2);
    }

    [Fact]
    public void Create_AppliesTheOverridesReadUnderTheLock_WhenThereAreSome()
    {
        var door = new[] { Invitee("ana@sorteo360.local") };
        var include = new AttendeeOverride("ana@sorteo360.local", AttendeeOverrideDecision.Included, "Invitada", UserId, Now);

        var result = RaffleFreeze.Create(Draft, door, [include], UserId, Now);

        var row = result.Value.Attendees.ShouldHaveSingleItem();
        row.Qualified.ShouldBeTrue();
        row.ManualNote.ShouldBe("Invitada");
    }

    [Fact]
    public void Create_ReturnsRaffleNoParticipants_WhenNobodyIsAtTheDoor()
    {
        var result = RaffleFreeze.Create(Draft, [], [], UserId, Now);

        result.Error.Code.ShouldBe("RAFFLE_NO_PARTICIPANTS");
    }

    [Fact]
    public void Create_ReturnsRaffleNoParticipants_WhenEveryoneIsExcluded()
    {
        var door = new[] { Invitee("ana@sorteo360.local"), Invitee("luis@turismo.com.do") };
        AttendeeOverride[] exclusions =
        [
            new("ana@sorteo360.local", AttendeeOverrideDecision.Excluded, "Sin premio", UserId, Now),
            new("luis@turismo.com.do", AttendeeOverrideDecision.Excluded, "Sin premio", UserId, Now),
        ];

        var result = RaffleFreeze.Create(Draft, door, exclusions, UserId, Now);

        result.Error.Code.ShouldBe("RAFFLE_NO_PARTICIPANTS");
    }

    [Fact]
    public void Create_ReturnsRaffleNotDraft_WhenAnotherStartGotThereFirst()
    {
        var door = new[] { Invitee("ana@agencia.com") };
        var started = Draft with { State = RaffleState.InProgress };

        var result = RaffleFreeze.Create(started, door, [], UserId, Now);

        result.Error.Code.ShouldBe("RAFFLE_NOT_DRAFT");
    }

    private static Attendee Invitee(string email) => new(
        IdentityKey: email,
        FirstName: "Nombre",
        LastName: "Apellido",
        Company: "Agencia",
        Origin: AttendeeOrigin.Invited,
        CheckedInAt: Now);
}
