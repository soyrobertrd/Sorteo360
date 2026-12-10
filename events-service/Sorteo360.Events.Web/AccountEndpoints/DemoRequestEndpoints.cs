using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.DemoRequests;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.AccountEndpoints;

/// <summary>
/// Solicitudes de demo: el formulario del landing las manda sin sesión y con límite de peticiones
/// por IP; <c>platform-admin</c> las lee y marca si ya contactó a la persona.
/// </summary>
public sealed class DemoRequestEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        app.MapPost("v{version:apiVersion}/demo-requests", Create)
            .WithApiVersionSet(versionSet)
            .MapToApiVersion(1)
            .WithTags("Demo Requests")
            .WithName("CreateDemoRequest")
            .WithSummary("Guarda una solicitud de demo del landing.")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.Accounts)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        var admin = app.MapGroup("v{version:apiVersion}/admin/demo-requests")
            .WithApiVersionSet(versionSet)
            .WithTags("Demo Requests")
            .RequireAuthorization(AuthorizationPolicies.PlatformAdmin)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        admin.MapGet("", List).MapToApiVersion(1).WithName("ListDemoRequests")
            .WithSummary("Las solicitudes de demo, de la más reciente a la más vieja (hasta 1000).")
            .Produces<IReadOnlyList<DemoRequest>>();
        admin.MapPost("{id:guid}/status", SetStatus).MapToApiVersion(1).WithName("SetDemoRequestStatus")
            .WithSummary("Marca una solicitud como nueva, contactada o cerrada.")
            .Produces<DemoRequest>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<IResult> Create([FromBody] DemoRequestInput body, [FromServices] DemoRequestService s, CancellationToken ct)
    {
        var r = await s.CreateAsync(body, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> List([FromQuery] string? status, [FromServices] DemoRequestService s, CancellationToken ct)
    {
        var r = await s.ListAsync(status, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value);
    }

    private static async Task<IResult> SetStatus(
        [FromRoute] Guid id, [FromBody] DemoRequestStatusRequest body, [FromServices] DemoRequestService s, CancellationToken ct)
    {
        var r = await s.SetStatusAsync(id, body.Status, ct);
        return r.IsFailure ? r.Error.ToProblem() : Results.Ok(r.Value);
    }
}

public sealed record DemoRequestStatusRequest(string? Status);
