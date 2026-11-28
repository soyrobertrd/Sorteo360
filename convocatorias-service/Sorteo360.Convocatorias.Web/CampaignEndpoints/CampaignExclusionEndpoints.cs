using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Reconciliation;
using Sorteo360.Convocatorias.Web.Auth;
using Sorteo360.Convocatorias.Web.ParticipantEndpoints;
using Sorteo360.Convocatorias.Web.Routing;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Convocatorias.Web.CampaignEndpoints;

/// <summary>
/// A quién dejó fuera la selección de una campaña. Es la única lectura que quedó de la pantalla de
/// reconciliación: el resto dependía del CRM y se borró (auditoría 2026-11 run-2).
/// </summary>
public sealed class CampaignExclusionEndpoints : IEndpoint
{
    /// <inheritdoc />
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        // La ruta no lleva cuerpo: no hay nada que validar.
    }

    /// <inheritdoc />
    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        app.MapGet($"{ApiRoutes.InternalPrefix}/campaigns/{{campaignId:guid}}/exclusions", Exclusions)
            .WithApiVersionSet(versionSet)
            .MapToApiVersion(1)
            .WithTags("Campaigns")
            .RequireAuthorization(AuthorizationPolicies.ConvocatoriasRead)
            .WithName("ListCampaignExclusions")
            .WithSummary("Lista a quién dejó fuera la selección de una campaña")
            .WithDescription(
                """
                Contesta "seleccioné 240 y veo 227, ¿quién falta?": la copia del nombre de cada persona, el
                código del motivo (`no_email`, `opted_out`, `do_not_invite`, `contact_unavailable`) y cuándo
                quedó fuera. No están en el listado de participantes porque nunca llegaron a ser destinatarios.
                """)
            .Produces<PagedResponse<CampaignExclusionRow>>(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status500InternalServerError);
    }

    private static async Task<IResult> Exclusions(
        [FromRoute] Guid campaignId,
        [AsParameters] RecipientsPageRequest request,
        [FromServices] IReconciliationRepository repository,
        CancellationToken cancellationToken)
    {
        var result = await repository.ListExclusionsAsync(
            campaignId, request.PageNumber, request.Size, cancellationToken);

        if (result.IsFailure)
            return result.Error.ToProblem();

        if (!result.Value.TryGetValue(out var page))
            return Results.NotFound();

        return Results.Ok(new PagedResponse<CampaignExclusionRow>
        {
            Items = page.Items,
            Total = page.Total,
            Page = page.Page,
            PageSize = page.PageSize,
        });
    }
}
