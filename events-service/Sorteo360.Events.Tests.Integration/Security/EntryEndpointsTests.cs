using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.AccountEndpoints;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;

namespace Sorteo360.Events.Tests.Integration.Security;

/// <summary>Facturas y puntos que suman boletos: idempotencia, topes, anulación y aislamiento.</summary>
public sealed class EntryEndpointsTests : IClassFixture<EntryEndpointsTests.EntryApiFactory>
{
    public sealed class EntryApiFactory : EventsApiDbFactory
    {
        private readonly string _secretKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("Connectors:SecretKey", _secretKey);
        }
    }

    private readonly EntryApiFactory _factory;

    public EntryEndpointsTests(EntryApiFactory factory) => _factory = factory;

    [Fact]
    public async Task InvoicesAddOnce_RespectCaps_AndVoidingTakesThemBack()
    {
        var (account, console, key) = await SetUpAsync();
        var eventId = await CreateEventAsync(console);
        await SaveRuleAsync(console, eventId, new EntryRule(1000m, null, MaxTicketsPerEntry: 3, MaxTicketsPerPerson: 4));

        var first = await PostAsync(key, eventId, "entries", Invoice("F-1", 2500m));
        first.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await first.Content.ReadAsStringAsync()).ShouldNotContain("ana@cliente.com");
        (await StatusAsync(first)).ShouldBe(("accepted", 2, false));

        (await StatusAsync(await PostAsync(key, eventId, "entries", Invoice("F-1", 2500m)))).ShouldBe(("duplicate", 2, false));
        await ShouldFailAsync(await PostAsync(key, eventId, "entries", Invoice("F-1", 9000m)),
            HttpStatusCode.Conflict, "ENTRY_REFERENCE_CONFLICT");
        // Tope por persona: ya tiene 2 de 4.
        (await StatusAsync(await PostAsync(key, eventId, "entries", Invoice("F-2", 9000m)))).ShouldBe(("accepted", 2, true));
        (await TicketsAsync(eventId)).ShouldBe([4]);

        var batch = await PostAsync(key, eventId, "entries/batch", new
        {
            entries = new object[] { Invoice("F-3", 600m, "luis@cliente.com"), Invoice("F-4", 0m) },
        });
        batch.StatusCode.ShouldBe(HttpStatusCode.OK);
        var summary = await batch.Content.ReadAsStringAsync();
        summary.ShouldContain("\"accepted\":1");
        summary.ShouldContain("\"rejected\":1");
        // RD$600 con unidad de RD$1,000 no crea a nadie.
        (await TicketsAsync(eventId)).ShouldBe([4]);

        // Con facturas vivas no se reemplaza el padrón.
        var replace = await console.PostAsJsonAsync($"/v1/events/{eventId}/raffle/participants/import", new
        {
            participants = new[] { new { fullName = "Otro", email = "otro@cliente.com" } },
            replaceExisting = true,
        });
        await ShouldFailAsync(replace, HttpStatusCode.Conflict, "ROSTER_HAS_ENTRIES");

        (await PostAsync(key, eventId, "entries/void", new { reference = "F-1" })).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await PostAsync(key, eventId, "entries/void", new { reference = "F-1" })).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await TicketsAsync(eventId)).ShouldBe([2]);
        await ShouldFailAsync(await PostAsync(key, eventId, "entries", Invoice("F-1", 2500m)),
            HttpStatusCode.Conflict, "ENTRY_VOIDED");
        (await PostAsync(key, eventId, "entries/void", new { reference = "F-2" })).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await TicketsAsync(eventId)).ShouldBeEmpty();

        var history = await console.GetFromJsonAsync<List<EntryHistoryItem>>($"/v1/events/{eventId}/entries");
        history.ShouldNotBeNull().Count.ShouldBe(3);
        account.ShouldNotBe(Guid.Empty);
    }

    [Fact]
    public async Task OtherAccountsEventIsNotFound_AndAStartedRaffleTakesNoMore()
    {
        var (_, consoleA, keyA) = await SetUpAsync();
        var (_, consoleB, _) = await SetUpAsync();
        var eventB = await CreateEventAsync(consoleB);
        await ShouldFailAsync(await PostAsync(keyA, eventB, "entries", Invoice("F-1", 1000m)),
            HttpStatusCode.NotFound, "EVENT_NOT_FOUND");
        (await consoleA.GetAsync($"/v1/events/{eventB}/entries")).StatusCode.ShouldBe(HttpStatusCode.NotFound);

        var eventA = await CreateEventAsync(consoleA);
        await ShouldFailAsync(await PostAsync(keyA, eventA, "entries", Invoice("F-1", 1000m)),
            HttpStatusCode.Conflict, "ENTRY_RULE_MISSING");
        await SaveRuleAsync(consoleA, eventA, new EntryRule(1000m, 100, null, null));
        (await PostAsync(keyA, eventA, "entries", Invoice("F-1", 1000m))).StatusCode.ShouldBe(HttpStatusCode.OK);

        (await consoleA.PostAsync($"/v1/events/{eventA}/raffle", content: null)).StatusCode.ShouldBe(HttpStatusCode.Created);
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"UPDATE events.raffle SET state = {RaffleState.InProgress} WHERE event_id = {eventA}");
        }

        await ShouldFailAsync(await PostAsync(keyA, eventA, "entries", Invoice("F-2", 1000m)),
            HttpStatusCode.Conflict, "ENTRY_RAFFLE_STARTED");
        await ShouldFailAsync(await PostAsync(keyA, eventA, "entries/void", new { reference = "F-1" }),
            HttpStatusCode.Conflict, "ENTRY_RAFFLE_STARTED");
        // Reenviar lo ya registrado sigue respondiendo igual.
        (await StatusAsync(await PostAsync(keyA, eventA, "entries", Invoice("F-1", 1000m)))).ShouldBe(("duplicate", 1, false));

        var unsigned = keyA with { SigningSecret = "s360sig_otro" };
        await ShouldFailAsync(await PostAsync(unsigned, eventA, "entries", Invoice("F-3", 1000m)),
            HttpStatusCode.Unauthorized, "API_KEY_INVALID");
    }

    private static object Invoice(string reference, decimal amount, string email = "ana@cliente.com") =>
        new { reference, amount, participant = new { fullName = "Cliente", email } };

    private async Task<(Guid Account, HttpClient Console, CreatedApiKeyResponse Key)> SetUpAsync()
    {
        using var admin = _factory.CreateClient();
        foreach (var key in new[] { FeatureSwitchSetting.WeightedTicketsKey, FeatureSwitchSetting.ApiEntriesKey })
        {
            (await admin.PutAsJsonAsync($"/v1/feature-switches/{key}", new SetFeatureSwitchHttpRequest(true)))
                .StatusCode.ShouldBe(HttpStatusCode.OK);
        }

        var id = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
            db.Accounts.Add(new AccountData
            {
                Id = id,
                Name = $"Cuenta {id:N}",
                Plan = PlanCatalog.Pro,
                Status = AccountStatus.Active,
                PlanStartedAt = now,
                CreatedAt = now,
                UpdatedAt = now,
            });
            await db.SaveChangesAsync();
        }

        var console = _factory.CreateClient();
        console.DefaultRequestHeaders.Add(TestAuthHandler.AccountIdHeader, id.ToString("D"));
        var response = await console.PostAsJsonAsync("/v1/account/api-keys", new { name = "POS" });
        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        return (id, console, (await response.Content.ReadFromJsonAsync<CreatedApiKeyResponse>())!);
    }

    private static async Task<Guid> CreateEventAsync(HttpClient console)
    {
        var response = await console.PostAsJsonAsync("/v1/events", new
        {
            type = "Corporate",
            name = "Evento facturas",
            startDate = "2026-12-15",
            endDate = "2026-12-15",
            language = "es",
            visibility = "private",
            city = "Santo Domingo",
            country = "República Dominicana",
            timeZone = "America/Santo_Domingo",
        });
        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    private static async Task SaveRuleAsync(HttpClient console, Guid eventId, EntryRule rule)
    {
        var response = await console.PutAsJsonAsync($"/v1/events/{eventId}/entry-rule", rule);
        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
    }

    private async Task<HttpResponseMessage> PostAsync(CreatedApiKeyResponse key, Guid eventId, string path, object payload)
    {
        var body = JsonSerializer.Serialize(payload);
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.AnonymousHeader, "true");
        client.DefaultRequestHeaders.Add("X-Api-Key", key.Key);
        var time = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(key.SigningSecret), Encoding.UTF8.GetBytes($"{time}.{body}"));
        client.DefaultRequestHeaders.Add("X-Webhook-Signature", $"t={time},v1={Convert.ToHexStringLower(hash)}");
        return await client.PostAsync($"/v1/events/{eventId}/{path}", new StringContent(body, Encoding.UTF8, "application/json"));
    }

    private static async Task<(string, int, bool)> StatusAsync(HttpResponseMessage response)
    {
        var text = await response.Content.ReadAsStringAsync();
        response.StatusCode.ShouldBe(HttpStatusCode.OK, text);
        using var json = JsonDocument.Parse(text);
        var root = json.RootElement;
        return (root.GetProperty("status").GetString()!, root.GetProperty("tickets").GetInt32(), root.GetProperty("capped").GetBoolean());
    }

    private static async Task ShouldFailAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        var text = await response.Content.ReadAsStringAsync();
        response.StatusCode.ShouldBe(status, text);
        text.ShouldContain(code);
    }

    private async Task<List<int>> TicketsAsync(Guid eventId)
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
        return await db.RaffleParticipants.IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.EventId == eventId)
            .Select(p => p.Tickets)
            .ToListAsync();
    }
}
