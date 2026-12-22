using System.Security.Claims;
using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.StaffOperations;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.EventEndpoints;

public sealed class TeamShareLinkEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<ITeamShareLinkRepository, TeamShareLinkRepository>();
        services.AddScoped<TeamShareLinkService>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/team-links")
            .WithApiVersionSet(versionSet)
            .WithTags("TeamShareLinks")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.EventsWrite, AuthorizationPolicies.UsersManage))
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("", ListLinks)
            .MapToApiVersion(1)
            .WithName("ListTeamShareLinks")
            .WithSummary("Lista enlaces de equipo del evento sin exponer token ni token_hash.")
            .Produces<IReadOnlyList<TeamShareLinkResponse>>();

        group.MapPost("", CreateLink)
            .MapToApiVersion(1)
            .WithName("CreateTeamShareLink")
            .WithSummary("Crea un enlace de equipo y devuelve el token en texto plano una única vez.")
            .Produces<CreateTeamShareLinkResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapPost("{linkId:guid}/revoke", RevokeLink)
            .MapToApiVersion(1)
            .WithName("RevokeTeamShareLink")
            .WithSummary("Revoca inmediatamente un enlace de equipo (idempotente).")
            .Produces<TeamShareLinkResponse>();

        var publicGroup = app.MapGroup("v{version:apiVersion}/public/team-links")
            .WithApiVersionSet(versionSet)
            .WithTags("TeamShareLinks");

        publicGroup.MapPost("resolve", ResolveLink)
            .MapToApiVersion(1)
            .AllowAnonymous()
            .WithName("ResolveTeamShareLink")
            .WithSummary("Resuelve un enlace de equipo enviando el token en el cuerpo JSON (nunca en query string).")
            .Produces<ResolveTeamShareLinkResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status410Gone);
    }

    private static IResult ToErrorResult(BaseError error)
    {
        var status = error.Code switch
        {
            "SHIFT_INVALID_TIME_RANGE" or "SHIFT_INVALID_INPUT" or
            "TEAM_LINK_TOKEN_IN_QUERY" or "TEAM_LINK_INVALID_TARGET" or
            "TEAM_LINK_INVALID_EXPIRY" or "TEAM_LINK_INVALID_INPUT" => StatusCodes.Status400BadRequest,
            "TEAM_LINK_EXPIRED" or "TEAM_LINK_REVOKED" => StatusCodes.Status410Gone,
            _ => error.Kind switch
            {
                ErrorKind.Forbidden => StatusCodes.Status403Forbidden,
                ErrorKind.NotFound => StatusCodes.Status404NotFound,
                ErrorKind.Conflict => StatusCodes.Status409Conflict,
                _ => StatusCodes.Status500InternalServerError,
            },
        };
        return Results.Json(new { code = error.Code, message = error.Message }, statusCode: status);
    }

    private static bool HasTokenInQuery(HttpRequest request) =>
        request.Query.ContainsKey("token") || request.Query.ContainsKey("t");

    private static Guid? TryGetUserId(ClaimsPrincipal user)
    {
        var sub = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(sub, out var id) ? id : null;
    }

    private static TeamShareLinkResponse MapLink(TeamShareLink l, DateTimeOffset now) =>
        new(l.Id, l.EventId, l.DoorId, l.ShiftId, l.Label, l.Scope, l.GetStatus(now),
            l.ExpiresAt, l.RevokedAt, l.LastUsedAt, l.UseCount, l.CreatedAt);

    private static async Task<IResult> ListLinks(
        Guid eventId,
        HttpContext httpContext,
        TeamShareLinkService service,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (HasTokenInQuery(httpContext.Request))
            return ToErrorResult(TeamShareLinkErrors.TokenInQuery());

        var result = await service.ListAsync(eventId, cancellationToken);
        if (result.IsFailure)
            return ToErrorResult(result.Error);

        var now = clock.GetUtcNow();
        return Results.Ok(result.Value.Select(l => MapLink(l, now)).ToList());
    }

    private static async Task<IResult> CreateLink(
        Guid eventId,
        [FromBody] CreateTeamShareLinkRequest request,
        HttpContext httpContext,
        ClaimsPrincipal user,
        ICurrentAccount currentAccount,
        TeamShareLinkService service,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (HasTokenInQuery(httpContext.Request))
            return ToErrorResult(TeamShareLinkErrors.TokenInQuery());

        var input = new CreateTeamShareLinkInput(
            request.DoorId,
            request.ShiftId,
            request.Label,
            request.Scope,
            request.ExpiresAt);

        var result = await service.CreateAsync(currentAccount.AccountId, eventId, TryGetUserId(user) ?? Guid.Empty, input, cancellationToken);
        if (result.IsFailure)
            return ToErrorResult(result.Error);

        var now = clock.GetUtcNow();
        var created = result.Value;
        var response = new CreateTeamShareLinkResponse(
            MapLink(created.Link, now),
            created.Token,
            created.SharePath);

        return Results.Created($"/v1/events/{eventId}/team-links/{created.Link.Id}", response);
    }

    private static async Task<IResult> RevokeLink(
        Guid eventId,
        Guid linkId,
        HttpContext httpContext,
        ClaimsPrincipal user,
        TeamShareLinkService service,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (HasTokenInQuery(httpContext.Request))
            return ToErrorResult(TeamShareLinkErrors.TokenInQuery());

        var result = await service.RevokeAsync(eventId, linkId, TryGetUserId(user) ?? Guid.Empty, cancellationToken);
        if (result.IsFailure)
            return ToErrorResult(result.Error);

        return Results.Ok(MapLink(result.Value, clock.GetUtcNow()));
    }

    private static async Task<IResult> ResolveLink(
        [FromBody] ResolveTeamShareLinkRequest request,
        HttpContext httpContext,
        TeamShareLinkService service,
        CancellationToken cancellationToken)
    {
        if (HasTokenInQuery(httpContext.Request))
            return ToErrorResult(TeamShareLinkErrors.TokenInQuery());

        var result = await service.ResolveAsync(request.Token, recordUse: true, cancellationToken);
        if (result.IsFailure)
            return ToErrorResult(result.Error);

        var r = result.Value;
        return Results.Ok(new ResolveTeamShareLinkResponse(
            r.LinkId,
            r.EventId,
            r.DoorId,
            r.ShiftId,
            r.Scope,
            r.Label,
            r.ExpiresAt));
    }
}

public sealed record TeamShareLinkResponse(
    Guid Id,
    Guid EventId,
    Guid? DoorId,
    Guid? ShiftId,
    string Label,
    string Scope,
    string Status,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? RevokedAt,
    DateTimeOffset? LastUsedAt,
    long UseCount,
    DateTimeOffset CreatedAt);

public sealed record CreateTeamShareLinkResponse(
    TeamShareLinkResponse Link,
    string Token,
    string SharePath);

public sealed record CreateTeamShareLinkRequest(
    Guid? DoorId,
    Guid? ShiftId,
    string Label,
    string Scope,
    DateTimeOffset? ExpiresAt);

public sealed record ResolveTeamShareLinkRequest(string Token);

public sealed record ResolveTeamShareLinkResponse(
    Guid LinkId,
    Guid EventId,
    Guid? DoorId,
    Guid? ShiftId,
    string Scope,
    string Label,
    DateTimeOffset ExpiresAt);
