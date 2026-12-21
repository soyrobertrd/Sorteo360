using System.Security.Cryptography;
using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Errors;
using Sorteo360.Convocatorias.Core.Portal;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Convocatorias.Web.RateLimiting;
using Sorteo360.Convocatorias.Web.Routing;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Convocatorias.Web.PublicEndpoints;

public sealed record PublicRsvpRequest
{
    /// <summary>Token de la invitación en el cuerpo (nunca en la URL).</summary>
    public string? Token { get; init; }

    /// <summary><c>rsvp_yes</c> o <c>rsvp_no</c>.</summary>
    public string? Status { get; init; }
}

public sealed record PublicRsvpResponse
{
    public required string RsvpStatus { get; init; }
    public DateTimeOffset? RsvpRespondedAt { get; init; }
}

/// <summary>
/// Endpoint público de respuesta RSVP con token en el cuerpo (Fase 2, §2.2).
/// </summary>
public sealed class PublicRsvpEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration) { }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup($"{ApiRoutes.PublicPrefix}/invitations/rsvp")
            .WithApiVersionSet(versionSet)
            .WithTags("Public")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimiting.PerTokenPolicy)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapPost("", SubmitRsvp)
            .MapToApiVersion(1)
            .WithName("SubmitInvitationRsvp")
            .Produces<PublicRsvpResponse>(StatusCodes.Status200OK);
    }

    private static async Task<IResult> SubmitRsvp(
        [FromBody] PublicRsvpRequest request,
        [FromServices] IRegistrationRepository registrations,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Token))
            return new PublicRegistrationNotFoundError().ToProblem();

        var status = request.Status?.Trim().ToLowerInvariant();
        if (status is not (RegistrationRsvpStatus.Yes or RegistrationRsvpStatus.No))
            return new InvalidRsvpStatusError(request.Status ?? string.Empty).ToProblem();

        var hash = PortalToken.HashOf(request.Token);
        var invitation = await registrations.FindInvitationAsync(hash, cancellationToken);
        if (invitation.IsFailure)
            return invitation.Error.ToProblem();

        if (invitation.Value.HasNoValue
            || !CryptographicOperations.FixedTimeEquals(invitation.Value.Value.TokenHash, hash))
        {
            return new PublicRegistrationNotFoundError().ToProblem();
        }

        var updated = await registrations.SetRsvpStatusByRecipientAsync(
            invitation.Value.Value.RecipientId,
            status,
            clock.GetUtcNow(),
            cancellationToken);

        if (updated.IsFailure)
            return updated.Error.ToProblem();

        if (updated.Value.HasNoValue)
            return new PublicRegistrationNotFoundError().ToProblem();

        return Results.Ok(new PublicRsvpResponse
        {
            RsvpStatus = updated.Value.Value.RsvpStatus,
            RsvpRespondedAt = updated.Value.Value.RsvpRespondedAt,
        });
    }
}
