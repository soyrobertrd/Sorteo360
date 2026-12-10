using System.Security.Cryptography;
using System.Text;
using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.QuickRaffles;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.QuickRaffleEndpoints;

/// <summary>
/// El sorteo rápido de la web pública (<c>/v1/quick-raffle</c>): anónimo, con tope de tamaño y un
/// sorteo cada 24 horas por IP. El resultado lo sortea el servidor, no el navegador.
/// </summary>
public sealed class QuickRaffleEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet().HasApiVersion(new ApiVersion(1)).ReportApiVersions().Build();
        var group = app.MapGroup("v{version:apiVersion}/quick-raffle")
            .WithApiVersionSet(versionSet)
            .WithTags("Quick Raffle")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.QuickRaffle)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        group.MapGet("status", Status).MapToApiVersion(1).WithName("GetQuickRaffleStatus")
            .WithSummary("Dice si esta conexión todavía puede hacer su sorteo rápido del día.")
            .Produces<QuickRaffleStatus>();
        group.MapPost("", Draw).MapToApiVersion(1).WithName("DrawQuickRaffle")
            .WithSummary("Sortea los premios entre los participantes (hasta 30 y 20) y reserva el cupo de 24 horas de la IP.")
            .Produces<QuickRaffleResult>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> Status(
        HttpContext http, [FromServices] QuickRaffleService s, [FromServices] IConfiguration cfg, CancellationToken ct)
    {
        var r = await s.StatusAsync(IpHash(http, cfg), ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value);
    }

    private static async Task<IResult> Draw(
        [FromBody] QuickRaffleInput body, HttpContext http, [FromServices] QuickRaffleService s,
        [FromServices] IConfiguration cfg, CancellationToken ct)
    {
        var r = await s.DrawAsync(body, IpHash(http, cfg), ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value);
    }

    /// <summary>HMAC de la IP con <c>QuickRaffle:IpHashKey</c>: el límite funciona y la IP no queda guardada.</summary>
    internal static string IpHash(HttpContext http, IConfiguration cfg, string? tool = null)
    {
        var ip = QuickRaffleLimits.ClientKey(http.Connection.RemoteIpAddress);
        if (tool is not null)
            ip += "|" + tool; // cada herramienta lleva su propio cupo
        var key = Encoding.UTF8.GetBytes(cfg["QuickRaffle:IpHashKey"] is { Length: > 0 } k ? k : "sorteo360-quick-raffle");
        return Convert.ToHexString(HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(ip)));
    }
}
