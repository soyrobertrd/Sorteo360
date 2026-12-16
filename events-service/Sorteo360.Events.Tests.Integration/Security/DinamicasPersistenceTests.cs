using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Tests.Integration.RaffleEndpoints;

namespace Sorteo360.Events.Tests.Integration.Security;

/// <summary>Las dinámicas guardan su estado en la base y se apagan con el interruptor <c>sorteo.dinamicas</c>.</summary>
public sealed class DinamicasPersistenceTests : IClassFixture<RaffleAttendanceApiDbFactory>
{
    private readonly RaffleAttendanceApiDbFactory _factory;
    private readonly RaffleTestApi _api;
    private readonly HttpClient _client;

    public DinamicasPersistenceTests(RaffleAttendanceApiDbFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
        _api = new RaffleTestApi(factory, _client);
    }

    [Fact]
    public async Task Jackpot_IsStoredInTheDatabase_WhenItIsConfigured()
    {
        var eventId = await _api.CreateEventAsync();

        var response = await _client.PutAsJsonAsync($"v1/events/{eventId}/raffle/jackpot", new { baseAmount = 5000, currency = "DOP" });
        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());

        await using var scope = _factory.Services.CreateAsyncScope();
        var stored = await scope.ServiceProvider.GetRequiredService<IModalityStateStore>()
            .GetAsync("jackpot", eventId.ToString(), CancellationToken.None);
        stored.ShouldNotBeNull();
        stored.ShouldContain("5000");
    }

    [Fact]
    public async Task Dinamicas_Return403_WhenTheAccountSwitchIsOff_AndWorkAgainWhenItIsCleared()
    {
        var eventId = await _api.CreateEventAsync();
        var account = Account.DefaultBanreservasAccountId;
        var url = $"v1/admin/accounts/{account}/feature-switches/sorteo.dinamicas";
        try
        {
            (await _client.PutAsJsonAsync(url, new { enabled = false })).StatusCode.ShouldBe(HttpStatusCode.OK);

            var off = await _client.PostAsJsonAsync($"v1/events/{eventId}/bingo/cards", new { count = 2 });
            await RaffleTestApi.ShouldBeProblemAsync(off, HttpStatusCode.Forbidden, "FEATURE_DISABLED");

            var listed = await _client.GetStringAsync("v1/account/feature-switches");
            listed.ShouldContain("sorteo.dinamicas");
        }
        finally
        {
            (await _client.DeleteAsync(url)).StatusCode.ShouldBe(HttpStatusCode.NoContent);
        }

        var on = await _client.PostAsJsonAsync($"v1/events/{eventId}/bingo/cards", new { count = 2 });
        on.StatusCode.ShouldBe(HttpStatusCode.OK, await on.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Bingo_SavesTheCalledBalls_AndResumesFromTheStoredState()
    {
        // Cantó una bola: queda guardada.
        var first = await _api.CreateEventAsync();
        var call = await _client.PostAsync($"v1/events/{first}/bingo/call", null);
        call.StatusCode.ShouldBe(HttpStatusCode.OK, await call.Content.ReadAsStringAsync());
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var saved = await scope.ServiceProvider.GetRequiredService<IModalityStateStore>()
                .GetAsync("bingo", first.ToString(), CancellationToken.None);
            saved.ShouldNotBeNull();
        }

        // Un evento cuyo estado ya estaba guardado (como tras un reinicio): sigue donde iba.
        var second = await _api.CreateEventAsync();
        var remaining = Enumerable.Range(1, 75).Where(n => n != 7).ToList();
        var state = System.Text.Json.JsonSerializer.Serialize(new { Remaining = remaining, Called = new[] { 7 } });
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<IModalityStateStore>()
                .SaveAsync("bingo", second.ToString(), state, DateTimeOffset.UtcNow, CancellationToken.None);
        }

        var next = await _client.PostAsync($"v1/events/{second}/bingo/call", null);
        next.StatusCode.ShouldBe(HttpStatusCode.OK, await next.Content.ReadAsStringAsync());
        var body = await next.Content.ReadFromJsonAsync<System.Text.Json.JsonElement>();
        body.GetProperty("calledCount").GetInt32().ShouldBe(2);
        body.GetProperty("remainingCount").GetInt32().ShouldBe(73);
    }
}
