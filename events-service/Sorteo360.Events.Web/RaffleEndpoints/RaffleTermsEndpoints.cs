using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class RaffleTermsEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/terms/generate", HandleGenerate)
            .WithSummary("Genera las bases legales del sorteo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .WithTags("Raffles");
    }

    private static IResult HandleGenerate(Guid eventId, [FromBody] RaffleTermsInput request)
    {
        var doc = RaffleTermsGenerator.Generate(request);
        return Results.Ok(new { EventId = eventId, doc.Title, doc.TermsMarkdown, doc.ConsentText });
    }
}
