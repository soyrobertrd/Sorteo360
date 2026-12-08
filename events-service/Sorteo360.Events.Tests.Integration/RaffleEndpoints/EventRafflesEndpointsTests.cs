using System.Net;
using System.Net.Http.Json;
using Shouldly;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.EventEndpoints;
using Sorteo360.Events.Web.RaffleEndpoints;

namespace Sorteo360.Events.Tests.Integration.RaffleEndpoints;

/// <summary>
/// Un evento con varios sorteos: comparten el padrón y el check-in del evento, nacen vinculados
/// (un premio por persona en todo el evento) y el evento no se borra mientras tenga sorteos.
/// </summary>
public sealed class EventRafflesEndpointsTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;
    private readonly RaffleTestApi _api;

    public EventRafflesEndpointsTests(EventsApiDbFactory factory)
    {
        _client = factory.CreateClient();
        _api = new RaffleTestApi(factory, _client);
    }

    [Fact]
    public async Task TheRafflesOfAnEvent_ShareItsRosterAndCheckIn()
    {
        var parent = await _api.CreateEventAsync();
        var first = await CreateChildRaffleAsync(parent);
        var second = await CreateChildRaffleAsync(parent);

        var import = await _client.PostAsJsonAsync(
            $"{RaffleTestApi.RaffleUrl(first)}/participants/import",
            new ImportRaffleParticipantsHttpRequest(
                [
                    new(FullName: "Ana", Email: "ana@cliente.example", EmployeeCode: "A1"),
                    new(FullName: "Luis", Email: "luis@cliente.example", EmployeeCode: "L1"),
                ],
                ReplaceExisting: true,
                Source: "excel"));
        import.StatusCode.ShouldBe(HttpStatusCode.OK, await import.Content.ReadAsStringAsync());

        var checkIn = await _client.PostAsJsonAsync(
            $"{RaffleTestApi.RaffleUrl(second)}/participants/check-in",
            new CheckInRaffleParticipantHttpRequest(EmployeeCode: "A1"));
        checkIn.StatusCode.ShouldBe(HttpStatusCode.OK, await checkIn.Content.ReadAsStringAsync());

        var fromFirst = await ParticipantsAsync(first);
        var fromSecond = await ParticipantsAsync(second);
        fromFirst.Select(p => p.IdentityKey).ShouldBe(fromSecond.Select(p => p.IdentityKey));
        fromFirst.Count.ShouldBe(2);
        fromFirst.Single(p => p.EmployeeCode == "A1").CheckedIn.ShouldBeTrue();
    }

    [Fact]
    public async Task ARaffleOfAnEvent_IsBornLinkedToItsSiblings()
    {
        var parent = await _api.CreateEventAsync();
        var child = await CreateChildRaffleAsync(parent);

        var raffle = await _api.GetRaffleAsync(child);

        raffle.LinkedEventId.ShouldBe(parent);
    }

    [Fact]
    public async Task AnEventWithRaffles_CannotBeDeleted()
    {
        var parent = await _api.CreateEventAsync();
        await CreateChildRaffleAsync(parent);

        var response = await _client.DeleteAsync($"v1/events/{parent}");

        await RaffleTestApi.ShouldBeProblemAsync(response, HttpStatusCode.Conflict, "EVENT_HAS_RAFFLES");
    }

    [Fact]
    public async Task ARaffle_CannotHaveRafflesOfItsOwn()
    {
        var parent = await _api.CreateEventAsync();
        var child = await CreateChildEventAsync(parent);

        var response = await _client.PostAsJsonAsync("v1/events", EventRequest(child));

        await RaffleTestApi.ShouldBeProblemAsync(response, HttpStatusCode.BadRequest, "EVENT_PARENT_INVALID");
    }

    private async Task<Guid> CreateChildRaffleAsync(Guid parent)
    {
        var child = await CreateChildEventAsync(parent);
        var create = await _client.PostAsync(RaffleTestApi.RaffleUrl(child), content: null);
        create.StatusCode.ShouldBe(HttpStatusCode.Created, await create.Content.ReadAsStringAsync());
        return child;
    }

    private async Task<Guid> CreateChildEventAsync(Guid parent)
    {
        var response = await _client.PostAsJsonAsync("v1/events", EventRequest(parent));
        response.StatusCode.ShouldBe(HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    private static CreateEventRequest EventRequest(Guid parent) => new()
    {
        Type = EventType.Roadshow,
        Name = "Sorteo de la conferencia",
        StartDate = new DateOnly(2027, 2, 1),
        EndDate = new DateOnly(2027, 2, 1),
        City = "Santo Domingo",
        Country = "Dominican Republic",
        ParentEventId = parent,
    };

    private async Task<List<RaffleParticipantDto>> ParticipantsAsync(Guid eventId) =>
        (await _client.GetFromJsonAsync<List<RaffleParticipantDto>>($"{RaffleTestApi.RaffleUrl(eventId)}/participants"))!;
}
