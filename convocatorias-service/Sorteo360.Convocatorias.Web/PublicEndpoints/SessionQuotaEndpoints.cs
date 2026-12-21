using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Sessions;
using Sorteo360.Convocatorias.Infrastructure.Database;
using Sorteo360.Convocatorias.Web.Auth;
using Sorteo360.Convocatorias.Web.Routing;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Convocatorias.Web.PublicEndpoints;

public sealed record UpsertEventSessionsRequest
{
    public IReadOnlyList<SessionQuotaInput> Sessions { get; init; } = [];
}

public sealed record ReserveSessionRequest
{
    public Guid? RegistrationId { get; init; }
    public string? Email { get; init; }
    public string? Name { get; init; }
}

/// <summary>
/// Endpoints de cuotas por sesión y reservas (Fase 2).
/// - Autenticados: <c>GET/PUT /v1/convocatorias/events/{eventId}/sessions</c>
/// - Públicos: <c>GET /v1/public/events/{eventId}/sessions</c> y
///   <c>POST /v1/public/events/{eventId}/sessions/{sessionId}/reserve</c>
/// </summary>
public sealed class SessionQuotaEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<ISessionQuotaRepository, SessionQuotaRepository>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var internalGroup = app.MapGroup($"{ApiRoutes.InternalPrefix}/events/{{eventId:guid}}/sessions")
            .WithApiVersionSet(versionSet)
            .WithTags("Sessions")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        internalGroup.MapGet("", GetInternal)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.ConvocatoriasRead)
            .WithName("GetEventSessions")
            .Produces<IReadOnlyList<SessionAvailability>>(StatusCodes.Status200OK);

        internalGroup.MapPut("", PutInternal)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.CampaignsWrite)
            .WithName("UpsertEventSessions")
            .Produces<IReadOnlyList<SessionAvailability>>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        var publicGroup = app.MapGroup($"{ApiRoutes.PublicPrefix}/events/{{eventId:guid}}/sessions")
            .WithApiVersionSet(versionSet)
            .WithTags("Public")
            .AllowAnonymous()
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        publicGroup.MapGet("", GetPublic)
            .MapToApiVersion(1)
            .WithName("GetPublicEventSessions")
            .Produces<IReadOnlyList<SessionAvailability>>(StatusCodes.Status200OK);

        publicGroup.MapPost("/{sessionId}/reserve", ReservePublic)
            .MapToApiVersion(1)
            .WithName("ReservePublicEventSession")
            .Produces<SessionReservation>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> GetInternal(
        [FromRoute] Guid eventId,
        [FromServices] ISessionQuotaRepository sessions,
        CancellationToken cancellationToken)
    {
        var result = await sessions.GetByEventAsync(eventId, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> PutInternal(
        [FromRoute] Guid eventId,
        [FromBody] UpsertEventSessionsRequest request,
        [FromServices] ISessionQuotaRepository sessions,
        CancellationToken cancellationToken)
    {
        var result = await sessions.UpsertEventSessionsAsync(
            eventId,
            request.Sessions ?? [],
            cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> GetPublic(
        [FromRoute] Guid eventId,
        [FromServices] ISessionQuotaRepository sessions,
        CancellationToken cancellationToken)
    {
        var result = await sessions.GetPublicAvailabilityAsync(eventId, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> ReservePublic(
        [FromRoute] Guid eventId,
        [FromRoute] string sessionId,
        [FromBody] ReserveSessionRequest request,
        [FromServices] ISessionQuotaRepository sessions,
        CancellationToken cancellationToken)
    {
        var result = await sessions.ReserveAsync(
            eventId,
            sessionId,
            request.RegistrationId,
            request.Email,
            request.Name,
            cancellationToken);

        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Created($"/{ApiRoutes.PublicPrefix}/events/{eventId}/sessions/{sessionId}/reservations/{result.Value.Id}", result.Value);
    }
}
