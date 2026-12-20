using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Vendors;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.Files;
using Sorteo360.Platform.GlobalEndpoints;
using Microsoft.Net.Http.Headers;

namespace Sorteo360.Events.Web.EventEndpoints;

/// <summary>
/// Proveedores del evento: el organizador los da de alta, aprueba a su personal y define sus
/// franjas (<c>raffles:write</c>); la puerta registra entradas y salidas (<c>check-in:write</c>);
/// el proveedor llena su lista en el portal, sin cuenta, con el enlace que recibió
/// (<c>/v1/vendor-portal/{token}</c>, anónimo y con límite de peticiones).
/// </summary>
public sealed class VendorEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var org = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/vendors")
            .WithApiVersionSet(versionSet)
            .WithTags("Vendors")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        org.MapGet("", List).MapToApiVersion(1).WithName("ListEventVendors")
            .WithSummary("Lista los proveedores del evento con su personal aprobado y quién está adentro.")
            .Produces<IReadOnlyList<VendorResponse>>();
        org.MapPost("", Create).MapToApiVersion(1).WithName("CreateEventVendor")
            .WithSummary("Da de alta un proveedor; devuelve el enlace de su portal (solo esta vez) y, con sendEmail=true, lo manda al contacto.")
            .Produces<VendorCreatedResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest);
        org.MapPut("{vendorId:guid}", Update).MapToApiVersion(1).WithName("UpdateEventVendor")
            .WithSummary("Edita el proveedor: contacto, máximo de personas, fecha límite y franjas.")
            .Produces<VendorResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest);
        org.MapDelete("{vendorId:guid}", Delete).MapToApiVersion(1).WithName("DeleteEventVendor")
            .WithSummary("Borra el proveedor con su personal y sus accesos.")
            .Produces(StatusCodes.Status204NoContent);
        org.MapPost("{vendorId:guid}/portal-link", RegenerateLink).MapToApiVersion(1).WithName("RegenerateVendorPortalLink")
            .WithSummary("Genera un enlace nuevo para el portal (el anterior deja de servir); con sendEmail=true lo manda al contacto.")
            .Produces<VendorLinkResponse>();
        org.MapPost("{vendorId:guid}/decision", Decide).MapToApiVersion(1).WithName("DecideEventVendor")
            .WithSummary("Aprueba o rechaza al proveedor; aprobarlo aprueba a su personal pendiente.")
            .Produces<VendorResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest);
        org.MapGet("{vendorId:guid}/staff", Staff).MapToApiVersion(1).WithName("ListVendorStaff")
            .WithSummary("El personal del proveedor con su estado y su credencial.")
            .Produces<IReadOnlyList<VendorStaffResponse>>();
        org.MapPost("{vendorId:guid}/staff/{staffId:guid}/decision", DecideStaff).MapToApiVersion(1).WithName("DecideVendorStaff")
            .WithSummary("Aprueba, rechaza o revoca a una persona del proveedor, con nota.")
            .Produces<VendorStaffResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest);
        org.MapPut("{vendorId:guid}/staff/{staffId:guid}/windows", SetStaffWindows).MapToApiVersion(1).WithName("SetVendorStaffWindows")
            .WithSummary("Cambia las franjas de una persona; sin ninguna, usa las de su proveedor.")
            .Produces<VendorStaffResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest);
        org.MapPost("{vendorId:guid}/staff/{staffId:guid}/photo", SetPhoto).MapToApiVersion(1).WithName("SetVendorStaffPhoto")
            .WithSummary("Sube la foto de una persona del proveedor (JPG, PNG o WebP).")
            .DisableAntiforgery()
            .Produces<VendorStaffResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        org.MapDelete("{vendorId:guid}/staff/{staffId:guid}/photo", RemovePhoto).MapToApiVersion(1).WithName("RemoveVendorStaffPhoto")
            .WithSummary("Quita la foto de una persona del proveedor.")
            .Produces<VendorStaffResponse>();
        org.MapGet("{vendorId:guid}/documents", Documents).MapToApiVersion(1).WithName("ListVendorDocuments")
            .WithSummary("Los documentos del proveedor (seguro, permisos) con su vencimiento.")
            .Produces<IReadOnlyList<VendorDocumentResponse>>();
        org.MapPost("{vendorId:guid}/documents", AddDocument).MapToApiVersion(1).WithName("AddVendorDocument")
            .WithSummary("Sube un documento del proveedor (PDF o imagen), con nombre y vencimiento opcional.")
            .DisableAntiforgery()
            .Produces<VendorDocumentResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        org.MapDelete("{vendorId:guid}/documents/{documentId:guid}", DeleteDocument).MapToApiVersion(1).WithName("DeleteVendorDocument")
            .WithSummary("Borra un documento del proveedor.")
            .Produces(StatusCodes.Status204NoContent);
        org.MapGet("windows", Windows).MapToApiVersion(1).WithName("ListVendorWindows")
            .WithSummary("Las franjas de acceso de proveedores del evento.")
            .Produces<IReadOnlyList<VendorWindowResponse>>();
        org.MapPost("windows", AddWindow).MapToApiVersion(1).WithName("CreateVendorWindow")
            .WithSummary("Crea una franja (Montaje, Evento, Desmontaje) con sus puertas; sin puertas, todas.")
            .Produces<VendorWindowResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest);
        org.MapDelete("windows/{windowId:guid}", DeleteWindow).MapToApiVersion(1).WithName("DeleteVendorWindow")
            .WithSummary("Borra una franja.")
            .Produces(StatusCodes.Status204NoContent);
        org.MapGet("access-log", Log).MapToApiVersion(1).WithName("ListVendorAccessLog")
            .WithSummary("El historial de entradas y salidas de proveedores (los 5000 más recientes).")
            .Produces<IReadOnlyList<VendorAccessEntry>>();
        org.MapGet("inside", Inside).MapToApiVersion(1).WithName("ListVendorsInside")
            .WithSummary("Quién del personal de proveedores está adentro ahora.")
            .Produces<IReadOnlyList<VendorInsideRow>>();

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/vendor-access", Access)
            .WithApiVersionSet(versionSet)
            .MapToApiVersion(1)
            .WithTags("Vendors")
            .WithName("RegisterVendorAccess")
            .WithSummary("La puerta lee la credencial V-… (o el ID) y registra entrada o salida.")
            .WithDescription("Sin dirección alterna según el último registro. La entrada revisa estado, franja y puerta; force con nota deja pasar y queda como override.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.CheckInWrite, AuthorizationPolicies.RafflesWrite))
            .Produces<VendorAccessResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        var portal = app.MapGroup("v{version:apiVersion}/vendor-portal/{token}")
            .WithApiVersionSet(versionSet)
            .WithTags("Vendors")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.VendorPortal)
            // La ficha trae cédulas y teléfonos: ni el navegador ni un proxy la guardan. Los archivos
            // (PortalFile) fijan su propia caché más abajo, que pisa a esta.
            .AddEndpointFilter(async (ctx, next) =>
            {
                ctx.HttpContext.Response.Headers.CacheControl = "no-store";
                return await next(ctx);
            })
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        portal.MapGet("", PortalView).MapToApiVersion(1).WithName("GetVendorPortal")
            .WithSummary("El portal del proveedor: su ficha, su personal y sus franjas.")
            .Produces<VendorPortalResponse>();
        portal.MapPost("staff/{staffId:guid}/photo", PortalSetPhoto).MapToApiVersion(1).WithName("SetVendorPortalStaffPhoto")
            .WithSummary("El proveedor sube la foto de una persona de su lista.")
            .DisableAntiforgery()
            .Produces<VendorStaffResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest);
        portal.MapPost("documents", PortalAddDocument).MapToApiVersion(1).WithName("AddVendorPortalDocument")
            .WithSummary("El proveedor sube un documento (PDF o imagen) con su vencimiento.")
            .DisableAntiforgery()
            .Produces<VendorDocumentResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest);
        portal.MapDelete("documents/{documentId:guid}", PortalDeleteDocument).MapToApiVersion(1).WithName("DeleteVendorPortalDocument")
            .WithSummary("El proveedor borra uno de sus documentos.")
            .Produces(StatusCodes.Status204NoContent);
        portal.MapGet("files/{fileId:guid}", PortalFile).MapToApiVersion(1).WithName("GetVendorPortalFile")
            .WithSummary("Una foto o un documento del proveedor, para el portal sin sesión.")
            .Produces(StatusCodes.Status200OK);
        portal.MapPut("staff", PortalSave).MapToApiVersion(1).WithName("SaveVendorPortalStaff")
            .WithSummary("Guarda la lista del personal; con submit=true la envía para aprobación.")
            .Produces<VendorPortalResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> List([FromRoute] Guid eventId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.ListAsync(eventId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value.Select(VendorResponse.From).ToList());
    }

    private static async Task<IResult> Create(
        [FromRoute] Guid eventId, [FromBody] VendorInput body, [FromQuery] bool? sendEmail, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.CreateAsync(eventId, body, ct, sendEmail == true);
        return r.IsFailure
            ? r.Error.ToProblem()
            : Results.Created(
                $"/v1/events/{eventId}/vendors/{r.Value.Vendor.Id}",
                new VendorCreatedResponse(VendorResponse.From(new VendorWithCounts(r.Value.Vendor, 0, 0, 0)), r.Value.PortalToken, r.Value.Emailed));
    }

    private static async Task<IResult> Update(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromBody] VendorInput body, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.UpdateAsync(eventId, vendorId, body, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorResponse.From(new VendorWithCounts(r.Value, 0, 0, 0)));
    }

    private static async Task<IResult> Delete([FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.DeleteAsync(eventId, vendorId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> RegenerateLink(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromQuery] bool? sendEmail, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.RegenerateTokenAsync(eventId, vendorId, ct, sendEmail == true);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(new VendorLinkResponse(r.Value.PortalToken, r.Value.Emailed));
    }

    private static async Task<IResult> Decide(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromBody] VendorDecisionRequest body, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.DecideAsync(eventId, vendorId, body.Status, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorResponse.From(new VendorWithCounts(r.Value, 0, 0, 0)));
    }

    private static async Task<IResult> Staff([FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.ListStaffAsync(eventId, vendorId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value.Select(VendorStaffResponse.From).ToList());
    }

    private static async Task<IResult> DecideStaff(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromRoute] Guid staffId, [FromBody] VendorDecisionRequest body,
        [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.DecideStaffAsync(eventId, vendorId, staffId, body.Status, body.Note, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorStaffResponse.From(r.Value));
    }

    private static async Task<IResult> SetStaffWindows(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromRoute] Guid staffId, [FromBody] VendorStaffWindowsRequest body,
        [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.SetStaffWindowsAsync(eventId, vendorId, staffId, body.WindowIds, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorStaffResponse.From(r.Value));
    }

    private static async Task<IResult> Windows([FromRoute] Guid eventId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.ListWindowsAsync(eventId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value.Select(VendorWindowResponse.From).ToList());
    }

    private static async Task<IResult> AddWindow(
        [FromRoute] Guid eventId, [FromBody] VendorWindowRequest body, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.AddWindowAsync(eventId, body.Name, body.StartsAt, body.EndsAt, body.DoorIds, ct);
        return r.IsFailure
            ? r.Error.ToProblem()
            : Results.Created($"/v1/events/{eventId}/vendors/windows/{r.Value.Id}", VendorWindowResponse.From(r.Value));
    }

    private static async Task<IResult> DeleteWindow([FromRoute] Guid eventId, [FromRoute] Guid windowId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.DeleteWindowAsync(eventId, windowId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> Log([FromRoute] Guid eventId, [FromQuery] Guid? vendorId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.LogAsync(eventId, vendorId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value);
    }

    private static async Task<IResult> Inside([FromRoute] Guid eventId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.InsideAsync(eventId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value);
    }

    private static async Task<IResult> Access(
        [FromRoute] Guid eventId, [FromBody] VendorAccessRequest body, HttpContext http,
        [FromServices] VendorService s, [FromServices] ICurrentUser user, CancellationToken ct)
    {
        var r = await s.AccessAsync(
            eventId, body.Code, body.DoorId, body.Direction, body.Force ?? false, body.Note,
            user.Id, DoorEndpoints.OperatorName(http.User), ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorAccessResponse.From(r.Value));
    }

    /// <summary>El archivo del formulario, o el 400 de campo si no vino.</summary>
    private static (VendorUpload? Upload, IResult? Error) Upload(IFormFile? file)
    {
        var name = file is null ? null : Path.GetFileName(file.FileName);
        if (file is null || file.Length == 0 || string.IsNullOrWhiteSpace(name))
            return (null, Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["file"] = ["Se requiere un archivo no vacío, con nombre, en el campo 'file'."],
            }));
        return (new VendorUpload(
            file.OpenReadStream(), name,
            string.IsNullOrWhiteSpace(file.ContentType) ? FileSignatures.UndeclaredContentType : file.ContentType), null);
    }

    private static async Task<IResult> SetPhoto(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromRoute] Guid staffId, IFormFile? file,
        [FromServices] VendorService s, [FromServices] ICurrentUser user, CancellationToken ct)
    {
        var (upload, error) = Upload(file);
        if (upload is null)
            return error!;
        await using var content = upload.Content;
        var r = await s.SetStaffPhotoAsync(eventId, vendorId, staffId, upload, user.Id, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorStaffResponse.From(r.Value));
    }

    private static async Task<IResult> RemovePhoto(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromRoute] Guid staffId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.RemoveStaffPhotoAsync(eventId, vendorId, staffId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorStaffResponse.From(r.Value));
    }

    private static async Task<IResult> Documents(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.ListDocumentsAsync(eventId, vendorId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value.Select(d => VendorDocumentResponse.From(d, null)).ToList());
    }

    private static async Task<IResult> AddDocument(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, IFormFile? file, [FromForm] string? name, [FromForm] DateOnly? expiresOn,
        [FromServices] VendorService s, [FromServices] ICurrentUser user, CancellationToken ct)
    {
        var (upload, error) = Upload(file);
        if (upload is null)
            return error!;
        await using var content = upload.Content;
        var r = await s.AddDocumentAsync(eventId, vendorId, name, expiresOn, upload, user.Id, ct);
        return r.IsFailure
            ? r.Error.ToProblem()
            : Results.Created($"/v1/events/{eventId}/vendors/{vendorId}/documents/{r.Value.Id}", VendorDocumentResponse.From(r.Value, null));
    }

    private static async Task<IResult> DeleteDocument(
        [FromRoute] Guid eventId, [FromRoute] Guid vendorId, [FromRoute] Guid documentId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.DeleteDocumentAsync(eventId, vendorId, documentId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> PortalSetPhoto(
        [FromRoute] string token, [FromRoute] Guid staffId, IFormFile? file, [FromServices] VendorService s, CancellationToken ct)
    {
        var (upload, error) = Upload(file);
        if (upload is null)
            return error!;
        await using var content = upload.Content;
        var r = await s.PortalSetStaffPhotoAsync(token, staffId, upload, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorStaffResponse.ForPortal(r.Value, token));
    }

    private static async Task<IResult> PortalAddDocument(
        [FromRoute] string token, IFormFile? file, [FromForm] string? name, [FromForm] DateOnly? expiresOn,
        [FromServices] VendorService s, CancellationToken ct)
    {
        var (upload, error) = Upload(file);
        if (upload is null)
            return error!;
        await using var content = upload.Content;
        var r = await s.PortalAddDocumentAsync(token, name, expiresOn, upload, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Created((string?)null, VendorDocumentResponse.From(r.Value, token));
    }

    private static async Task<IResult> PortalDeleteDocument(
        [FromRoute] string token, [FromRoute] Guid documentId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.PortalDeleteDocumentAsync(token, documentId, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> PortalFile(
        HttpContext http, [FromRoute] string token, [FromRoute] Guid fileId, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.PortalFileAsync(token, fileId, ct);
        if (r.IsFailure)
            return r.Error.ToProblem();
        // Lo subió alguien de afuera: el navegador no debe adivinar su tipo ni ejecutarlo.
        http.Response.Headers.XContentTypeOptions = "nosniff";
        http.Response.Headers.CacheControl = "private, max-age=3600";
        var (file, content) = r.Value;
        return Results.Stream(content, file.ContentType, file.FileName,
            entityTag: new EntityTagHeaderValue($"\"{file.Checksum}\""), enableRangeProcessing: false);
    }

    private static async Task<IResult> PortalView([FromRoute] string token, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.PortalViewAsync(token, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorPortalResponse.From(r.Value, token));
    }

    private static async Task<IResult> PortalSave(
        [FromRoute] string token, [FromBody] VendorPortalSaveRequest body, [FromServices] VendorService s, CancellationToken ct)
    {
        var r = await s.PortalSaveAsync(token, body.Staff, body.Submit ?? false, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(VendorPortalResponse.From(r.Value, token));
    }
}

public sealed record VendorDecisionRequest(string? Status, string? Note);

public sealed record VendorStaffWindowsRequest(IReadOnlyList<Guid>? WindowIds);

public sealed record VendorWindowRequest(string? Name, DateTimeOffset StartsAt, DateTimeOffset EndsAt, IReadOnlyList<Guid>? DoorIds);

public sealed record VendorAccessRequest(string? Code, Guid? DoorId, string? Direction, bool? Force, string? Note);

public sealed record VendorPortalSaveRequest(IReadOnlyList<VendorStaffInput>? Staff, bool? Submit);

public sealed record VendorLinkResponse(string PortalToken, bool Emailed);

public sealed record VendorResponse(
    Guid Id,
    string Name,
    string? TaxId,
    string? ServiceType,
    string? ContactName,
    string? ContactPhone,
    string? ContactEmail,
    string? Notes,
    string Status,
    int MaxStaff,
    DateTimeOffset? RegistrationDeadline,
    DateTimeOffset? PortalLinkExpiresAt,
    IReadOnlyList<Guid> WindowIds,
    int Staff,
    int Approved,
    int Inside)
{
    public static VendorResponse From(VendorWithCounts c) => new(
        c.Vendor.Id, c.Vendor.Name, c.Vendor.TaxId, c.Vendor.ServiceType, c.Vendor.ContactName, c.Vendor.ContactPhone,
        c.Vendor.ContactEmail, c.Vendor.Notes, c.Vendor.Status, c.Vendor.MaxStaff, c.Vendor.RegistrationDeadline,
        c.Vendor.PortalTokenExpiresAt, c.Vendor.WindowIds, c.Staff, c.Approved, c.Inside);
}

public sealed record VendorCreatedResponse(VendorResponse Vendor, string PortalToken, bool Emailed);

public sealed record VendorStaffResponse(
    Guid Id, string FullName, string? IdNumber, string? Position, string? Phone, string? Plate, string Status, string CredentialCode, string? Note,
    IReadOnlyList<Guid>? WindowIds,
    string? PhotoUrl)
{
    public static VendorStaffResponse From(VendorStaff s) =>
        new(s.Id, s.FullName, s.IdNumber, s.Position, s.Phone, s.Plate, s.Status, s.CredentialCode, s.Note, s.WindowIds,
            s.PhotoFileId is { } f ? $"/v1/files/{f}/content" : null);

    /// <summary>En el portal la foto se sirve por el enlace del proveedor: allí no hay sesión.</summary>
    public static VendorStaffResponse ForPortal(VendorStaff s, string token) =>
        From(s) with { PhotoUrl = s.PhotoFileId is { } f ? VendorDocumentResponse.PortalUrl(token, f) : null };
}

public sealed record VendorWindowResponse(Guid Id, string Name, DateTimeOffset StartsAt, DateTimeOffset EndsAt, IReadOnlyList<Guid> DoorIds)
{
    public static VendorWindowResponse From(VendorWindow w) => new(w.Id, w.Name, w.StartsAt, w.EndsAt, w.DoorIds);
}

public sealed record VendorAccessResponse(
    string Result,
    string? Direction,
    VendorStaffResponse? Staff,
    string? VendorName,
    string? WindowName,
    string Message,
    Guid? EntryId,
    IReadOnlyList<VendorWindowResponse> Windows)
{
    public static VendorAccessResponse From(VendorAccessOutcome o) => new(
        o.Result, o.Direction, o.Staff is null ? null : VendorStaffResponse.From(o.Staff), o.Vendor?.Name, o.WindowName,
        o.Message, o.EntryId, o.Windows.Select(VendorWindowResponse.From).ToList());
}

/// <summary>El portal ve su ficha y su personal, sin el estado interno de otros proveedores.</summary>
public sealed record VendorPortalResponse(
    string EventName,
    string VendorName,
    string Status,
    int MaxStaff,
    DateTimeOffset? RegistrationDeadline,
    bool Editable,
    IReadOnlyList<VendorStaffResponse> Staff,
    IReadOnlyList<VendorWindowResponse> Windows,
    IReadOnlyList<Guid> VendorWindowIds,
    IReadOnlyList<VendorDocumentResponse> Documents)
{
    public static VendorPortalResponse From(VendorPortalView v, string token) => new(
        v.EventName, v.Vendor.Name, v.Vendor.Status, v.Vendor.MaxStaff, v.Vendor.RegistrationDeadline, v.Editable,
        v.Staff.Select(s => VendorStaffResponse.ForPortal(s, token)).ToList(), v.Windows.Select(VendorWindowResponse.From).ToList(),
        v.Vendor.WindowIds, (v.Documents ?? []).Select(d => VendorDocumentResponse.From(d, token)).ToList());
}

/// <summary>Un documento; <c>Url</c> pide sesión salvo en el portal, donde va por el enlace del proveedor.</summary>
public sealed record VendorDocumentResponse(
    Guid Id, string Name, DateOnly? ExpiresOn, string FileName, string ContentType, string Url, DateTimeOffset CreatedAt)
{
    public static string PortalUrl(string token, Guid fileId) => $"/v1/vendor-portal/{Uri.EscapeDataString(token)}/files/{fileId}";

    public static VendorDocumentResponse From(VendorDocument d, string? token) => new(
        d.Id, d.Name, d.ExpiresOn, d.FileName, d.ContentType,
        token is null ? $"/v1/files/{d.StoredFileId}/content" : PortalUrl(token, d.StoredFileId), d.CreatedAt);
}
