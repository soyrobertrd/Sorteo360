using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Tests.Integration.RaffleEndpoints;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.EventEndpoints;

namespace Sorteo360.Events.Tests.Integration.Security;

/// <summary>
/// <c>platform-admin</c> trabaja dentro de la cuenta de un cliente con <c>X-Account-Id</c>; nadie más
/// puede abrir otra cuenta con esa cabecera. Y la lista de clientes es solo suya.
/// </summary>
public sealed class PlatformAccountActAsTests : IClassFixture<RaffleAttendanceApiDbFactory>
{
    private const string WithoutPlatformAdmin = "events:write,raffles:write,platform:staff";

    private readonly RaffleAttendanceApiDbFactory _factory;

    public PlatformAccountActAsTests(RaffleAttendanceApiDbFactory factory) => _factory = factory;

    [Fact]
    public async Task PlatformAdmin_CreatesTheEventInsideTheClientAccount()
    {
        var clientAccount = await SeedAccountAsync("Cliente con evento");
        using var admin = Client(Account.DefaultBanreservasAccountId);
        admin.DefaultRequestHeaders.Add(CurrentAccountAccessor.ActAsHeader, clientAccount.ToString("D"));

        var eventId = await CreateEventAsync(admin);

        using var owner = Client(clientAccount);
        using var banreservas = Client(Account.DefaultBanreservasAccountId);
        (await owner.GetAsync($"v1/events/{eventId}")).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await banreservas.GetAsync($"v1/events/{eventId}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task TheHeaderIsIgnored_WithoutPlatformAdmin()
    {
        var otherAccount = await SeedAccountAsync("Cuenta ajena");
        using var intruder = Client(Account.DefaultBanreservasAccountId, WithoutPlatformAdmin);
        intruder.DefaultRequestHeaders.Add(CurrentAccountAccessor.ActAsHeader, otherAccount.ToString("D"));

        var eventId = await CreateEventAsync(intruder);

        using var other = Client(otherAccount);
        using var own = Client(Account.DefaultBanreservasAccountId);
        (await other.GetAsync($"v1/events/{eventId}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await own.GetAsync($"v1/events/{eventId}")).StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task PlatformAdmin_CannotWorkInsideASuspendedAccount()
    {
        var suspended = await SeedAccountAsync("Cuenta suspendida", AccountStatus.Suspended);
        using var admin = Client(Account.DefaultBanreservasAccountId);
        admin.DefaultRequestHeaders.Add(CurrentAccountAccessor.ActAsHeader, suspended.ToString("D"));

        var response = await admin.GetAsync("v1/events");

        await RaffleTestApi.ShouldBeProblemAsync(response, HttpStatusCode.Forbidden, "ACCOUNT_NOT_ACTIVE");
    }

    [Fact]
    public async Task AccountList_IsOnlyForPlatformAdmin()
    {
        var seeded = await SeedAccountAsync("Cliente en la lista");
        using var admin = Client(Account.DefaultBanreservasAccountId);
        using var other = Client(Account.DefaultBanreservasAccountId, WithoutPlatformAdmin);

        var forbidden = await other.GetAsync("v1/admin/accounts");
        var list = await admin.GetAsync("v1/admin/accounts");

        forbidden.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        list.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await list.Content.ReadAsStringAsync()).ShouldContain(seeded.ToString("D"));
    }

    private HttpClient Client(Guid accountId, string? roles = null)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.AccountIdHeader, accountId.ToString("D"));
        if (roles is not null)
            client.DefaultRequestHeaders.Add(TestAuthHandler.RolesHeader, roles);
        return client;
    }

    private static async Task<Guid> CreateEventAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("v1/events", new CreateEventRequest
        {
            Type = EventType.Roadshow,
            Name = "Fiesta del cliente",
            StartDate = new DateOnly(2027, 1, 10),
            EndDate = new DateOnly(2027, 1, 10),
            City = "Santo Domingo",
            Country = "Dominican Republic",
        });
        response.StatusCode.ShouldBe(HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    private async Task<Guid> SeedAccountAsync(string name, string status = AccountStatus.Active)
    {
        var id = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
        db.Accounts.Add(new AccountData
        {
            Id = id,
            Name = name,
            Plan = PlanCatalog.Pro,
            Status = status,
            PlanStartedAt = now,
            CreatedAt = now,
            UpdatedAt = now,
        });
        await db.SaveChangesAsync();
        return id;
    }

}
