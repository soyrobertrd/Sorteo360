using System.Text.Json;
using Asp.Versioning;

using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Branding;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.BrandingEndpoints;

/// <summary>
/// La plantilla de pantallas de la empresa: el diseño con el que arranca cada sorteo nuevo (formato,
/// colores, tipografía y los módulos de cada pantalla). La empresa edita la suya; la pantalla diseñada a
/// la medida (<c>pantallaPropia</c>) la asigna el personal de la plataforma.
/// </summary>
public sealed class ScreenTemplateEndpoints : IEndpoint
{
    public sealed record SaveScreenTemplateRequest(JsonElement Template);

    /// <summary><c>template</c> es nulo si la cuenta nunca guardó una.</summary>
    public sealed record ScreenTemplateResponse(JsonElement? Template, DateTimeOffset? UpdatedAt, string? CustomScreen);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var own = app.MapGroup("v{version:apiVersion}/account/screen-template")
            .WithApiVersionSet(versionSet)
            .WithTags("Account Design Library")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        own.MapGet("", GetOwn)
            .MapToApiVersion(1)
            .WithName("GetScreenTemplate")
            .WithSummary("La plantilla de pantallas de la empresa, o nula si todavía no hay.")
            .Produces<ScreenTemplateResponse>();

        own.MapPut("", SaveOwn)
            .MapToApiVersion(1)
            .WithName("SaveScreenTemplate")
            .WithSummary("Guarda la plantilla de pantallas de la empresa (objeto JSON de hasta 16 KB).")
            .WithDescription("La pantalla a la medida no se cambia desde aquí: la conserva la que asignó la plataforma.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<ScreenTemplateResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        var platform = app.MapGroup("v{version:apiVersion}/platform/accounts/{accountId:guid}/screen-template")
            .WithApiVersionSet(versionSet)
            .WithTags("Platform Admin Accounts")
            .RequireAuthorization(AuthorizationPolicies.PlatformAdmin)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        platform.MapGet("", GetForAccount)
            .MapToApiVersion(1)
            .WithName("GetPlatformAccountScreenTemplate")
            .WithSummary("La plantilla de pantallas de un cliente.")
            .Produces<ScreenTemplateResponse>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        platform.MapPut("", SaveForAccount)
            .MapToApiVersion(1)
            .WithName("SavePlatformAccountScreenTemplate")
            .WithSummary("Guarda la plantilla de un cliente y le asigna (o quita) su pantalla a la medida.")
            .Produces<ScreenTemplateResponse>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static ScreenTemplateResponse ToResponse(CSharpFunctionalExtensions.Maybe<ScreenTemplate> found) =>
        found.HasNoValue
            ? new ScreenTemplateResponse(null, null, null)
            : new ScreenTemplateResponse(
                JsonDocument.Parse(found.Value.Json).RootElement.Clone(),
                found.Value.UpdatedAt,
                ScreenTemplateRules.CustomScreenOf(found.Value.Json));

    private static async Task<IResult> GetOwn(
        [FromServices] IScreenTemplateRepository repository,
        CancellationToken cancellationToken)
    {
        var found = await repository.GetAsync(cancellationToken);
        return found.IsFailure ? found.Error.ToProblem() : Results.Ok(ToResponse(found.Value));
    }

    private static async Task<IResult> SaveOwn(
        [FromBody] SaveScreenTemplateRequest request,
        [FromServices] IScreenTemplateRepository repository,
        [FromServices] ICurrentAccount currentAccount,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var feature = await planLimits.EnsureFeatureEnabledAsync(currentAccount.AccountId, "branding", cancellationToken);
        if (feature.IsFailure)
            return feature.Error.ToProblem();

        var current = await repository.GetAsync(cancellationToken);
        if (current.IsFailure)
            return current.Error.ToProblem();

        // La empresa no elige su pantalla a la medida: se queda la que ya tenía asignada.
        var kept = current.Value.HasValue ? ScreenTemplateRules.CustomScreenOf(current.Value.Value.Json) : null;
        return await Save(currentAccount.AccountId, request, kept, repository, clock, cancellationToken);
    }

    private static async Task<IResult> GetForAccount(
        Guid accountId,
        [FromServices] IScreenTemplateRepository repository,
        CancellationToken cancellationToken)
    {
        var found = await repository.GetForAccountAsync(accountId, cancellationToken);
        return found.IsFailure ? found.Error.ToProblem() : Results.Ok(ToResponse(found.Value));
    }

    private static async Task<IResult> SaveForAccount(
        Guid accountId,
        [FromBody] SaveScreenTemplateRequest request,
        [FromServices] IScreenTemplateRepository repository,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        // El personal sí fija la pantalla a la medida: viene dentro de la propia plantilla.
        string? key = null;
        if (request.Template.ValueKind == JsonValueKind.Object
            && request.Template.TryGetProperty(ScreenTemplateRules.CustomScreenProperty, out var value)
            && value.ValueKind == JsonValueKind.String)
        {
            key = value.GetString();
        }

        return await Save(accountId, request, key, repository, clock, cancellationToken);
    }

    private static async Task<IResult> Save(
        Guid accountId,
        SaveScreenTemplateRequest request,
        string? customScreenKey,
        IScreenTemplateRepository repository,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var normalized = ScreenTemplateRules.Normalize(request.Template, customScreenKey);
        if (normalized.IsFailure)
            return normalized.Error.ToProblem();

        var now = clock.GetUtcNow();
        var saved = await repository.SaveAsync(accountId, normalized.Value, now, cancellationToken);
        if (saved.IsFailure)
            return saved.Error.ToProblem();

        return Results.Ok(ToResponse(CSharpFunctionalExtensions.Maybe.From(new ScreenTemplate(normalized.Value, now))));
    }
}
