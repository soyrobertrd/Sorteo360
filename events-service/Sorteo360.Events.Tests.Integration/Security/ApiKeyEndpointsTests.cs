using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.AccountEndpoints;

namespace Sorteo360.Events.Tests.Integration.Security;

/// <summary>Claves de API por cuenta (ADR-0038) y su uso en los webhooks del padrón.</summary>
public sealed class ApiKeyEndpointsTests : IClassFixture<ApiKeyEndpointsTests.ApiKeyApiFactory>
{
    public sealed class ApiKeyApiFactory : EventsApiDbFactory
    {
        private readonly string _secretKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("Connectors:SecretKey", _secretKey);
        }
    }

    private readonly ApiKeyApiFactory _factory;

    public ApiKeyEndpointsTests(ApiKeyApiFactory factory) => _factory = factory;

    [Fact]
    public async Task AccountKeyWithSignatureImports_AndStopsWorkingWhenRevoked()
    {
        var account = await SeedAccountAsync(PlanCatalog.Pro);
        var eventId = await CreateEventAsync(account);
        using var console = ClientFor(account);
        var created = await CreateKeyAsync(console);

        var listed = await console.GetStringAsync("/v1/account/api-keys");
        listed.ShouldContain(created.ApiKey.Prefix);
        listed.ShouldNotContain(created.Key);
        listed.ShouldNotContain(created.SigningSecret);

        (await SendAsync(eventId, created.Key, created.SigningSecret)).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await SendAsync(eventId, created.Key, signingSecret: null)).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        (await SendAsync(eventId, created.Key, "s360sig_otro")).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);

        (await console.DeleteAsync($"/v1/account/api-keys/{created.ApiKey.Id}")).StatusCode.ShouldBe(HttpStatusCode.NoContent);
        (await SendAsync(eventId, created.Key, created.SigningSecret)).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task KeyOfAnotherAccountIsRejected_AndItCannotListOrRevokeTheKey()
    {
        var accountA = await SeedAccountAsync(PlanCatalog.Pro);
        var accountB = await SeedAccountAsync(PlanCatalog.Pro);
        var eventB = await CreateEventAsync(accountB);
        using var consoleA = ClientFor(accountA);
        using var consoleB = ClientFor(accountB);
        var keyA = await CreateKeyAsync(consoleA);

        (await SendAsync(eventB, keyA.Key, keyA.SigningSecret)).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        (await consoleB.GetStringAsync("/v1/account/api-keys")).ShouldNotContain(keyA.ApiKey.Prefix);
        (await consoleB.DeleteAsync($"/v1/account/api-keys/{keyA.ApiKey.Id}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task PlanWithoutApiCannotCreateKeys()
    {
        using var console = ClientFor(await SeedAccountAsync(PlanCatalog.Basic));

        var response = await console.PostAsJsonAsync("/v1/account/api-keys", new { name = "POS" });

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        (await response.Content.ReadAsStringAsync()).ShouldContain("PLAN_FEATURE_NOT_INCLUDED");
    }

    private async Task<HttpResponseMessage> SendAsync(Guid eventId, string key, string? signingSecret)
    {
        var body = JsonSerializer.Serialize(new { participants = new[] { new { fullName = "Ana", email = "ana@cliente.com" } } });
        using var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.AnonymousHeader, "true");
        client.DefaultRequestHeaders.Add("X-Api-Key", key);
        if (signingSecret is not null)
        {
            var time = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(signingSecret), Encoding.UTF8.GetBytes($"{time}.{body}"));
            client.DefaultRequestHeaders.Add("X-Webhook-Signature", $"t={time},v1={Convert.ToHexStringLower(hash)}");
        }

        return await client.PostAsync(
            $"/v1/events/{eventId}/raffle/webhooks/participants",
            new StringContent(body, Encoding.UTF8, "application/json"));
    }

    private static async Task<CreatedApiKeyResponse> CreateKeyAsync(HttpClient console)
    {
        var response = await console.PostAsJsonAsync("/v1/account/api-keys", new { name = "POS" });
        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        return (await response.Content.ReadFromJsonAsync<CreatedApiKeyResponse>())!;
    }

    private HttpClient ClientFor(Guid accountId)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.AccountIdHeader, accountId.ToString("D"));
        return client;
    }

    private async Task<Guid> SeedAccountAsync(string plan)
    {
        var id = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
        db.Accounts.Add(new AccountData
        {
            Id = id,
            Name = $"Cuenta {id:N}",
            Plan = plan,
            Status = AccountStatus.Active,
            PlanStartedAt = now,
            CreatedAt = now,
            UpdatedAt = now,
        });
        await db.SaveChangesAsync();
        return id;
    }

    private async Task<Guid> CreateEventAsync(Guid accountId)
    {
        using var client = ClientFor(accountId);
        var response = await client.PostAsJsonAsync("/v1/events", new
        {
            type = "Corporate",
            name = "Evento API",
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
}
