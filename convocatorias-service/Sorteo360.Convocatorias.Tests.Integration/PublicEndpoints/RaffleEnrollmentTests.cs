using System.Net;
using Sorteo360.Convocatorias.Infrastructure.Events;
using Sorteo360.Convocatorias.Tests.Integration.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;

namespace Sorteo360.Convocatorias.Tests.Integration.PublicEndpoints;

/// <summary>Quien confirma una invitación entra al padrón del sorteo; el alta del portal no.</summary>
public sealed class RaffleEnrollmentTests : IClassFixture<RegistrationPortalFactory>
{
    private readonly RegistrationPortalFactory _factory;

    public RaffleEnrollmentTests(RegistrationPortalFactory factory) => _factory = factory;

    [Fact]
    public async Task EnrollPending_SendsOnlyTheInvited_RetryingUntilEventsAcceptsThem()
    {
        var eventId = Guid.NewGuid();
        _factory.Events.ServeEvents(new StubEvent(
            eventId, "Fiesta", EventsStub.PublicVisibility, "es", StubEventStatus.InProgress));
        var client = _factory.CreateClient();
        var invitation = await RegistrationTestClient.InviteAsync(_factory, eventId);

        (await RegistrationTestClient.RegisterAsync(client, eventId, invitation.Token, email: invitation.Email))
            .StatusCode.ShouldBe(HttpStatusCode.Created);
        (await RegistrationTestClient.RegisterAsync(client, eventId, email: "sin-invitacion@acme.com"))
            .StatusCode.ShouldBe(HttpStatusCode.Created);

        // events-service no lo acepta todavía: queda pendiente.
        await EnrollAsync();
        _factory.Events.AcceptRaffleGuests();
        _factory.Events.ResetRequestLog();

        await EnrollAsync();
        await EnrollAsync();

        var guest = _factory.Events.RaffleGuestBodies.ShouldHaveSingleItem();
        guest.GetProperty("email").GetString().ShouldBe(invitation.Email);
        guest.GetProperty("qrCode").GetString().ShouldNotBeNullOrWhiteSpace();
    }

    private async Task EnrollAsync()
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<RaffleEnrollment>().EnrollPendingAsync(CancellationToken.None);
    }
}
