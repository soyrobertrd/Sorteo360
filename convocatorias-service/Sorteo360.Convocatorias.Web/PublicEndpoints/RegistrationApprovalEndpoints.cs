using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Errors;
using Sorteo360.Convocatorias.Core.Identity;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Convocatorias.Web.Auth;
using Sorteo360.Convocatorias.Web.Routing;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Convocatorias.Web.PublicEndpoints;

public sealed record RegistrationApprovalRequest
{
    public required string Status { get; init; }
    public string? Note { get; init; }
}

public sealed record RegistrationApprovalResponse
{
    public Guid RegistrationId { get; init; }
    public required string ApprovalStatus { get; init; }
    public DateTimeOffset? ApprovalDecidedAt { get; init; }
    public Guid? ApprovalDecidedBy { get; init; }
    public string? ApprovalNote { get; init; }
}

/// <summary>
/// Aprobación o rechazo autenticado de una inscripción (Fase 2, §2.1).
/// </summary>
public sealed class RegistrationApprovalEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration) { }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup($"{ApiRoutes.InternalPrefix}/registrations/{{registrationId:guid}}/approval")
            .WithApiVersionSet(versionSet)
            .WithTags("Registrations")
            .RequireAuthorization(AuthorizationPolicies.CampaignsWrite)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapPost("", DecideApproval)
            .MapToApiVersion(1)
            .WithName("DecideRegistrationApproval")
            .Produces<RegistrationApprovalResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);
    }

    private static async Task<IResult> DecideApproval(
        [FromRoute] Guid registrationId,
        [FromBody] RegistrationApprovalRequest request,
        [FromServices] IRegistrationRepository registrations,
        [FromServices] ICurrentUser currentUser,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var targetStatus = request.Status?.Trim().ToLowerInvariant();
        if (targetStatus is not (RegistrationApprovalStatus.Approved or RegistrationApprovalStatus.Rejected))
        {
            return new InvalidApprovalTransitionError("unknown", request.Status ?? string.Empty).ToProblem();
        }

        var existing = await registrations.FindByIdAsync(registrationId, cancellationToken);
        if (existing.IsFailure)
            return existing.Error.ToProblem();

        if (existing.Value.HasNoValue)
            return Results.NotFound();

        var registration = existing.Value.Value;
        if (!RegistrationApprovalStatus.CanTransition(registration.ApprovalStatus, targetStatus))
        {
            return new InvalidApprovalTransitionError(registration.ApprovalStatus, targetStatus).ToProblem();
        }

        var decidedAt = clock.GetUtcNow();
        var updated = await registrations.SetApprovalStatusAsync(
            registrationId,
            targetStatus,
            currentUser.Id,
            request.Note,
            decidedAt,
            cancellationToken);

        if (updated.IsFailure)
            return updated.Error.ToProblem();

        if (updated.Value.HasNoValue)
            return Results.NotFound();

        var r = updated.Value.Value;
        return Results.Ok(new RegistrationApprovalResponse
        {
            RegistrationId = r.Id,
            ApprovalStatus = r.ApprovalStatus,
            ApprovalDecidedAt = r.ApprovalDecidedAt,
            ApprovalDecidedBy = r.ApprovalDecidedBy,
            ApprovalNote = r.ApprovalNote,
        });
    }
}
