using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Invoices;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Web.InvoiceEndpoints;

namespace Sorteo360.Events.Tests.Integration.Security;

/// <summary>Sorteo por facturas (S4): envío público, revisión, boletos y aislamiento entre cuentas.</summary>
public sealed class InvoiceEndpointsTests : IClassFixture<EventsApiDbFactory>
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D, 0x49, 0x48, 0x44, 0x52];

    private readonly EventsApiDbFactory _factory;

    public InvoiceEndpointsTests(EventsApiDbFactory factory) => _factory = factory;

    [Fact]
    public async Task SubmitReviewAndGrantTickets_OnlyOncePerNcf_AndOnlyForTheOwner()
    {
        var console = await SetUpAsync();
        var other = await SetUpAsync();
        var eventId = await CreateEventAsync(console);
        var visitor = _factory.CreateClient();
        visitor.DefaultRequestHeaders.Add(TestAuthHandler.AnonymousHeader, "true");

        (await visitor.GetAsync($"/v1/invoice-promos/{eventId}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);

        (await console.PutAsJsonAsync($"/v1/events/{eventId}/entry-rule", new EntryRule(1000m, null, null, null)))
            .StatusCode.ShouldBe(HttpStatusCode.OK);
        var now = DateTimeOffset.UtcNow;
        var saved = await console.PutAsJsonAsync(
            $"/v1/events/{eventId}/invoice-promo",
            new InvoicePromo(now.AddDays(-1), now.AddDays(30), "Bases.", DailyFlagThreshold: 5, HighAmountFlag: 4000m));
        saved.StatusCode.ShouldBe(HttpStatusCode.OK, await saved.Content.ReadAsStringAsync());

        // Un archivo que no es imagen ni PDF no entra.
        (await SubmitAsync(visitor, eventId, "B0100000001", 4850m, "texto"u8.ToArray())).StatusCode
            .ShouldBe(HttpStatusCode.BadRequest);

        var first = await SubmitAsync(visitor, eventId, "B0100000001", 4850m, Png);
        first.StatusCode.ShouldBe(HttpStatusCode.OK, await first.Content.ReadAsStringAsync());
        var code = (await first.Content.ReadFromJsonAsync<InvoiceSubmittedResponse>())!.TrackingCode;
        var repeated = await SubmitAsync(visitor, eventId, "b0100000001", 4850m, Png);
        repeated.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await repeated.Content.ReadAsStringAsync()).ShouldContain("INVOICE_DUPLICATE");

        var queue = (await console.GetFromJsonAsync<InvoiceQueue>($"/v1/events/{eventId}/invoices"))!;
        queue.Pending.ShouldBe(1);
        queue.Suspicious.ShouldBe(1);
        var invoice = queue.Items.ShouldHaveSingleItem();
        invoice.Flags.ShouldBe([InvoiceFlags.HighAmount]);

        // Otra cuenta no ve la cola, ni la foto, ni puede aprobar.
        (await other.GetAsync($"/v1/events/{eventId}/invoices")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await other.GetAsync($"/v1/events/{eventId}/invoices/{invoice.Id}/file")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        var approval = new ApproveInvoiceRequest("B0100000001", 4850m);
        (await other.PostAsJsonAsync($"/v1/events/{eventId}/invoices/{invoice.Id}/approve", approval))
            .StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await visitor.GetAsync($"/v1/events/{eventId}/invoices")).StatusCode.ShouldBe(HttpStatusCode.Unauthorized);

        var file = await console.GetAsync($"/v1/events/{eventId}/invoices/{invoice.Id}/file");
        file.StatusCode.ShouldBe(HttpStatusCode.OK, await file.Content.ReadAsStringAsync());
        (await file.Content.ReadAsByteArrayAsync()).ShouldBe(Png);

        var approved = await console.PostAsJsonAsync($"/v1/events/{eventId}/invoices/{invoice.Id}/approve", approval);
        approved.StatusCode.ShouldBe(HttpStatusCode.OK, await approved.Content.ReadAsStringAsync());
        (await approved.Content.ReadFromJsonAsync<ApproveInvoiceResponse>())!.Tickets.ShouldBe(4);
        (await console.PostAsJsonAsync($"/v1/events/{eventId}/invoices/{invoice.Id}/approve", approval))
            .StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await TicketsAsync(eventId)).ShouldBe([4]);

        var status = (await visitor.GetFromJsonAsync<InvoiceStatusView>($"/v1/invoice-promos/{eventId}/submissions/{code}"))!;
        status.Status.ShouldBe(InvoiceStatus.Approved);
        status.Tickets.ShouldBe(4);
        status.TicketNumber.ShouldNotBeNull();

        // Rechazada se puede volver a enviar.
        (await SubmitAsync(visitor, eventId, "B0100000002", 900m, Png)).StatusCode.ShouldBe(HttpStatusCode.OK);
        var pending = (await console.GetFromJsonAsync<InvoiceQueue>($"/v1/events/{eventId}/invoices"))!.Items.ShouldHaveSingleItem();
        (await console.PostAsJsonAsync($"/v1/events/{eventId}/invoices/{pending.Id}/reject", new RejectInvoiceRequest("Foto ilegible")))
            .StatusCode.ShouldBe(HttpStatusCode.NoContent);
        (await SubmitAsync(visitor, eventId, "B0100000002", 900m, Png)).StatusCode.ShouldBe(HttpStatusCode.OK);
        // La foto rechazada ya no se sirve.
        (await console.GetAsync($"/v1/events/{eventId}/invoices/{pending.Id}/file")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task SameCedulaUnderAnotherName_IsFlagged_AndNeedsConfirmation()
    {
        var console = await SetUpAsync();
        var (eventId, visitor) = await OpenPromoAsync(console);

        (await SubmitAsync(visitor, eventId, "B0100000001", 1000m, Png, "Otra Persona", "otra@cliente.com"))
            .StatusCode.ShouldBe(HttpStatusCode.OK);
        var squatter = (await console.GetFromJsonAsync<InvoiceQueue>($"/v1/events/{eventId}/invoices"))!.Items.ShouldHaveSingleItem();
        (await console.PostAsJsonAsync($"/v1/events/{eventId}/invoices/{squatter.Id}/approve",
            new ApproveInvoiceRequest("B0100000001", 1000m))).StatusCode.ShouldBe(HttpStatusCode.OK);

        (await SubmitAsync(visitor, eventId, "B0100000002", 1000m, Png)).StatusCode.ShouldBe(HttpStatusCode.OK);
        var real = (await console.GetFromJsonAsync<InvoiceQueue>($"/v1/events/{eventId}/invoices"))!.Items.ShouldHaveSingleItem();
        real.Flags.ShouldBe([InvoiceFlags.HolderMismatch]);

        var refused = await console.PostAsJsonAsync($"/v1/events/{eventId}/invoices/{real.Id}/approve",
            new ApproveInvoiceRequest("B0100000002", 1000m));
        refused.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await refused.Content.ReadAsStringAsync()).ShouldContain("INVOICE_HOLDER_MISMATCH");
        (await TicketsAsync(eventId)).ShouldBe([1]);

        (await console.PostAsJsonAsync($"/v1/events/{eventId}/invoices/{real.Id}/approve",
            new ApproveInvoiceRequest("B0100000002", 1000m, ConfirmHolder: true))).StatusCode.ShouldBe(HttpStatusCode.OK);
        (await TicketsAsync(eventId)).ShouldBe([2]);
    }

    [Fact]
    public async Task FullReviewQueue_RefusesNewInvoices()
    {
        var console = await SetUpAsync();
        var (eventId, visitor) = await OpenPromoAsync(console);
        (await SubmitAsync(visitor, eventId, "B0100000001", 1000m, Png)).StatusCode.ShouldBe(HttpStatusCode.OK);

        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
            await db.Database.ExecuteSqlAsync($"""
                INSERT INTO events.invoice_submission
                    (id, event_id, tracking_code, ncf, amount, full_name, cedula, phone, email, status, tickets, file_id, created_at)
                SELECT gen_random_uuid(), event_id, 'T' || g, 'B02' || lpad(g::text, 8, '0'), amount, full_name, cedula, phone, email, status, tickets, file_id, created_at
                FROM events.invoice_submission, generate_series(1, {InvoiceRules.MaxPendingPerEvent - 1}) g
                WHERE event_id = {eventId}
                """);
        }

        var refused = await SubmitAsync(visitor, eventId, "B0100000002", 1000m, Png);
        refused.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await refused.Content.ReadAsStringAsync()).ShouldContain("INVOICE_QUEUE_FULL");
    }

    private async Task<(Guid EventId, HttpClient Visitor)> OpenPromoAsync(HttpClient console)
    {
        var eventId = await CreateEventAsync(console);
        (await console.PutAsJsonAsync($"/v1/events/{eventId}/entry-rule", new EntryRule(1000m, null, null, null)))
            .StatusCode.ShouldBe(HttpStatusCode.OK);
        var now = DateTimeOffset.UtcNow;
        (await console.PutAsJsonAsync($"/v1/events/{eventId}/invoice-promo",
            new InvoicePromo(now.AddDays(-1), now.AddDays(30), "Bases."))).StatusCode.ShouldBe(HttpStatusCode.OK);
        var visitor = _factory.CreateClient();
        visitor.DefaultRequestHeaders.Add(TestAuthHandler.AnonymousHeader, "true");
        return (eventId, visitor);
    }

    private static async Task<HttpResponseMessage> SubmitAsync(
        HttpClient visitor, Guid eventId, string ncf, decimal amount, byte[] bytes,
        string name = "María Pérez", string email = "maria@cliente.com")
    {
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        using var form = new MultipartFormDataContent
        {
            { file, "file", "factura.png" },
            { new StringContent(ncf), "ncf" },
            { new StringContent(amount.ToString(CultureInfo.InvariantCulture)), "amount" },
            { new StringContent(name), "fullName" },
            { new StringContent("001-1234567-8"), "cedula" },
            { new StringContent("809-555-0101"), "phone" },
            { new StringContent(email), "email" },
            { new StringContent("true"), "consentAccepted" },
        };
        return await visitor.PostAsync($"/v1/invoice-promos/{eventId}/submissions", form);
    }

    private async Task<HttpClient> SetUpAsync()
    {
        using var admin = _factory.CreateClient();
        foreach (var key in new[] { FeatureSwitchSetting.WeightedTicketsKey, FeatureSwitchSetting.InvoicePortalKey })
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
        return console;
    }

    private static async Task<Guid> CreateEventAsync(HttpClient console)
    {
        var response = await console.PostAsJsonAsync("/v1/events", new
        {
            type = "Corporate",
            name = "Promo facturas",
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
