using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.PrizeWheels;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.PrizeWheelEndpoints;

namespace Sorteo360.Events.Tests.Integration.PrizeWheels;

public sealed class PrizeWheelIntegrationTests : IClassFixture<EventsApiDbFactory>
{
    private readonly EventsApiDbFactory _factory;

    public PrizeWheelIntegrationTests(EventsApiDbFactory factory)
    {
        _factory = factory;
    }

    private HttpClient CreateClient(string roles = "raffles:write,raffles:draw,events:write", Guid? accountId = null)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add("X-Test-Roles", roles);
        if (accountId.HasValue)
            client.DefaultRequestHeaders.Add("X-Test-Account-Id", accountId.Value.ToString());
        return client;
    }

    private async Task EnablePrizeWheelSwitchAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
        var existing = await db.FeatureSwitches.FirstOrDefaultAsync(s => s.Key == FeatureSwitchSetting.PrizeWheelKey);
        if (existing is null)
        {
            db.FeatureSwitches.Add(new FeatureSwitchData
            {
                Key = FeatureSwitchSetting.PrizeWheelKey,
                Enabled = true,
                ChangedAt = DateTimeOffset.UtcNow,
            });
        }
        else
        {
            existing.Enabled = true;
        }
        await db.SaveChangesAsync();
    }

    private async Task<Guid> SeedEventAsync(Guid? accountId = null)
    {
        var accId = accountId ?? Account.DefaultBanreservasAccountId;
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();

        if (!await db.Accounts.AnyAsync(a => a.Id == accId))
        {
            db.Accounts.Add(new AccountData
            {
                Id = accId,
                Name = $"Cuenta {accId:N}",
                Plan = PlanCatalog.Pro,
                Status = AccountStatus.Active,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow,
            });
        }

        var eventId = Guid.NewGuid();
        db.Events.Add(new EventData
        {
            Id = eventId,
            AccountId = accId,
            Name = $"Evento Ruleta {eventId:N}",
            Type = "Conference",
            Visibility = "private",
            Status = "planning",
            StartDate = DateOnly.FromDateTime(DateTime.UtcNow),
            EndDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        });
        await db.SaveChangesAsync();
        return eventId;
    }

    private static SavePrizeWheelRequest BuildRequest(
        string mode = PrizeWheelParticipationModes.PublicQueue,
        int maxAttempts = 1,
        int qStrong = 1,
        int qPromo = 2,
        int qRetry = 1,
        int qNone = 1,
        int strongStock = 1,
        int promoStock = 5) => new(
        Name: "Ruleta Stand Central",
        ParticipationMode: mode,
        MaxAttemptsPerPerson: maxAttempts,
        QuotaStrong: qStrong,
        QuotaPromo: qPromo,
        QuotaRetry: qRetry,
        QuotaNone: qNone,
        Segments:
        [
            new(null, "Smart TV 55", PrizeWheelCategories.Strong, strongStock, strongStock, null),
            new(null, "Termo", PrizeWheelCategories.Promo, promoStock, promoStock, null),
            new(null, "Otro intento", PrizeWheelCategories.Retry, 0, 0, null),
            new(null, "Sin premio", PrizeWheelCategories.None, 0, 0, null),
        ]);

    [Fact]
    public async Task Idempotency_SameRequestId_ReturnsSameSpin_AndDecrementsStockOnce()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        var createResp = await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels",
            BuildRequest(qStrong: 1, qPromo: 0, qRetry: 0, qNone: 0, strongStock: 2));
        createResp.StatusCode.ShouldBe(HttpStatusCode.Created);
        var wheel = await createResp.Content.ReadFromJsonAsync<PrizeWheel>();
        wheel.ShouldNotBeNull();

        (await client.PostAsync($"/v1/prize-wheels/{wheel.Id}/open", null)).StatusCode.ShouldBe(HttpStatusCode.OK);

        var requestId = Guid.NewGuid();
        var spin1 = await (await client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(requestId, null)))
            .Content.ReadFromJsonAsync<PrizeWheelSpin>();
        var spin2 = await (await client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(requestId, null)))
            .Content.ReadFromJsonAsync<PrizeWheelSpin>();

        spin1.ShouldNotBeNull();
        spin2.ShouldNotBeNull();
        spin2.Id.ShouldBe(spin1.Id);
        spin1.Category.ShouldBe(PrizeWheelCategories.Strong);

        var updated = await client.GetFromJsonAsync<PrizeWheel>($"/v1/prize-wheels/{wheel.Id}");
        updated!.Segments.First(s => s.Category == PrizeWheelCategories.Strong).RemainingStock.ShouldBe(1);
    }

    [Fact]
    public async Task Concurrency_TwoSimultaneousSpinsForLastUnit_OnlyOneWins()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        var wheel = await (await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels",
            BuildRequest(qStrong: 2, qPromo: 0, qRetry: 0, qNone: 0, strongStock: 1)))
            .Content.ReadFromJsonAsync<PrizeWheel>();
        await client.PostAsync($"/v1/prize-wheels/{wheel!.Id}/open", null);

        var t1 = client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), null));
        var t2 = client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), null));
        var responses = await Task.WhenAll(t1, t2);

        responses.All(r => r.StatusCode == HttpStatusCode.OK).ShouldBeTrue();
        var spins = await Task.WhenAll(responses.Select(r => r.Content.ReadFromJsonAsync<PrizeWheelSpin>()));

        spins.Count(s => s!.Category == PrizeWheelCategories.Strong).ShouldBe(1);
        spins.Count(s => s!.Category == PrizeWheelCategories.None).ShouldBe(1);
    }

    [Fact]
    public async Task Retry_DoesNotConsumeAttempt_AndExhaustedReturns409()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        // Tanda inicial de 1 solo cupo 'retry' para garantizar determinísticamente que el primer giro sea retry.
        var wheel = await (await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels",
            BuildRequest(mode: PrizeWheelParticipationModes.PublicRegistration, maxAttempts: 1, qStrong: 0, qPromo: 0, qRetry: 1, qNone: 0)))
            .Content.ReadFromJsonAsync<PrizeWheel>();
        await client.PostAsync($"/v1/prize-wheels/{wheel!.Id}/open", null);

        var anon = _factory.CreateClient();
        anon.DefaultRequestHeaders.Add("X-Test-Anonymous", "true");
        var regResp = await anon.PostAsJsonAsync(
            $"/v1/prize-wheels/{wheel.Id}/register",
            new RegisterPrizeWheelPlayerRequest("Ana Feria", "809-555-0101", "ana@feria.do", true));
        regResp.StatusCode.ShouldBe(HttpStatusCode.Created);
        var player = await regResp.Content.ReadFromJsonAsync<RegisterPrizeWheelPlayerResponse>();

        // Primer giro: guaranteed retry -> no consume intento.
        var spin1 = await (await client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), player!.TurnCode)))
            .Content.ReadFromJsonAsync<PrizeWheelSpin>();
        spin1!.Category.ShouldBe(PrizeWheelCategories.Retry);

        // Cambiamos la tanda a 'none' para que el segundo giro sí consuma el único intento.
        await client.PutAsJsonAsync(
            $"/v1/prize-wheels/{wheel.Id}",
            BuildRequest(mode: PrizeWheelParticipationModes.PublicRegistration, maxAttempts: 1, qStrong: 0, qPromo: 0, qRetry: 0, qNone: 1));

        var spin2Resp = await client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), player.TurnCode));
        spin2Resp.StatusCode.ShouldBe(HttpStatusCode.OK);
        var spin2 = await spin2Resp.Content.ReadFromJsonAsync<PrizeWheelSpin>();
        spin2!.Category.ShouldBe(PrizeWheelCategories.None);

        // Tercer giro: 409 WHEEL_ATTEMPTS_EXHAUSTED.
        var exhausted = await client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), player.TurnCode));
        exhausted.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        var doc = await exhausted.Content.ReadFromJsonAsync<JsonDocument>();
        doc!.RootElement.GetProperty("code").GetString().ShouldBe("WHEEL_ATTEMPTS_EXHAUSTED");
    }

    [Fact]
    public async Task PublicRegistration_RejectsMissingConsent_AndDuplicatePhone()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        var wheel = await (await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels",
            BuildRequest(mode: PrizeWheelParticipationModes.PublicRegistration)))
            .Content.ReadFromJsonAsync<PrizeWheel>();

        var anon = _factory.CreateClient();
        anon.DefaultRequestHeaders.Add("X-Test-Anonymous", "true");

        var noConsent = await anon.PostAsJsonAsync(
            $"/v1/prize-wheels/{wheel!.Id}/register",
            new RegisterPrizeWheelPlayerRequest("Sin Consent", "809-555-9999", null, false));
        noConsent.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await noConsent.Content.ReadFromJsonAsync<JsonDocument>())!.RootElement.GetProperty("code").GetString().ShouldBe("WHEEL_CONSENT_REQUIRED");

        var first = await anon.PostAsJsonAsync(
            $"/v1/prize-wheels/{wheel.Id}/register",
            new RegisterPrizeWheelPlayerRequest("Primero", "809-555-8888", null, true));
        first.StatusCode.ShouldBe(HttpStatusCode.Created);

        var dup = await anon.PostAsJsonAsync(
            $"/v1/prize-wheels/{wheel.Id}/register",
            new RegisterPrizeWheelPlayerRequest("Duplicado", "(809) 555-8888", null, true));
        dup.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await dup.Content.ReadFromJsonAsync<JsonDocument>())!.RootElement.GetProperty("code").GetString().ShouldBe("WHEEL_PHONE_ALREADY_REGISTERED");
    }

    [Fact]
    public async Task TenantIsolation_OtherAccountGets404()
    {
        await EnablePrizeWheelSwitchAsync();
        var accountA = Guid.NewGuid();
        var accountB = Guid.NewGuid();
        var eventA = await SeedEventAsync(accountA);
        await SeedEventAsync(accountB);

        var clientA = CreateClient(accountId: accountA);
        var clientB = CreateClient(accountId: accountB);

        var wheel = await (await clientA.PostAsJsonAsync($"/v1/events/{eventA}/prize-wheels", BuildRequest()))
            .Content.ReadFromJsonAsync<PrizeWheel>();

        var res = await clientB.GetAsync($"/v1/prize-wheels/{wheel!.Id}");
        res.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Update_WithOpenStand_DoesNotRestoreAlreadyWonStock()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        var wheel = await (await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels",
            BuildRequest(qStrong: 1, qPromo: 0, qRetry: 0, qNone: 0, strongStock: 3)))
            .Content.ReadFromJsonAsync<PrizeWheel>();
        await client.PostAsync($"/v1/prize-wheels/{wheel!.Id}/open", null);

        // Gana 1 unidad (quedan 2 de 3).
        await client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), null));

        // El operador guarda la configuración sin tocar el stock inicial (3) pero reenviando el remainingStock viejo (3).
        var updateReq = new SavePrizeWheelRequest(
            wheel.Name + " Editada",
            wheel.ParticipationMode,
            wheel.MaxAttemptsPerPerson,
            wheel.QuotaStrong,
            wheel.QuotaPromo,
            wheel.QuotaRetry,
            wheel.QuotaNone,
            wheel.Segments.Select(s => new PrizeWheelSegmentRequest(
                s.Id, s.Label, s.Category, s.InitialStock, s.InitialStock, s.Color)).ToList());

        var putResp = await client.PutAsJsonAsync($"/v1/prize-wheels/{wheel.Id}", updateReq);
        putResp.StatusCode.ShouldBe(HttpStatusCode.OK);
        var updated = await putResp.Content.ReadFromJsonAsync<PrizeWheel>();
        updated!.Segments.First(s => s.Category == PrizeWheelCategories.Strong).RemainingStock.ShouldBe(2);
    }

    [Fact]
    public async Task ExportCsv_NeutralizesFormulaInjection_AndCountryCodePhoneDuplicatesBlocked()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        var wheel = await (await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels",
            BuildRequest(mode: PrizeWheelParticipationModes.PublicRegistration, qStrong: 0, qPromo: 0, qRetry: 0, qNone: 1)))
            .Content.ReadFromJsonAsync<PrizeWheel>();
        await client.PostAsync($"/v1/prize-wheels/{wheel!.Id}/open", null);

        var anon = _factory.CreateClient();
        anon.DefaultRequestHeaders.Add("X-Test-Anonymous", "true");

        var first = await anon.PostAsJsonAsync(
            $"/v1/prize-wheels/{wheel.Id}/register",
            new RegisterPrizeWheelPlayerRequest("=CMD|' /C calc'!A0", "8095550101", null, true));
        first.StatusCode.ShouldBe(HttpStatusCode.Created);
        var player = await first.Content.ReadFromJsonAsync<RegisterPrizeWheelPlayerResponse>();

        // Mismo número con +1 debe ser rechazado como duplicado.
        var dup = await anon.PostAsJsonAsync(
            $"/v1/prize-wheels/{wheel.Id}/register",
            new RegisterPrizeWheelPlayerRequest("Otro", "+1 809 555 0101", null, true));
        dup.StatusCode.ShouldBe(HttpStatusCode.Conflict);

        await client.PostAsJsonAsync($"/v1/prize-wheels/{wheel.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), player!.TurnCode));

        var csv = await client.GetStringAsync($"/v1/prize-wheels/{wheel.Id}/spins/export.csv");
        csv.ShouldContain("'=CMD|");
    }

    [Fact]
    public async Task Create_WithoutNoneSegment_Returns400_AndDeletedEventHidesWheel()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        var badReq = new SavePrizeWheelRequest(
            "Sin casilla none",
            PrizeWheelParticipationModes.PublicQueue,
            1, 1, 0, 0, 0,
            [
                new(null, "TV", PrizeWheelCategories.Strong, 1, 1, null),
                new(null, "Termo", PrizeWheelCategories.Promo, 1, 1, null),
            ]);
        var badResp = await client.PostAsJsonAsync($"/v1/events/{eventId}/prize-wheels", badReq);
        badResp.StatusCode.ShouldBe(HttpStatusCode.BadRequest);

        var wheel = await (await client.PostAsJsonAsync($"/v1/events/{eventId}/prize-wheels", BuildRequest()))
            .Content.ReadFromJsonAsync<PrizeWheel>();

        // Soft-delete del evento oculta la ruleta.
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
            var ev = await db.Events.IgnoreQueryFilters().FirstAsync(e => e.Id == eventId);
            ev.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync();
        }

        var getDeleted = await client.GetAsync($"/v1/prize-wheels/{wheel!.Id}");
        getDeleted.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    private static SavePrizeWheelRequest WithStrongWindow(
        DateTimeOffset? from, DateTimeOffset? to, int qStrong, int qNone, string? terms = null)
    {
        var req = BuildRequest(qStrong: qStrong, qPromo: 0, qRetry: 0, qNone: qNone, strongStock: 2);
        var segments = req.Segments.ToList();
        segments[0] = segments[0] with { AvailableFrom = from, AvailableTo = to };
        return req with { Segments = segments, TermsText = terms };
    }

    [Fact]
    public async Task TermsText_IsSaved_AndShownInPublicInfo()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        var req = BuildRequest(mode: PrizeWheelParticipationModes.PublicRegistration) with { TermsText = "  Bases propias  " };
        var wheel = await (await client.PostAsJsonAsync($"/v1/events/{eventId}/prize-wheels", req))
            .Content.ReadFromJsonAsync<PrizeWheel>();
        wheel!.TermsText.ShouldBe("Bases propias");

        var anon = _factory.CreateClient();
        anon.DefaultRequestHeaders.Add("X-Test-Anonymous", "true");
        var info = await anon.GetFromJsonAsync<PrizeWheelPublicInfo>($"/v1/prize-wheels/{wheel.Id}/public-info");
        info!.TermsText.ShouldBe("Bases propias");

        var tooLong = req with { TermsText = new string('x', 2001) };
        (await client.PostAsJsonAsync($"/v1/events/{eventId}/prize-wheels", tooLong)).StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Window_EndingBeforeItStarts_Returns400()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();

        var now = DateTimeOffset.UtcNow;
        var resp = await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels",
            WithStrongWindow(now.AddHours(2), now.AddHours(1), qStrong: 1, qNone: 1));

        resp.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await resp.Content.ReadFromJsonAsync<JsonDocument>())!.RootElement.GetProperty("code").GetString().ShouldBe("WHEEL_INVALID_CONFIG");
    }

    [Fact]
    public async Task ClosedWindow_NeverGivesTheStrongPrize_AndOpenWindowDoes()
    {
        await EnablePrizeWheelSwitchAsync();
        var eventId = await SeedEventAsync();
        var client = CreateClient();
        var now = DateTimeOffset.UtcNow;

        var closed = await (await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels", WithStrongWindow(now.AddHours(2), null, qStrong: 1, qNone: 3)))
            .Content.ReadFromJsonAsync<PrizeWheel>();
        await client.PostAsync($"/v1/prize-wheels/{closed!.Id}/open", null);
        for (var i = 0; i < 5; i++)
        {
            var spin = await (await client.PostAsJsonAsync(
                $"/v1/prize-wheels/{closed.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), null)))
                .Content.ReadFromJsonAsync<PrizeWheelSpin>();
            spin!.Category.ShouldBe(PrizeWheelCategories.None);
        }
        (await client.GetFromJsonAsync<PrizeWheel>($"/v1/prize-wheels/{closed.Id}"))!
            .BatchProgress.BatchNumber.ShouldBe(1);

        var open = await (await client.PostAsJsonAsync(
            $"/v1/events/{eventId}/prize-wheels", WithStrongWindow(now.AddHours(-1), now.AddHours(1), qStrong: 1, qNone: 0)))
            .Content.ReadFromJsonAsync<PrizeWheel>();
        await client.PostAsync($"/v1/prize-wheels/{open!.Id}/open", null);
        var won = await (await client.PostAsJsonAsync(
            $"/v1/prize-wheels/{open.Id}/spin", new SpinPrizeWheelRequest(Guid.NewGuid(), null)))
            .Content.ReadFromJsonAsync<PrizeWheelSpin>();
        won!.Category.ShouldBe(PrizeWheelCategories.Strong);
    }
}
