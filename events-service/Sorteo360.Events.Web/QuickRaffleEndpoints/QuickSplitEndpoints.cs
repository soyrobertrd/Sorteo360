using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.QuickRaffles;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.QuickRaffleEndpoints;

/// <summary>
/// Los repartos de la web pública (<c>/v1/quick-split</c>): amigo secreto, equipos, turnos y temas.
/// Anónimos; sortea el servidor y guarda el resultado 24 horas tras un enlace.
/// </summary>
public sealed class QuickSplitEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet().HasApiVersion(new ApiVersion(1)).ReportApiVersions().Build();
        var group = app.MapGroup("v{version:apiVersion}/quick-split")
            .WithApiVersionSet(versionSet)
            .WithTags("Quick Raffle")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.QuickSplit)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        group.MapPost("", Draw).MapToApiVersion(1).WithName("DrawQuickSplit")
            .WithSummary("Sortea un reparto, lo guarda 24 horas y reserva el cupo del día de la IP para ese tipo.")
            .Produces<QuickSplitView>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);
        group.MapGet("{id}", Get).MapToApiVersion(1).WithName("GetQuickSplit")
            .WithSummary("El resultado tras un enlace, mientras no hayan pasado 24 horas.")
            .Produces<QuickSplitView>()
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<IResult> Draw(
        [FromBody] QuickSplitInput body, HttpContext http, [FromServices] QuickSplitService s,
        [FromServices] IConfiguration cfg, CancellationToken ct)
    {
        var r = await s.DrawAsync(body, QuickRaffleEndpoints.IpHash(http, cfg, body.Mode), ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value);
    }

    private static async Task<IResult> Get(string id, [FromServices] QuickSplitService s, CancellationToken ct)
    {
        var r = await s.GetAsync(id, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value);
    }
}
