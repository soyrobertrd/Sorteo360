using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Convocatorias.Infrastructure.Database;
using Sorteo360.Convocatorias.Web.Routing;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Convocatorias.Web.PublicEndpoints;

public sealed record RegisterGroupRequest
{
    public required GroupMemberInput Leader { get; init; }
    public IReadOnlyList<GroupMemberInput> Members { get; init; } = [];
}

/// <summary>
/// Endpoint público de inscripción en grupo atómica (Fase 2).
/// <c>POST /v1/public/events/{eventId}/register-group</c>
/// </summary>
public sealed class GroupRegistrationEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<IGroupRegistrationRepository, GroupRegistrationRepository>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        app.MapGroup($"{ApiRoutes.PublicPrefix}/events/{{eventId:guid}}/register-group")
            .WithApiVersionSet(versionSet)
            .WithTags("Public")
            .AllowAnonymous()
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status500InternalServerError)
            .MapPost("", RegisterGroup)
            .MapToApiVersion(1)
            .WithName("PublicRegisterGroup")
            .Produces<GroupRegistrationResult>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> RegisterGroup(
        [FromRoute] Guid eventId,
        [FromBody] RegisterGroupRequest request,
        [FromServices] IGroupRegistrationRepository groups,
        CancellationToken cancellationToken)
    {
        var result = await groups.RegisterGroupAsync(
            eventId,
            request.Leader,
            request.Members ?? [],
            cancellationToken);

        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Created($"/{ApiRoutes.PublicPrefix}/events/{eventId}/groups/{result.Value.GroupId}", result.Value);
    }
}
