using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class SponsorReportEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<ISponsorReportRepository, SponsorReportRepository>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/raffle/sponsor-report", HandleGetAsync)
            .WithSummary("Informe de patrocinadores del sorteo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .WithTags("Raffles");
    }

    private static async Task<IResult> HandleGetAsync(
        Guid eventId,
        ISponsorReportRepository reports,
        CancellationToken cancellationToken)
    {
        var report = await reports.BuildAsync(eventId, cancellationToken);
        if (report is null)
        {
            return new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem();
        }

        return Results.Ok(report);
    }
}
