using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using Shouldly;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Core.Vendors;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.EventEndpoints;

namespace Sorteo360.Events.Tests.Integration.EventEndpoints;

/// <summary>
/// Pruebas de integración de proveedores: alta, portal anónimo, carga de foto y documento
/// (validando <c>FindVendorFileAsync</c> y aislamiento entre proveedores), aprobación y acceso en puerta.
/// </summary>
public sealed class VendorEndpointsTests : IClassFixture<EventsApiDbFactory>
{
    // PNG válido mínimo (firma + IHDR + IDAT + IEND)
    private static readonly byte[] MinimalPng =
    [
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
        0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
        0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
        0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
        0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
        0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
        0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
        0x42, 0x60, 0x82
    ];

    private static readonly byte[] MinimalPdf = Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

    private readonly HttpClient _client;

    public VendorEndpointsTests(EventsApiDbFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task VendorPortal_FullFlowWithPhotoDocumentIsolationAndDoorAccess()
    {
        var eventId = await CreateEventAsync();

        // 1. Organizador crea dos proveedores
        var vendorA = await CreateVendorAsync(eventId, "Sonido Caribe");
        var vendorB = await CreateVendorAsync(eventId, "Catering Norte");

        // 2. Portal anónimo consulta su ficha
        using (var viewReq = AnonymousRequest(HttpMethod.Get, $"v1/vendor-portal/{vendorA.PortalToken}"))
        {
            var viewRes = await _client.SendAsync(viewReq);
            viewRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            var portal = await viewRes.Content.ReadFromJsonAsync<VendorPortalResponse>();
            portal.ShouldNotBeNull();
            portal.VendorName.ShouldBe("Sonido Caribe");
            portal.Editable.ShouldBeTrue();
            // El enlace es la credencial: ni el navegador ni un proxy deben guardar la respuesta.
            viewRes.Headers.CacheControl.ShouldNotBeNull().NoStore.ShouldBeTrue();
        }

        // 3. Portal guarda personal y envía para aprobación
        Guid staffId;
        string credentialCode;
        using (var saveReq = AnonymousRequest(HttpMethod.Put, $"v1/vendor-portal/{vendorA.PortalToken}/staff"))
        {
            saveReq.Content = JsonContent.Create(new VendorPortalSaveRequest(
                Staff: [new VendorStaffInput("Luis Técnico", "001-9876543-2", "Sonidista", "809-555-0202", "A123456")],
                Submit: true));
            var saveRes = await _client.SendAsync(saveReq);
            saveRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            var portal = await saveRes.Content.ReadFromJsonAsync<VendorPortalResponse>();
            portal.ShouldNotBeNull();
            var person = portal.Staff.ShouldHaveSingleItem();
            staffId = person.Id;
            credentialCode = person.CredentialCode;
        }

        // 4. Portal sube foto del personal y la descarga por su enlace anónimo
        string photoUrl;
        using (var photoReq = AnonymousRequest(HttpMethod.Post, $"v1/vendor-portal/{vendorA.PortalToken}/staff/{staffId}/photo"))
        {
            var form = new MultipartFormDataContent();
            var fileContent = new ByteArrayContent(MinimalPng);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(fileContent, "file", "foto.png");
            photoReq.Content = form;

            var photoRes = await _client.SendAsync(photoReq);
            photoRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            var updatedStaff = await photoRes.Content.ReadFromJsonAsync<VendorStaffResponse>();
            updatedStaff.ShouldNotBeNull();
            updatedStaff.PhotoUrl.ShouldNotBeNullOrWhiteSpace();
            photoUrl = updatedStaff.PhotoUrl!.TrimStart('/');
        }

        using (var getPhotoReq = AnonymousRequest(HttpMethod.Get, photoUrl))
        {
            var getPhotoRes = await _client.SendAsync(getPhotoReq);
            getPhotoRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            getPhotoRes.Headers.GetValues("X-Content-Type-Options").ShouldContain("nosniff");
            var bytes = await getPhotoRes.Content.ReadAsByteArrayAsync();
            bytes.ShouldBe(MinimalPng);
        }

        // 5. Portal sube un documento PDF y lo descarga; otro proveedor no puede leerlo (aislamiento FindVendorFileAsync)
        string docUrl;
        using (var docReq = AnonymousRequest(HttpMethod.Post, $"v1/vendor-portal/{vendorA.PortalToken}/documents"))
        {
            var form = new MultipartFormDataContent();
            var fileContent = new ByteArrayContent(MinimalPdf);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
            form.Add(fileContent, "file", "seguro.pdf");
            form.Add(new StringContent("Póliza de seguro"), "name");
            form.Add(new StringContent("2027-06-30"), "expiresOn");
            docReq.Content = form;

            var docRes = await _client.SendAsync(docReq);
            docRes.StatusCode.ShouldBe(HttpStatusCode.Created);
            var doc = await docRes.Content.ReadFromJsonAsync<VendorDocumentResponse>();
            doc.ShouldNotBeNull();
            doc.Name.ShouldBe("Póliza de seguro");
            doc.ExpiresOn.ShouldBe(new DateOnly(2027, 6, 30));
            docUrl = doc.Url.TrimStart('/');
        }

        using (var getDocReq = AnonymousRequest(HttpMethod.Get, docUrl))
        {
            var getDocRes = await _client.SendAsync(getDocReq);
            getDocRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            (await getDocRes.Content.ReadAsByteArrayAsync()).ShouldBe(MinimalPdf);
        }

        var docFileId = docUrl.Split('/').Last();
        using (var crossVendorReq = AnonymousRequest(HttpMethod.Get, $"v1/vendor-portal/{vendorB.PortalToken}/files/{docFileId}"))
        {
            var crossVendorRes = await _client.SendAsync(crossVendorReq);
            crossVendorRes.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        }

        // 6. Organizador aprueba al proveedor y la puerta registra entrada
        var approveRes = await _client.PostAsJsonAsync(
            $"v1/events/{eventId}/vendors/{vendorA.Vendor.Id}/decision",
            new VendorDecisionRequest(VendorStatus.Approved, null));
        approveRes.StatusCode.ShouldBe(HttpStatusCode.OK);

        using (var accessReq = new HttpRequestMessage(HttpMethod.Post, $"v1/events/{eventId}/vendor-access"))
        {
            accessReq.Headers.Add(TestAuthHandler.RolesHeader, TestAuthHandler.DoorStaffRoles);
            accessReq.Content = JsonContent.Create(new VendorAccessRequest(credentialCode, null, null, null, null));

            var accessRes = await _client.SendAsync(accessReq);
            accessRes.StatusCode.ShouldBe(HttpStatusCode.OK);
            var access = await accessRes.Content.ReadFromJsonAsync<VendorAccessResponse>();
            access.ShouldNotBeNull();
            access.Result.ShouldBe(VendorAccessResult.Allowed);
            access.Direction.ShouldBe(VendorDirection.In);
        }

        var inside = await _client.GetFromJsonAsync<List<VendorInsideRow>>($"v1/events/{eventId}/vendors/inside");
        inside.ShouldNotBeNull();
        inside.ShouldHaveSingleItem().People.ShouldContain("Luis Técnico");
    }

    private static HttpRequestMessage AnonymousRequest(HttpMethod method, string url)
    {
        var req = new HttpRequestMessage(method, url);
        req.Headers.Add(TestAuthHandler.AnonymousHeader, "true");
        return req;
    }

    private async Task<VendorCreatedResponse> CreateVendorAsync(Guid eventId, string name)
    {
        // Sin una franja en curso la puerta niega la entrada.
        var windowRes = await _client.PostAsJsonAsync($"v1/events/{eventId}/vendors/windows", new VendorWindowRequest(
            "Montaje", DateTimeOffset.UtcNow.AddHours(-1), DateTimeOffset.UtcNow.AddHours(1), null));
        windowRes.StatusCode.ShouldBe(HttpStatusCode.Created);
        var window = await windowRes.Content.ReadFromJsonAsync<VendorWindowResponse>();

        var res = await _client.PostAsJsonAsync($"v1/events/{eventId}/vendors", new VendorInput(
            Name: name,
            TaxId: "101-12345-6",
            ServiceType: "Audio",
            ContactName: "Contacto Test",
            ContactPhone: "809-555-0000",
            ContactEmail: "contacto@proveedor.example",
            Notes: null,
            MaxStaff: 5,
            RegistrationDeadline: null,
            WindowIds: [window!.Id]));
        res.StatusCode.ShouldBe(HttpStatusCode.Created);
        var created = await res.Content.ReadFromJsonAsync<VendorCreatedResponse>();
        created.ShouldNotBeNull();
        return created;
    }

    private async Task<Guid> CreateEventAsync()
    {
        var res = await _client.PostAsJsonAsync("v1/events", new CreateEventRequest
        {
            Type = EventType.Conference,
            Name = $"Evento Proveedores {Guid.NewGuid():N}",
            StartDate = new DateOnly(2026, 12, 10),
            EndDate = new DateOnly(2026, 12, 11),
            Modules = [EventModule.Access, EventModule.Vendors],
        });
        res.StatusCode.ShouldBe(HttpStatusCode.Created);
        using var json = System.Text.Json.JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        return json.RootElement.GetGuid();
    }
}
