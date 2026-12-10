using System.Net;
using System.Net.Http.Json;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.RaffleEndpoints;
using Shouldly;

namespace Sorteo360.Events.Tests.Integration.RaffleEndpoints;

public sealed class InvitationEnrollmentTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;
    private readonly RaffleTestApi _api;

    public InvitationEnrollmentTests(EventsApiDbFactory factory)
    {
        _client = factory.CreateClient();
        _api = new RaffleTestApi(factory, _client);
    }

    [Fact]
    public async Task Enroll_AddsTheGuestOnce_AndOnlyForTheServiceAccount()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();

        (await EnrollAsync(eventId, "Ana Reyes", "platform:service")).StatusCode.ShouldBe(HttpStatusCode.NoContent);
        // El reintento, o alguien que escribe el correo de otro, no reescribe la fila.
        (await EnrollAsync(eventId, "Otro Nombre", "platform:service")).StatusCode.ShouldBe(HttpStatusCode.NoContent);
        (await EnrollAsync(eventId, "Intruso", "raffles:write,platform:staff")).StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        var roster = await _client.GetFromJsonAsync<List<RaffleParticipantDto>>(
            $"{RaffleTestApi.RaffleUrl(eventId)}/participants");
        var guest = roster.ShouldNotBeNull().ShouldHaveSingleItem();
        guest.FullName.ShouldBe("Ana Reyes");
        guest.Source.ShouldBe("invitation");
        guest.QrCode.ShouldBe("QR-INVITADA");
    }

    private Task<HttpResponseMessage> EnrollAsync(Guid eventId, string name, string roles)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, $"{RaffleTestApi.RaffleUrl(eventId)}/participants/from-invitation")
        {
            Content = JsonContent.Create(new RaffleParticipantInputDto(
                FullName: name, Email: "ana@acme.com", QrCode: "QR-INVITADA")),
        };
        request.Headers.Add(TestAuthHandler.RolesHeader, roles);
        if (roles == "platform:service")
            request.Headers.Add(TestAuthHandler.AccountIdHeader, "none");
        return _client.SendAsync(request);
    }
}
