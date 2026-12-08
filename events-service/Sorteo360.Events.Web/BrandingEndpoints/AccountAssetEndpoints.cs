using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Branding;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.Files;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.BrandingEndpoints;

/// <summary>
/// La biblioteca de diseño de la cuenta: tipografías y marcos que se suben una vez y eligen sus
/// sorteos. El contenido se sirve por <c>/v1/files/{id}/content</c>, como cualquier archivo.
/// </summary>
public sealed class AccountAssetEndpoints : IEndpoint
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

        var group = app.MapGroup("v{version:apiVersion}/account/assets")
            .WithApiVersionSet(versionSet)
            .WithTags("Account Design Library")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapGet("", List)
            .MapToApiVersion(1)
            .WithName("ListAccountAssets")
            .WithSummary("Lista las tipografías y los marcos de la cuenta.")
            .Produces<IReadOnlyList<AccountAssetResponse>>();

        group.MapPost("", Upload)
            .MapToApiVersion(1)
            .WithName("UploadAccountAsset")
            .WithSummary("Sube una tipografía (WOFF2, WOFF, OTF, TTF; 2 MB) o un marco (PNG, WebP, JPEG) a la biblioteca de la cuenta.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            // Multipart con Bearer, no cookies: el token antifalsificación no aplica.
            .DisableAntiforgery()
            .Produces<AccountAssetResponse>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        group.MapDelete("{id:guid}", Delete)
            .MapToApiVersion(1)
            .WithName("DeleteAccountAsset")
            .WithSummary("Quita un archivo de la biblioteca; los sorteos que ya lo usan lo conservan.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<IResult> List(
        [FromServices] AccountAssetService service,
        CancellationToken cancellationToken)
    {
        var result = await service.ListAsync(cancellationToken);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(result.Value.Select(AccountAssetResponse.From).ToList());
    }

    private static async Task<IResult> Upload(
        IFormFile? file,
        [FromForm] string? kind,
        [FromForm] string? name,
        [FromServices] AccountAssetService service,
        [FromServices] ICurrentUser currentUser,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["file"] = ["Se requiere un archivo no vacío en el campo 'file'."],
            });

        var fileName = Path.GetFileName(file.FileName);
        if (string.IsNullOrWhiteSpace(fileName))
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["file"] = ["El archivo debe traer un nombre."],
            });

        await using var content = file.OpenReadStream();
        var result = await service.UploadAsync(
            new UploadAccountAssetDto(
                kind,
                name,
                content,
                fileName,
                string.IsNullOrWhiteSpace(file.ContentType) ? FileSignatures.UndeclaredContentType : file.ContentType,
                currentUser.Id),
            cancellationToken);

        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Created($"/v1/account/assets/{result.Value.Id}", AccountAssetResponse.From(result.Value));
    }

    private static async Task<IResult> Delete(
        [FromRoute] Guid id,
        [FromServices] AccountAssetService service,
        CancellationToken cancellationToken)
    {
        var result = await service.DeleteAsync(id, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }
}

public sealed record AccountAssetResponse(
    Guid Id,
    string Kind,
    string Name,
    string ContentType,
    string Url,
    DateTimeOffset CreatedAt)
{
    public static AccountAssetResponse From(AccountAsset a) =>
        new(a.Id, a.Kind, a.Name, a.ContentType, $"/v1/files/{a.StoredFileId}/content", a.CreatedAt);
}
