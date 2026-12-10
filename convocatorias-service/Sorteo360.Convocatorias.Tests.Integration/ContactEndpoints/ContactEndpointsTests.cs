using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Convocatorias.Core.Contacts;
using Sorteo360.Convocatorias.Infrastructure.Crm;
using Sorteo360.Convocatorias.Tests.Integration.CampaignEndpoints;
using Sorteo360.Convocatorias.Tests.Integration.Infrastructure;
using Sorteo360.Convocatorias.Web.ContactEndpoints;

namespace Sorteo360.Convocatorias.Tests.Integration.ContactEndpoints;

/// <summary>La aplicación sin CRM externo: el directorio es el módulo Contactos.</summary>
public sealed class ContactBookApiFactory : ConvocatoriasApiDbFactory
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseSetting("Services:Crm:BaseUrl", "");
    }

}

public sealed class ContactEndpointsTests(ContactBookApiFactory factory) : IClassFixture<ContactBookApiFactory>
{
    private const string Route = "v1/convocatorias/contacts";

    private HttpClient ClientOf(Guid account)
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.AccountHeader, account.ToString());
        return client;
    }

    private static async Task<ContactImportResult> ImportAsync(HttpClient client, params ContactInput[] contacts)
    {
        var response = await client.PostAsJsonAsync($"{Route}/import", new ImportContactsRequest(contacts));
        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<ContactImportResult>())!;
    }

    private static async Task<IReadOnlyList<ContactResult>> ListAsync(HttpClient client, string query = "") =>
        (await client.GetFromJsonAsync<ContactListResult>($"{Route}{query}"))!.Items;

    [Fact]
    public async Task Import_UpsertsByEmailAndKeepsEachAccountApart()
    {
        var mine = ClientOf(Guid.NewGuid());
        var other = ClientOf(Guid.NewGuid());

        var first = await ImportAsync(
            mine,
            new ContactInput("Ana", "Pérez", "Ana@Agencia.com", "809-555-0001", "Agencia"),
            new ContactInput("Sin", "Correo", null, null, null),
            new ContactInput("Mal", "Correo", "no-es-correo", null, null));
        first.ShouldBe(new ContactImportResult(1, 0, 2));

        var second = await ImportAsync(mine, new ContactInput("Ana María", "Pérez", "ana@agencia.com", null, null));
        second.ShouldBe(new ContactImportResult(0, 1, 0));

        var ana = (await ListAsync(mine, "?search=agencia")).ShouldHaveSingleItem();
        ana.Email.ShouldBe("ana@agencia.com");
        ana.FirstName.ShouldBe("Ana María");
        ana.Phone.ShouldBe("809-555-0001");

        (await ListAsync(other)).ShouldBeEmpty();
        (await other.DeleteAsync($"{Route}/{ana.Id}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await other.PatchAsJsonAsync($"{Route}/{ana.Id}", new UpdateContactRequest(true)))
            .StatusCode.ShouldBe(HttpStatusCode.NotFound);

        // Sin cuenta no se ve nada.
        (await ListAsync(factory.CreateClient())).ShouldBeEmpty();
    }

    [Fact]
    public async Task OptedOutContact_IsNeverDeletedNorRevivedByAnImport()
    {
        var client = ClientOf(Guid.NewGuid());
        await ImportAsync(client, new ContactInput("Beto", "Báez", "beto@agencia.com", null, null));
        var beto = (await ListAsync(client)).Single();

        await using (var scope = factory.Services.CreateAsyncScope())
        {
            // La baja llega del portal anónimo: sin cuenta, solo con el id.
            var book = scope.ServiceProvider.GetRequiredService<ContactBook>();
            (await book.OptOutContactAsync(beto.Id, new CrmOptOutRequest("test"), default)).ShouldBe(CrmOptOutOutcome.Pushed);
        }

        await ImportAsync(client, new ContactInput("Beto", "Báez", "beto@agencia.com", null, null));

        (await ListAsync(client)).Single().SuppressionReason.ShouldBe("opted_out");
        (await client.DeleteAsync($"{Route}/{beto.Id}")).StatusCode.ShouldBe(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Campaign_LaunchesToContactsAndLeavesOutDoNotInvite()
    {
        var client = ClientOf(Guid.NewGuid());
        await ImportAsync(
            client,
            new ContactInput("Ana", "Pérez", "ana@agencia.com", null, null),
            new ContactInput("Luis", "Gómez", "luis@agencia.com", null, null));
        var contacts = await ListAsync(client);
        var luis = contacts.Single(c => c.FirstName == "Luis");
        (await client.PatchAsJsonAsync($"{Route}/{luis.Id}", new UpdateContactRequest(true)))
            .StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var created = await client.PostAsJsonAsync(
            CampaignTestClient.Route,
            new { templateKey = "direct_message", language = "es", subject = "Aviso", message = "Hola" });
        created.StatusCode.ShouldBe(HttpStatusCode.Created, await created.Content.ReadAsStringAsync());
        var campaignId = (await created.Content.ReadFromJsonAsync<IdOnly>())!.Id;

        var selected = await client.PostAsJsonAsync(
            $"{CampaignTestClient.Route}/{campaignId}/recipients/select",
            new { contactIds = contacts.Select(c => c.Id) });
        selected.StatusCode.ShouldBe(HttpStatusCode.OK, await selected.Content.ReadAsStringAsync());

        var launch = await CampaignTestClient.LaunchAsync(client, campaignId, new { expectedRecipientCount = 1 });

        launch.StatusCode.ShouldBe(HttpStatusCode.Accepted, await launch.Content.ReadAsStringAsync());
    }

    private sealed record IdOnly(Guid Id);
}
