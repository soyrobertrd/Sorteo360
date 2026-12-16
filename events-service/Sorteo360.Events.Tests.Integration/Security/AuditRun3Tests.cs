using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using CSharpFunctionalExtensions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Infrastructure.Connectors;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.EventEndpoints;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Integration.Security;

/// <summary>Regresiones de la auditoría run-3: cupo del plan, sincronización por enlace y solicitudes de plan.</summary>
public sealed class AuditRun3Tests : IClassFixture<AuditRun3Tests.Factory>
{
    public sealed class Factory : EventsApiDbFactory
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.ConfigureTestServices(services => services.AddScoped<IConnectorHttp, HalfBrokenFeed>());
        }
    }

    /// <summary>El enlace "roto" revienta; el otro contesta una persona.</summary>
    private sealed class HalfBrokenFeed : IConnectorHttp
    {
        public Task<Result<(int Status, string Body, string? ContentType), BaseError>> GetAsync(
            string url, string authType, string? authHeaderName, string? secret, TimeSpan timeout, CancellationToken cancellationToken)
        {
            if (url.Contains("roto", StringComparison.Ordinal))
                throw new InvalidOperationException("respuesta cortada");
            var ok = (200, """[{"n":"Ana","e":"ana@example.invalid"}]""", (string?)"application/json");
            return Task.FromResult(Result.Success<(int, string, string?), BaseError>(ok));
        }
    }

    private readonly Factory _factory;
    private readonly HttpClient _client;

    public AuditRun3Tests(Factory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Import_StopsAtThePlanCap_WhoeverTheCallerIs()
    {
        var eventId = await CreateEventAsync();
        await MoveToFreeAccountAsync(eventId);
        var cap = PlanCatalog.GetOrFree(PlanCatalog.Free).MaxParticipantsPerRaffle!.Value;

        var tooMany = await ImportAsync(eventId, People(0, cap + 1));
        tooMany.IsFailure.ShouldBeTrue();
        tooMany.Error.Code.ShouldBe("PLAN_PARTICIPANT_LIMIT");

        // Se deshizo entero: el cupo completo sigue libre, y actualizar a quien ya está no suma.
        (await ImportAsync(eventId, People(0, cap))).IsSuccess.ShouldBeTrue();
        (await ImportAsync(eventId, People(0, 1))).IsSuccess.ShouldBeTrue();
        (await ImportAsync(eventId, People(cap, 1))).IsFailure.ShouldBeTrue();
        (await ImportAsync(eventId, People(cap, 1), allowOverPlanLimit: true)).Value.Total.ShouldBe(cap + 1);
    }

    [Fact]
    public async Task RosterSync_KeepsGoing_WhenOneFeedBlowsUp()
    {
        var broken = await CreateEventAsync();
        var healthy = await CreateEventAsync();
        await SaveFeedAsync(broken, "https://roto.example/lista");
        await SaveFeedAsync(healthy, "https://bien.example/lista");

        var worker = new RosterSyncWorker(
            _factory.Services.GetRequiredService<IServiceScopeFactory>(), _factory.Clock,
            NullLogger<RosterSyncWorker>.Instance);
        await worker.SyncDueAsync(CancellationToken.None);

        (await FeedStatusAsync(healthy)).ShouldStartWith("1 nuevas");
        (await FeedStatusAsync(broken)).ShouldStartWith("Falló");
    }

    [Fact]
    public async Task PlanRequests_AreForTheAccountAdministratorOnly()
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "v1/account/plan-requests");
        request.Headers.Add(TestAuthHandler.RolesHeader, "platform:staff,raffles:draw");

        (await _client.SendAsync(request)).StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    private static List<RaffleParticipantInput> People(int from, int count) =>
        Enumerable.Range(from, count)
            .Select(i => new RaffleParticipantInput($"Persona {i}", Email: $"p{i}@example.invalid"))
            .ToList();

    private async Task<Result<RaffleParticipantImportResult, BaseError>> ImportAsync(
        Guid eventId, List<RaffleParticipantInput> people, bool allowOverPlanLimit = false)
    {
        using var scope = _factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<IRaffleParticipantRepository>().ImportAsync(
            eventId, people, replaceExisting: false, markCheckedIn: false, source: "api", _factory.Clock.GetUtcNow(),
            CancellationToken.None, bypassAccountFilter: true, allowOverPlanLimit: allowOverPlanLimit);
    }

    private async Task MoveToFreeAccountAsync(Guid eventId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
        var now = DateTimeOffset.UtcNow;
        var accountId = Guid.NewGuid();
        db.Accounts.Add(new AccountData
        {
            Id = accountId,
            Name = "Cuenta gratis",
            Plan = PlanCatalog.Free,
            Status = AccountStatus.Active,
            CreatedAt = now,
            UpdatedAt = now,
        });
        await db.SaveChangesAsync();
        await db.Events.IgnoreQueryFilters().Where(e => e.Id == eventId)
            .ExecuteUpdateAsync(s => s.SetProperty(e => e.AccountId, accountId));
    }

    private async Task SaveFeedAsync(Guid eventId, string url)
    {
        var saved = await _client.PutAsJsonAsync(
            $"v1/events/{eventId}/connectors/{ConnectorKind.RosterUrl}",
            new ConnectorInput(url, ConnectorAuth.None, null, null, new ConnectorMapping(null, "n", "e", null, null, null, null), 15));
        saved.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    private async Task<string> FeedStatusAsync(Guid eventId)
    {
        using var json = JsonDocument.Parse(await _client.GetStringAsync($"v1/events/{eventId}/connectors"));
        return json.RootElement[0].GetProperty("lastStatus").GetString() ?? string.Empty;
    }

    private async Task<Guid> CreateEventAsync()
    {
        var res = await _client.PostAsJsonAsync("v1/events", new CreateEventRequest
        {
            Type = EventType.Conference,
            Name = $"Evento auditoría {Guid.NewGuid():N}",
            StartDate = new DateOnly(2026, 12, 10),
            EndDate = new DateOnly(2026, 12, 11),
        });
        res.StatusCode.ShouldBe(HttpStatusCode.Created);
        using var json = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        return json.RootElement.GetGuid();
    }
}
