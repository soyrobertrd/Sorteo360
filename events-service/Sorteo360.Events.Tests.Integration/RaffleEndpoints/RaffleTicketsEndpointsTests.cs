using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Web.RaffleEndpoints;
using Shouldly;

namespace Sorteo360.Events.Tests.Integration.RaffleEndpoints;

/// <summary>Los boletos de la ponderación: nacen apagados, piden plan Pro y dejan historial.</summary>
public sealed class RaffleTicketsEndpointsTests : IClassFixture<EventsApiDbFactory>
{
    private readonly EventsApiDbFactory _factory;
    private readonly HttpClient _client;
    private readonly RaffleTestApi _api;

    public RaffleTicketsEndpointsTests(EventsApiDbFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
        _api = new RaffleTestApi(factory, _client);
    }

    [Fact]
    public async Task Tickets_NeedTheSwitchAndThePlan_AndEveryChangeIsRecorded()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();

        await RaffleTestApi.ShouldBeProblemAsync(await ImportAsync(eventId, 5), HttpStatusCode.Forbidden, "FEATURE_DISABLED");

        var flip = await _client.PutAsJsonAsync(
            $"/v1/feature-switches/{FeatureSwitchSetting.WeightedTicketsKey}", new SetFeatureSwitchHttpRequest(true));
        flip.StatusCode.ShouldBe(HttpStatusCode.OK, await flip.Content.ReadAsStringAsync());

        (await ImportAsync(eventId, 5)).StatusCode.ShouldBe(HttpStatusCode.OK);
        // Reemplazar el padrón no borra el rastro: el cambio sale contra lo que había.
        (await ImportAsync(eventId, 20)).StatusCode.ShouldBe(HttpStatusCode.OK);

        var history = await _client.GetFromJsonAsync<List<RaffleTicketChange>>(
            $"{RaffleTestApi.RaffleUrl(eventId)}/participants/ticket-history");
        history.ShouldNotBeNull().Select(c => (c.PreviousTickets, c.NewTickets)).ShouldBe([(5, 20), (1, 5)]);

        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
            // La cuenta por defecto puede no tener fila; se prueba con una cuenta propia en Básico.
            var accountId = Guid.NewGuid();
            var now = DateTimeOffset.UtcNow;
            db.Accounts.Add(new AccountData
            {
                Id = accountId,
                Name = "Cuenta en Básico",
                Plan = PlanCatalog.Basic,
                Status = AccountStatus.Active,
                PlanStartedAt = now,
                CreatedAt = now,
                UpdatedAt = now,
            });
            await db.SaveChangesAsync();
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"UPDATE events.event SET account_id = {accountId} WHERE id = {eventId}");

            var guard = scope.ServiceProvider.GetRequiredService<IPlanLimitGuard>();
            var check = await guard.EnsureWeightedTicketsAsync(eventId, CancellationToken.None);
            check.IsFailure.ShouldBeTrue();
            check.Error.Code.ShouldBe("PLAN_FEATURE_NOT_INCLUDED");
        }
    }

    private Task<HttpResponseMessage> ImportAsync(Guid eventId, int tickets) =>
        _client.PostAsJsonAsync(
            $"{RaffleTestApi.RaffleUrl(eventId)}/participants/import",
            new ImportRaffleParticipantsHttpRequest(
                [new(FullName: "Ana", Email: "ana@banreservas.example", Tickets: tickets)],
                ReplaceExisting: true,
                Source: "excel"));
}
