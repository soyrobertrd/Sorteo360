using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Convocatorias.Core.Contacts;
using Sorteo360.Convocatorias.Web.Auth;
using Sorteo360.Convocatorias.Web.Routing;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Convocatorias.Web.ContactEndpoints;

/// <summary>El módulo Contactos: las personas a las que la cuenta puede invitar.</summary>
public sealed class ContactEndpoints : IEndpoint
{
    private const int MaxImport = 5000;

    private const int MaxPageSize = 1000;

    /// <inheritdoc />
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    /// <inheritdoc />
    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet().HasApiVersion(new ApiVersion(1)).ReportApiVersions().Build();

        var group = app.MapGroup($"{ApiRoutes.InternalPrefix}/contacts")
            .WithApiVersionSet(versionSet)
            .WithTags("Contacts")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapGet("", List)
            .MapToApiVersion(1)
            .WithName("ListContacts")
            .WithSummary("Lista los contactos de la cuenta")
            .WithDescription("Paginada, por nombre. `search` busca en nombre, correo y empresa. Requiere `convocatorias:read`.")
            .RequireAuthorization(AuthorizationPolicies.ConvocatoriasRead)
            .Produces<ContactListResult>();

        group.MapPost("import", Import)
            .MapToApiVersion(1)
            .WithName("ImportContacts")
            .WithSummary("Agrega o actualiza contactos por correo")
            .WithDescription($"Hasta {MaxImport} filas. Las filas sin nombre o sin correo válido se omiten. Requiere `campaigns:write`.")
            .RequireAuthorization(AuthorizationPolicies.CampaignsWrite)
            .Produces<ContactImportResult>()
            .ProducesValidationProblem();

        group.MapPatch("{id:guid}", SetDoNotInvite)
            .MapToApiVersion(1)
            .WithName("SetContactDoNotInvite")
            .WithSummary("Marca o desmarca un contacto como \"no invitar\"")
            .WithDescription("Requiere `campaigns:write`.")
            .RequireAuthorization(AuthorizationPolicies.CampaignsWrite)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapDelete("{id:guid}", Delete)
            .MapToApiVersion(1)
            .WithName("DeleteContact")
            .WithSummary("Borra un contacto")
            .WithDescription("Quien se dio de baja no se borra, para no perder la baja. Requiere `campaigns:write`.")
            .RequireAuthorization(AuthorizationPolicies.CampaignsWrite)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> List(
        [FromServices] IContactBook book,
        [FromQuery] string? search,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken cancellationToken)
    {
        var result = await book.ListAsync(
            search,
            Math.Clamp(page ?? 1, 1, 100_000),
            Math.Clamp(pageSize ?? 20, 1, MaxPageSize),
            cancellationToken);

        return Results.Ok(new ContactListResult(
            [.. result.Items.Select(ContactResult.From)], result.TotalCount, result.Page, result.PageSize));
    }

    private static async Task<IResult> Import(
        [FromServices] IContactBook book,
        ImportContactsRequest request,
        CancellationToken cancellationToken)
    {
        if (request.Contacts is not { Count: > 0 and <= MaxImport })
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["contacts"] = [$"Envía entre 1 y {MaxImport} contactos."],
            });
        }

        return Results.Ok(await book.ImportAsync(request.Contacts, cancellationToken));
    }

    private static async Task<IResult> SetDoNotInvite(
        [FromServices] IContactBook book,
        Guid id,
        UpdateContactRequest request,
        CancellationToken cancellationToken) =>
        await book.SetDoNotInviteAsync(id, request.DoNotInvite, cancellationToken)
            ? Results.NoContent()
            : Results.NotFound();

    private static async Task<IResult> Delete(
        [FromServices] IContactBook book,
        Guid id,
        CancellationToken cancellationToken) =>
        await book.DeleteAsync(id, cancellationToken) switch
        {
            ContactDeletion.Deleted => Results.NoContent(),
            ContactDeletion.OptedOut => Results.Problem(
                "Esta persona se dio de baja: se conserva para no volver a escribirle.",
                statusCode: StatusCodes.Status409Conflict,
                extensions: new Dictionary<string, object?> { ["code"] = "CONTACT_OPTED_OUT" }),
            _ => Results.NotFound(),
        };
}

public sealed record ImportContactsRequest(IReadOnlyList<ContactInput>? Contacts);

public sealed record UpdateContactRequest(bool DoNotInvite);

public sealed record ContactListResult(IReadOnlyList<ContactResult> Items, int TotalCount, int Page, int PageSize);

public sealed record ContactCompany(Guid Id, string Name);

/// <summary>Con la forma que la pantalla de campañas ya sabe leer.</summary>
public sealed record ContactResult(
    Guid Id,
    string Name,
    string FirstName,
    string LastName,
    string Email,
    string? Phone,
    IReadOnlyList<ContactCompany> Companies,
    bool CanBeEmailed,
    string? SuppressionReason,
    bool DoNotInvite,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static ContactResult From(Contact c) => new(
        c.Id,
        $"{c.FirstName} {c.LastName}".Trim(),
        c.FirstName,
        c.LastName,
        c.Email,
        c.Phone,
        c.Company is null ? [] : [new ContactCompany(c.Id, c.Company)],
        c.SuppressionReason is null,
        c.SuppressionReason,
        c.DoNotInvite,
        c.CreatedAt,
        c.UpdatedAt);
}
