using System.Net;
using System.Net.Http.Json;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.RaffleEndpoints;
using Shouldly;

namespace Sorteo360.Events.Tests.Integration.RaffleEndpoints;

/// <summary>
/// <c>POST …/raffle/reset</c>: como la reapertura, pero aunque ya se haya sorteado. Borra sorteos,
/// entregas, exclusiones manuales y el congelado; conserva las inclusiones manuales.
/// </summary>
public sealed class RaffleResetEndpointsTests : IClassFixture<RaffleAttendanceApiDbFactory>
{
    private readonly RaffleAttendanceApiDbFactory _factory;
    private readonly RaffleTestApi _api;

    public RaffleResetEndpointsTests(RaffleAttendanceApiDbFactory factory)
    {
        _factory = factory;
        _api = new RaffleTestApi(factory, factory.CreateClient());
    }

    [Fact]
    public async Task Reset_Returns200InDraftWithDrawsHandoversExclusionsAndFreezeGone_WhenPrizesWereDrawn()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        var door = FakeAttendanceSource.Invitees(4);
        _factory.Attendance.SetDoor(eventId, door);
        (await _api.SetOverrideAsync(eventId, door[0].IdentityKey, AttendeeOverrideDecision.Excluded, "Personal"))
            .StatusCode.ShouldBe(HttpStatusCode.NoContent);
        (await _api.SetOverrideAsync(eventId, door[1].IdentityKey, AttendeeOverrideDecision.Included, "Invitado"))
            .StatusCode.ShouldBe(HttpStatusCode.NoContent);
        var prizes = (await _api.CreatePrizesAsync(eventId, await _api.CreateRoundAsync(eventId), quantity: 2))
            .Select(p => p.Id).ToList();
        (await _api.StartAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await _api.DrawAsync(eventId, prizes[0])).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await _api.HandOverAsync(eventId, prizes[0])).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await _api.DrawAsync(eventId, prizes[1])).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await _api.VoidAsync(eventId, prizes[1], PrizeDrawVoidCode.Absent)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await _api.ReverseHandoverAsync(eventId, prizes[0])).StatusCode.ShouldBe(HttpStatusCode.OK);

        var response = await _api.ResetAsync(eventId);

        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        var raffle = (await response.Content.ReadFromJsonAsync<RaffleResponse>())!;
        raffle.State.ShouldBe(RaffleState.Draft);
        raffle.StartedAt.ShouldBeNull();
        (await _api.GetStoredDrawsAsync(eventId)).ShouldBeEmpty();
        (await _api.GetStoredHandoversAsync(eventId)).ShouldBeEmpty();
        (await _api.GetStoredAttendeesAsync(eventId)).ShouldBeEmpty();
        var kept = (await _api.GetStoredOverridesAsync(eventId)).ShouldHaveSingleItem();
        kept.Email.ShouldBe(door[1].IdentityKey);
    }

    [Fact]
    public async Task Reset_KeepsManualExclusions_WhenKeepExclusionsIsTrue()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        var door = FakeAttendanceSource.Invitees(3);
        _factory.Attendance.SetDoor(eventId, door);
        (await _api.SetOverrideAsync(eventId, door[0].IdentityKey, AttendeeOverrideDecision.Excluded, "Personal"))
            .StatusCode.ShouldBe(HttpStatusCode.NoContent);
        var prizes = (await _api.CreatePrizesAsync(eventId, await _api.CreateRoundAsync(eventId), quantity: 1))
            .Select(p => p.Id).ToList();
        (await _api.StartAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await _api.DrawAsync(eventId, prizes[0])).StatusCode.ShouldBe(HttpStatusCode.OK);

        var response = await _api.ResetAsync(eventId, keepExclusions: true);

        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        (await _api.GetStoredDrawsAsync(eventId)).ShouldBeEmpty();
        var kept = (await _api.GetStoredOverridesAsync(eventId)).ShouldHaveSingleItem();
        kept.Email.ShouldBe(door[0].IdentityKey);
        kept.Decision.ShouldBe(AttendeeOverrideDecision.Excluded);
    }

    [Fact]
    public async Task Start_DrawsAgainFromTheFullDoor_WhenTheRaffleWasReset()
    {
        var (eventId, prizes) = await _api.StartedRaffleAsync(_factory.Attendance, people: 2, prizes: 1);
        (await _api.DrawAsync(eventId, prizes[0])).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await _api.ResetAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);

        (await _api.StartAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);
        var draw = await _api.DrawAsync(eventId, prizes[0]);

        draw.StatusCode.ShouldBe(HttpStatusCode.OK, await draw.Content.ReadAsStringAsync());
        (await _api.GetStoredDrawsAsync(eventId)).ShouldHaveSingleItem();
    }

    [Fact]
    public async Task Reset_Returns409RaffleNotInProgress_WhenTheRaffleIsADraft()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();

        await RaffleTestApi.ShouldBeProblemAsync(await _api.ResetAsync(eventId), HttpStatusCode.Conflict, "RAFFLE_NOT_IN_PROGRESS");
    }

    [Fact]
    public async Task Reset_Returns409RaffleCompletedAndChangesNothing_WhenTheRaffleIsCompleted()
    {
        var (eventId, prizes) = await _api.StartedRaffleAsync(_factory.Attendance, people: 2, prizes: 1);
        (await _api.DrawAsync(eventId, prizes[0])).StatusCode.ShouldBe(HttpStatusCode.OK);
        await _api.SetRaffleStateAsync(eventId, RaffleState.Completed);

        await RaffleTestApi.ShouldBeProblemAsync(await _api.ResetAsync(eventId), HttpStatusCode.Conflict, "RAFFLE_COMPLETED");

        (await _api.GetStoredDrawsAsync(eventId)).ShouldHaveSingleItem();
    }

    [Fact]
    public async Task Reset_Returns409EventNotEditable_WhenTheEventIsClosed()
    {
        var (eventId, _) = await _api.StartedRaffleAsync(_factory.Attendance, people: 2, prizes: 1);
        await _api.SetEventStatusAsync(eventId, EventStatus.Closed);

        await RaffleTestApi.ShouldBeProblemAsync(await _api.ResetAsync(eventId), HttpStatusCode.Conflict, "EVENT_NOT_EDITABLE");

        (await _api.GetStoredRaffleAsync(eventId)).State.ShouldBe(RaffleState.InProgress);
    }

    [Fact]
    public async Task Reset_Returns403_WhenTheCallerOnlyHoldsRafflesWrite()
    {
        var (eventId, _) = await _api.StartedRaffleAsync(_factory.Attendance, people: 2, prizes: 1);

        var response = await _api.SendAsync(
            HttpMethod.Post, RaffleTestApi.ResetUrl(eventId), content: null, AuthorizationPolicies.RafflesWrite);

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        (await _api.GetStoredRaffleAsync(eventId)).State.ShouldBe(RaffleState.InProgress);
    }

    [Fact]
    public async Task Reset_Returns409AndChangesNothing_WhenAPrizeWasHandedOver()
    {
        var (eventId, prizes) = await _api.StartedRaffleAsync(_factory.Attendance, people: 2, prizes: 1);
        (await _api.DrawAsync(eventId, prizes[0])).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await _api.HandOverAsync(eventId, prizes[0])).StatusCode.ShouldBe(HttpStatusCode.OK);

        await RaffleTestApi.ShouldBeProblemAsync(await _api.ResetAsync(eventId), HttpStatusCode.Conflict, "PRIZE_ALREADY_REDEEMED");

        (await _api.GetStoredHandoversAsync(eventId)).ShouldHaveSingleItem();
    }

    [Fact]
    public async Task Reset_Returns403_WhenTheCallerOnlyHoldsRafflesDraw()
    {
        var (eventId, _) = await _api.StartedRaffleAsync(_factory.Attendance, people: 2, prizes: 1);

        var response = await _api.SendAsync(
            HttpMethod.Post, RaffleTestApi.ResetUrl(eventId), content: null, AuthorizationPolicies.RafflesDraw);

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

}
