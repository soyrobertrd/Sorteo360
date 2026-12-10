using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Shouldly;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.EventEndpoints;

namespace Sorteo360.Events.Tests.Integration.EventEndpoints;

/// <summary>
/// El formulario público de sesiones, sin sesión iniciada: la lista es cerrada salvo que el evento
/// tenga <c>walk_ins</c>.
/// </summary>
public sealed class PublicSessionRegistrationTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;

    public PublicSessionRegistrationTests(EventsApiDbFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task PublicRegister_Returns404ForAStranger_WhenTheListIsClosed()
    {
        var (eventId, sessionId) = await CreateOpenSessionAsync([EventModule.Sessions]);

        var res = await RegisterAnonymouslyAsync(eventId, sessionId);

        res.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await res.Content.ReadAsStringAsync()).ShouldContain("SESSION_PERSON_NOT_FOUND");
    }

    [Fact]
    public async Task PublicRegister_Returns200ForAStranger_WhenTheEventTakesWalkIns()
    {
        var (eventId, sessionId) = await CreateOpenSessionAsync([EventModule.Sessions, EventModule.WalkIns]);

        var res = await RegisterAnonymouslyAsync(eventId, sessionId);

        res.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    private Task<HttpResponseMessage> RegisterAnonymouslyAsync(Guid eventId, Guid sessionId)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, $"v1/event-registration/{eventId}")
        {
            Content = JsonContent.Create(new SessionRegistrationRequest("nuevo@ejemplo.com", "Persona Nueva", [sessionId])),
        };
        req.Headers.Add(TestAuthHandler.AnonymousHeader, "true");
        return _client.SendAsync(req);
    }

    private async Task<(Guid EventId, Guid SessionId)> CreateOpenSessionAsync(IReadOnlyList<string> modules)
    {
        var created = await _client.PostAsJsonAsync("v1/events", new CreateEventRequest
        {
            Type = EventType.Conference,
            Name = $"Congreso {Guid.NewGuid():N}",
            StartDate = new DateOnly(2027, 3, 10),
            EndDate = new DateOnly(2027, 3, 10),
            Modules = modules,
        });
        created.StatusCode.ShouldBe(HttpStatusCode.Created);
        var eventId = JsonDocument.Parse(await created.Content.ReadAsStringAsync()).RootElement.GetGuid();

        var starts = new DateTimeOffset(2027, 3, 10, 14, 0, 0, TimeSpan.Zero);
        var session = await _client.PostAsJsonAsync(
            $"v1/events/{eventId}/sessions",
            new SessionRequest("Conferencia", starts, starts.AddHours(1), null, null, true, false, PublicRegistration: true));
        session.StatusCode.ShouldBe(HttpStatusCode.Created);
        using var json = JsonDocument.Parse(await session.Content.ReadAsStringAsync());
        return (eventId, json.RootElement.GetProperty("id").GetGuid());
    }
}
