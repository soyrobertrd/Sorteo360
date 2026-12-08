using System.Net;
using System.Net.Http.Json;
using Shouldly;
using Sorteo360.Events.Core.DemoRequests;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.AccountEndpoints;
using Sorteo360.Events.Web.Auth;

namespace Sorteo360.Events.Tests.Integration.AccountEndpoints;

/// <summary>
/// Pruebas de integración del flujo de solicitudes de demo: alta anónima desde el landing,
/// listado con filtro por estado y cambio de estado por <c>platform-admin</c>.
/// </summary>
public sealed class DemoRequestEndpointsTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;

    public DemoRequestEndpointsTests(EventsApiDbFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task CreateDemoRequest_Returns204AndAdminCanListAndUpdateStatus()
    {
        var uniqueEmail = $"demo-{Guid.NewGuid():N}@ejemplo.com";
        using var createReq = new HttpRequestMessage(HttpMethod.Post, "v1/demo-requests")
        {
            Content = JsonContent.Create(new DemoRequestInput(
                FullName: "María Pérez",
                Company: "Eventos Caribe",
                Email: uniqueEmail,
                Phone: "809-555-0101",
                EventType: "congreso",
                EventDate: new DateOnly(2027, 2, 15),
                Attendees: 300,
                Message: "Queremos ver el módulo de proveedores.",
                Website: null))
        };
        createReq.Headers.Add(TestAuthHandler.AnonymousHeader, "true");

        var createRes = await _client.SendAsync(createReq);
        createRes.StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var listRes = await _client.GetAsync("v1/admin/demo-requests?status=new");
        listRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var items = await listRes.Content.ReadFromJsonAsync<List<DemoRequest>>();
        items.ShouldNotBeNull();
        var created = items.Single(x => x.Email == uniqueEmail);
        created.Status.ShouldBe(DemoRequestStatus.New);
        created.Company.ShouldBe("Eventos Caribe");

        var updateRes = await _client.PostAsJsonAsync(
            $"v1/admin/demo-requests/{created.Id}/status",
            new DemoRequestStatusRequest(DemoRequestStatus.Contacted));
        updateRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var updated = await updateRes.Content.ReadFromJsonAsync<DemoRequest>();
        updated.ShouldNotBeNull();
        updated.Status.ShouldBe(DemoRequestStatus.Contacted);

        var contactedRes = await _client.GetAsync("v1/admin/demo-requests?status=contacted");
        contactedRes.StatusCode.ShouldBe(HttpStatusCode.OK);
        var contacted = await contactedRes.Content.ReadFromJsonAsync<List<DemoRequest>>();
        contacted.ShouldNotBeNull();
        contacted.ShouldContain(x => x.Id == created.Id);
    }

    [Fact]
    public async Task CreateDemoRequest_Returns400_WhenEmailIsInvalid()
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, "v1/demo-requests")
        {
            Content = JsonContent.Create(new DemoRequestInput(
                FullName: "Sin Correo",
                Company: "Empresa",
                Email: "no-es-correo",
                Phone: null,
                EventType: null,
                EventDate: null,
                Attendees: null,
                Message: null,
                Website: null))
        };
        req.Headers.Add(TestAuthHandler.AnonymousHeader, "true");

        var res = await _client.SendAsync(req);
        res.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ListDemoRequests_Returns403_WhenCallerIsNotPlatformAdmin()
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, "v1/admin/demo-requests");
        req.Headers.Add(TestAuthHandler.RolesHeader, $"{AuthorizationPolicies.PlatformStaff},{AuthorizationPolicies.RafflesWrite}");

        var res = await _client.SendAsync(req);
        res.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }
}
