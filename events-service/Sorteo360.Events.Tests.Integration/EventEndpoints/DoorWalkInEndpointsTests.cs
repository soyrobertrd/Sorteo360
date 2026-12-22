using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Shouldly;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.EventEndpoints;

namespace Sorteo360.Events.Tests.Integration.EventEndpoints;

/// <summary>
/// Pruebas de integración del registro en la puerta (<c>walk-in</c>): lista cerrada por omisión
/// (<c>409 DOOR_WALK_INS_CLOSED</c>) y alta + entrada atómica cuando el módulo <c>walk_ins</c> está activo.
/// </summary>
public sealed class DoorWalkInEndpointsTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;

    public DoorWalkInEndpointsTests(EventsApiDbFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task WalkIn_Returns409DoorWalkInsClosed_WhenEventDoesNotEnableWalkIns()
    {
        var eventId = await CreateEventAsync(modules: [EventModule.Access]);
        await AssignDoorStaffAsync(eventId);

        using var req = new HttpRequestMessage(HttpMethod.Post, $"v1/events/{eventId}/door/walk-in")
        {
            Content = JsonContent.Create(new DoorWalkInRequest("Ana Gómez", "001-0000001-1", "ana@ejemplo.com", null))
        };
        req.Headers.Add(TestAuthHandler.RolesHeader, TestAuthHandler.DoorStaffRoles);

        var res = await _client.SendAsync(req);
        res.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        var body = await res.Content.ReadAsStringAsync();
        body.ShouldContain("DOOR_WALK_INS_CLOSED");
    }

    [Fact]
    public async Task WalkIn_RegistersPersonAndChecksIn_WhenWalkInsModuleIsEnabled()
    {
        var eventId = await CreateEventAsync(modules: [EventModule.Access, EventModule.WalkIns]);
        await AssignDoorStaffAsync(eventId);

        using var firstReq = new HttpRequestMessage(HttpMethod.Post, $"v1/events/{eventId}/door/walk-in")
        {
            Content = JsonContent.Create(new DoorWalkInRequest("Carlos Ruiz", "001-1234567-8", "carlos@ejemplo.com", null))
        };
        firstReq.Headers.Add(TestAuthHandler.RolesHeader, TestAuthHandler.DoorStaffRoles);

        var firstRes = await _client.SendAsync(firstReq);
        firstRes.StatusCode.ShouldBe(HttpStatusCode.OK, await firstRes.Content.ReadAsStringAsync());
        var first = await firstRes.Content.ReadFromJsonAsync<DoorCheckInResponse>();
        first.ShouldNotBeNull();
        first.Status.ShouldBe("entered");
        first.Person.ShouldNotBeNull();
        first.Person.Name.ShouldBe("Carlos Ruiz");
        first.Person.CheckedIn.ShouldBeTrue();

        // Segundo intento con el mismo ID: no duplica, responde already
        using var secondReq = new HttpRequestMessage(HttpMethod.Post, $"v1/events/{eventId}/door/walk-in")
        {
            Content = JsonContent.Create(new DoorWalkInRequest("Carlos Ruiz", "001-1234567-8", null, null))
        };
        secondReq.Headers.Add(TestAuthHandler.RolesHeader, TestAuthHandler.DoorStaffRoles);

        var secondRes = await _client.SendAsync(secondReq);
        secondRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var second = await secondRes.Content.ReadFromJsonAsync<DoorCheckInResponse>();
        second.ShouldNotBeNull();
        second.Status.ShouldBe("already");

        // Aparece en la búsqueda de puerta y en el resumen
        using var summaryReq = new HttpRequestMessage(HttpMethod.Get, $"v1/events/{eventId}/door/summary");
        summaryReq.Headers.Add(TestAuthHandler.RolesHeader, TestAuthHandler.DoorStaffRoles);
        var summaryRes = await _client.SendAsync(summaryReq);
        summaryRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var summary = await summaryRes.Content.ReadFromJsonAsync<DoorSummary>();
        summary.ShouldNotBeNull();
        summary.CheckedIn.ShouldBe(1);
        summary.Registered.ShouldBe(1);

        var peopleRes = await _client.GetAsync($"v1/events/{eventId}/door/people?q=Carlos");
        peopleRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        using var peopleJson = JsonDocument.Parse(await peopleRes.Content.ReadAsStringAsync());
        peopleJson.RootElement.GetProperty("total").GetInt32().ShouldBe(1);
    }

    private async Task<Guid> CreateEventAsync(IReadOnlyList<string> modules)
    {
        var res = await _client.PostAsJsonAsync("v1/events", new CreateEventRequest
        {
            Type = EventType.Conference,
            Name = $"Evento Puerta {Guid.NewGuid():N}",
            StartDate = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(1), // futuro: la asignación de puerta vence al terminar el evento
            EndDate = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(2),
            Modules = modules,
        });
        res.StatusCode.ShouldBe(HttpStatusCode.Created);
        using var json = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        return json.RootElement.GetGuid();
    }

    private async Task AssignDoorStaffAsync(Guid eventId)
    {
        var res = await _client.PostAsJsonAsync(
            $"v1/events/{eventId}/door-assignments",
            new DoorAssignmentRequest(TestAuthHandler.DefaultUserId, null, DoorAssignmentRole.Write, null));
        res.StatusCode.ShouldBe(HttpStatusCode.Created, await res.Content.ReadAsStringAsync());
    }
}
