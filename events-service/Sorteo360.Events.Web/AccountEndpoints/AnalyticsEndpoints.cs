using Sorteo360.Events.Core.Analytics;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.AccountEndpoints;

/// <summary>Panel de resultados por cuenta: registros, asistencia y conversión por canal (Oct–Dic 2027).</summary>
public sealed class AnalyticsEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<IAnalyticsRepository, AnalyticsRepository>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("v{version:apiVersion}/analytics/overview", HandleGetOverviewAsync)
            .WithSummary("Resumen de analítica de la cuenta.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.EventsWrite)
            .WithTags("Analytics");
    }

    private static async Task<IResult> HandleGetOverviewAsync(
        IAnalyticsRepository analytics,
        CancellationToken cancellationToken)
    {
        var overview = await analytics.GetOverviewAsync(cancellationToken);
        return Results.Ok(overview);
    }
}
