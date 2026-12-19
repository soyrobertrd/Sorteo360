using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;

namespace Sorteo360.Events.Tests.Integration.RaffleEndpoints;

/// <summary>Un correo escrito en una ruta anónima no da autoridad sobre quien ya está en el padrón.</summary>
public sealed class PublicEntrySecurityTests : IClassFixture<RaffleAttendanceApiDbFactory>
{
    private readonly RaffleAttendanceApiDbFactory _factory;
    private readonly RaffleTestApi _api;

    public PublicEntrySecurityTests(RaffleAttendanceApiDbFactory factory)
    {
        _factory = factory;
        _api = new RaffleTestApi(factory, factory.CreateClient());
    }

    [Fact]
    public async Task PreservingImport_DoesNotRenameOrLowerTickets_OfAnExistingPerson()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await using var scope = _factory.Services.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<IRaffleParticipantRepository>();
        var now = DateTimeOffset.UtcNow;
        (await repository.ImportAsync(eventId, [new RaffleParticipantInput("Ana Real", Email: "ana@example.test", Tickets: 10)],
            false, false, "manual", now, default, bypassAccountFilter: true)).IsSuccess.ShouldBeTrue();

        (await repository.ImportAsync(eventId, [new RaffleParticipantInput("Other Name", Email: "ana@example.test", Tickets: 1)],
            false, true, "nps_survey", now, default, bypassAccountFilter: true, preserveExisting: true)).IsSuccess.ShouldBeTrue();

        var row = await scope.ServiceProvider.GetRequiredService<EventsDbContext>().RaffleParticipants
            .AsNoTracking().SingleAsync(p => p.EventId == eventId);
        row.FullName.ShouldBe("Ana Real");
        row.Tickets.ShouldBe(10);
        row.CheckedIn.ShouldBeFalse();
    }

    [Fact]
    public async Task SurveyEntry_Returns404_WhenStaffNeverConfiguredTheSurvey()
    {
        var eventId = await _api.CreateEventAsync();
        await _api.SetEventStatusAsync(eventId, EventStatus.Planning);
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<EventsDbContext>().Database
                .ExecuteSqlAsync($"UPDATE events.event SET visibility = 'public' WHERE id = {eventId}");
        }
        var request = new HttpRequestMessage(HttpMethod.Post, $"v1/public/events/{eventId}/survey-entry")
        {
            Content = JsonContent.Create(new { fullName = "Stranger", email = "x@example.test", score = 1 }),
        };
        request.Headers.Add(TestAuthHandler.AnonymousHeader, "true");

        var response = await _factory.CreateClient().SendAsync(request);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.Content.ReadAsStringAsync()).ShouldContain("SURVEY_NOT_CONFIGURED");
    }

    [Fact]
    public async Task PublicPassport_DoesNotRevealTheStationCodes()
    {
        var eventId = await _api.CreateEventAsync();
        var client = _factory.CreateClient();
        (await client.PutAsJsonAsync($"v1/events/{eventId}/passport",
            new { stations = new[] { new { id = "SECRET-7Q", name = "Stand A" } }, minStationsRequired = 1 }))
            .StatusCode.ShouldBe(HttpStatusCode.OK);

        var body = await client.GetStringAsync($"v1/public/events/{eventId}/passport");

        body.ShouldContain("Stand A");
        body.ShouldNotContain("SECRET-7Q");
    }
}
