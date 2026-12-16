using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Tests.Integration.RaffleEndpoints;

namespace Sorteo360.Events.Tests.Integration.Security;

/// <summary>La plantilla de pantallas es por cuenta, y la pantalla a la medida solo la asigna la plataforma.</summary>
public sealed class ScreenTemplateEndpointsTests : IClassFixture<RaffleAttendanceApiDbFactory>
{
    private readonly RaffleAttendanceApiDbFactory _factory;

    public ScreenTemplateEndpointsTests(RaffleAttendanceApiDbFactory factory) => _factory = factory;

    [Fact]
    public async Task Template_IsPerAccount_AndOnlyThePlatformAssignsTheCustomScreen()
    {
        var accountA = await SeedAccountAsync("Cuenta A plantilla");
        var accountB = await SeedAccountAsync("Cuenta B plantilla");
        using var a = ClientFor(accountA);
        using var b = ClientFor(accountB);

        // La empresa intenta asignarse una pantalla: se ignora.
        var own = await a.PutAsJsonAsync("v1/account/screen-template", new { template = new { formato = "16:9", pantallaPropia = "minimalista" } });
        own.StatusCode.ShouldBe(HttpStatusCode.OK, await own.Content.ReadAsStringAsync());
        (await Read(own)).GetProperty("customScreen").ValueKind.ShouldBe(JsonValueKind.Null);

        // La plataforma se la asigna; la empresa vuelve a guardar y se conserva.
        var staff = await a.PutAsJsonAsync($"v1/platform/accounts/{accountA}/screen-template",
            new { template = new { formato = "16:9", pantallaPropia = "minimalista" } });
        staff.StatusCode.ShouldBe(HttpStatusCode.OK, await staff.Content.ReadAsStringAsync());
        await a.PutAsJsonAsync("v1/account/screen-template", new { template = new { formato = "4:3" } });
        var after = await Read(await a.GetAsync("v1/account/screen-template"));
        after.GetProperty("customScreen").GetString().ShouldBe("minimalista");
        after.GetProperty("template").GetProperty("formato").GetString().ShouldBe("4:3");

        // La otra cuenta no ve nada.
        var other = await Read(await b.GetAsync("v1/account/screen-template"));
        other.GetProperty("template").ValueKind.ShouldBe(JsonValueKind.Null);
        other.GetProperty("customScreen").ValueKind.ShouldBe(JsonValueKind.Null);
    }

    [Fact]
    public async Task Save_Returns400WithCode_WhenTheTemplateIsNotAnObject()
    {
        using var client = ClientFor(await SeedAccountAsync("Cuenta plantilla inválida"));

        var response = await client.PutAsJsonAsync("v1/account/screen-template", new { template = new[] { 1 } });

        await RaffleTestApi.ShouldBeProblemAsync(response, HttpStatusCode.BadRequest, "SCREEN_TEMPLATE_INVALID");
    }

    private static async Task<JsonElement> Read(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>());

    private HttpClient ClientFor(Guid accountId)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.AccountIdHeader, accountId.ToString("D"));
        return client;
    }

    private async Task<Guid> SeedAccountAsync(string name)
    {
        var id = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
        db.Accounts.Add(new AccountData
        {
            Id = id, Name = name, Plan = PlanCatalog.Pro, Status = AccountStatus.Active,
            PlanStartedAt = now, CreatedAt = now, UpdatedAt = now,
        });
        await db.SaveChangesAsync();
        return id;
    }
}
