using System.Net;
using System.Net.Http.Json;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Tests.Integration.RaffleEndpoints;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.RaffleEndpoints;
using Sorteo360.Events.Web.UserEndpoints;
using Shouldly;

namespace Sorteo360.Events.Tests.Integration.EventEndpoints;

/// <summary>
/// Borrar un evento con su sorteo (solo administradores, en cualquier estado) y las guardas del panel
/// de usuarios que no llegan a Keycloak: el rol que exige y los puestos que quien llama puede dar.
/// </summary>
public sealed class EventDeleteAndUsersTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;
    private readonly RaffleTestApi _api;

    public EventDeleteAndUsersTests(EventsApiDbFactory factory)
    {
        _client = factory.CreateClient();
        _api = new RaffleTestApi(factory, _client);
    }

    [Fact]
    public async Task Delete_HidesTheEventAndItsStartedRaffle()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await _client.PostAsJsonAsync(
            $"{RaffleTestApi.RaffleUrl(eventId)}/participants/import",
            new ImportRaffleParticipantsHttpRequest(
                [new(FullName: "Ana", Email: "ana@banreservas.example", CheckedIn: true)],
                ReplaceExisting: true,
                Source: "excel"));
        (await _api.StartAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);

        var response = await _client.DeleteAsync($"v1/events/{eventId}");

        response.StatusCode.ShouldBe(HttpStatusCode.NoContent, await response.Content.ReadAsStringAsync());
        (await _client.GetAsync($"v1/events/{eventId}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await _client.GetAsync(RaffleTestApi.RaffleUrl(eventId))).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        var list = await _client.GetStringAsync("v1/raffles?page=1&pageSize=100");
        list.ShouldNotContain(eventId.ToString());
    }

    [Fact]
    public async Task Delete_Returns403_WithoutTheAdminRole()
    {
        var eventId = await _api.CreateEventAsync();

        var response = await _api.SendAsync(
            HttpMethod.Delete, $"v1/events/{eventId}", null,
            $"{AuthorizationPolicies.EventsWrite},{AuthorizationPolicies.RafflesWrite},{AuthorizationPolicies.PlatformStaff}");

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Delete_Returns404_WhenTheEventDoesNotExist()
    {
        (await _client.DeleteAsync($"v1/events/{Guid.NewGuid()}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Users_Returns403_WithoutUsersManage()
    {
        var response = await _api.SendAsync(
            HttpMethod.Get, "v1/users", null,
            $"{AuthorizationPolicies.RafflesWrite},{AuthorizationPolicies.PlatformStaff}");

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task CreateUser_Returns403_WhenAnAccountAdminTriesToGrantCentralAdmin()
    {
        var response = await _api.SendAsync(
            HttpMethod.Post, "v1/users",
            JsonContent.Create(new CreateAccountUserRequest(
                "nuevo@banreservas.example", "Nuevo", "Usuario", "central_admin", "Temporal-12345")),
            $"account_admin,{AuthorizationPolicies.UsersManage},{AuthorizationPolicies.PlatformStaff}");

        await RaffleTestApi.ShouldBeProblemAsync(response, HttpStatusCode.Forbidden, "USER_ROLE_NOT_ALLOWED");
    }

    [Fact]
    public async Task CreateUser_Returns400_WhenThePasswordIsShortAndTheEmailInvalid()
    {
        var response = await _api.SendAsync(
            HttpMethod.Post, "v1/users",
            JsonContent.Create(new CreateAccountUserRequest("no-es-correo", "Nuevo", null, "opt_coordinator", "corta")),
            $"account_admin,{AuthorizationPolicies.UsersManage},{AuthorizationPolicies.PlatformStaff}");

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        var body = await response.Content.ReadAsStringAsync();
        body.ShouldContain("Email");
        body.ShouldContain("TemporaryPassword");
    }
}
