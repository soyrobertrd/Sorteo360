using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Hosting;
using Shouldly;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.EventEndpoints;

namespace Sorteo360.Events.Tests.Integration.EventEndpoints;

/// <summary>
/// Pruebas de integración de conectores (<c>lookup</c> y <c>roster_url</c>): persistencia en Postgres,
/// cifrado del secreto con <c>Connectors__SecretKey</c> sin devolverlo nunca y validación HTTPS.
/// </summary>
public sealed class ConnectorEndpointsTests : IClassFixture<ConnectorEndpointsTests.ConnectorApiFactory>
{
    public sealed class ConnectorApiFactory : EventsApiDbFactory
    {
        private readonly string _secretKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("Connectors:SecretKey", _secretKey);
        }
    }

    private readonly HttpClient _client;

    public ConnectorEndpointsTests(ConnectorApiFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task SaveListUpdateAndDeleteConnector_PersistsAndProtectsSecret()
    {
        var eventId = await CreateEventAsync();

        var saveRes = await _client.PutAsJsonAsync(
            $"v1/events/{eventId}/connectors/{ConnectorKind.Lookup}",
            new ConnectorInput(
                UrlTemplate: "https://api.cliente.example/v1/personas/{code}",
                AuthType: ConnectorAuth.Bearer,
                AuthHeaderName: null,
                Secret: "secreto-super-privado-123",
                Mapping: new ConnectorMapping(null, "nombre", "correo", "cedula", null, null, null),
                IntervalMinutes: null));

        saveRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var saved = await saveRes.Content.ReadFromJsonAsync<ConnectorResponse>();
        saved.ShouldNotBeNull();
        saved.Kind.ShouldBe(ConnectorKind.Lookup);
        saved.HasSecret.ShouldBeTrue();

        var rawBody = await saveRes.Content.ReadAsStringAsync();
        rawBody.ShouldNotContain("secreto-super-privado-123");

        // secret: null conserva el secreto guardado
        var keepSecretRes = await _client.PutAsJsonAsync(
            $"v1/events/{eventId}/connectors/{ConnectorKind.Lookup}",
            new ConnectorInput(
                UrlTemplate: "https://api.cliente.example/v2/personas/{code}",
                AuthType: ConnectorAuth.Bearer,
                AuthHeaderName: null,
                Secret: null,
                Mapping: new ConnectorMapping(null, "nombre", "correo", "cedula", null, null, null),
                IntervalMinutes: null));
        keepSecretRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await keepSecretRes.Content.ReadFromJsonAsync<ConnectorResponse>())!.HasSecret.ShouldBeTrue();

        // secret: "" borra el secreto
        var clearSecretRes = await _client.PutAsJsonAsync(
            $"v1/events/{eventId}/connectors/{ConnectorKind.Lookup}",
            new ConnectorInput(
                UrlTemplate: "https://api.cliente.example/v2/personas/{code}",
                AuthType: ConnectorAuth.None,
                AuthHeaderName: null,
                Secret: "",
                Mapping: new ConnectorMapping(null, "nombre", "correo", "cedula", null, null, null),
                IntervalMinutes: null));
        clearSecretRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await clearSecretRes.Content.ReadFromJsonAsync<ConnectorResponse>())!.HasSecret.ShouldBeFalse();

        var listRes = await _client.GetAsync($"v1/events/{eventId}/connectors");
        listRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var list = await listRes.Content.ReadFromJsonAsync<List<ConnectorResponse>>();
        list.ShouldNotBeNull();
        list.ShouldHaveSingleItem().Kind.ShouldBe(ConnectorKind.Lookup);

        var delRes = await _client.DeleteAsync($"v1/events/{eventId}/connectors/{ConnectorKind.Lookup}");
        delRes.StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var afterDel = await _client.GetFromJsonAsync<List<ConnectorResponse>>($"v1/events/{eventId}/connectors");
        afterDel.ShouldNotBeNull();
        afterDel.ShouldBeEmpty();
    }

    [Fact]
    public async Task SaveConnector_Returns400_WhenUrlIsNotHttps()
    {
        var eventId = await CreateEventAsync();

        var res = await _client.PutAsJsonAsync(
            $"v1/events/{eventId}/connectors/{ConnectorKind.Lookup}",
            new ConnectorInput(
                UrlTemplate: "http://inseguro.example/api/{code}",
                AuthType: ConnectorAuth.None,
                AuthHeaderName: null,
                Secret: null,
                Mapping: null,
                IntervalMinutes: null));

        res.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    private async Task<Guid> CreateEventAsync()
    {
        var res = await _client.PostAsJsonAsync("v1/events", new CreateEventRequest
        {
            Type = EventType.Conference,
            Name = $"Evento Conectores {Guid.NewGuid():N}",
            StartDate = new DateOnly(2026, 12, 10),
            EndDate = new DateOnly(2026, 12, 11),
        });
        res.StatusCode.ShouldBe(HttpStatusCode.Created);
        using var json = System.Text.Json.JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        return json.RootElement.GetProperty("id").GetGuid();
    }
}
