using System.Collections.Concurrent;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class RaffleVerificationEndpoints : IEndpoint
{
    public sealed record PublishVerificationRequest(
        Guid DrawId,
        string PrizeName,
        string WinnerName,
        DateTimeOffset DrawnAt,
        string PoolSha256);

    public sealed record VerificationCertificateResponse(
        bool Verified,
        string Code,
        Guid EventId,
        Guid DrawId,
        string PrizeName,
        string WinnerName,
        DateTimeOffset DrawnAt,
        string PoolSha256);

    private static readonly PersistentModality<VerificationCertificateResponse, VerificationCertificateResponse> Certificates =
        new("verification", c => c, c => c);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/raffle/fingerprint", HandleGetFingerprintAsync)
            .WithSummary("La huella del padrón y del sorteo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .WithTags("Raffles");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/verifications", HandlePublishVerification)
            .WithSummary("Publica el certificado de verificación del sorteo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .WithTags("Raffles");

        app.MapGet("v{version:apiVersion}/public/raffles/verify/{code}", HandleVerifyPublic)
            .WithSummary("Verifica públicamente un certificado de sorteo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Raffles");
    }

    private static async Task<IResult> HandleGetFingerprintAsync(
        Guid eventId,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var list = await participants.ListByEventIdAsync(eventId, cancellationToken);
        if (list.IsFailure)
            return list.Error.ToProblem();

        var fp = RaffleFingerprint.Compute(eventId, list.Value);
        return Results.Ok(new
        {
            fp.EventId,
            fp.ParticipantCount,
            fp.TotalTickets,
            fp.Sha256,
            ComputedAt = clock.GetUtcNow(),
        });
    }

    private static async Task<IResult> HandlePublishVerification(
        Guid eventId,
        [FromBody] PublishVerificationRequest request,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var code = RaffleFingerprint.VerificationCodeOf(request.DrawId, eventId, request.DrawnAt);
        var cert = new VerificationCertificateResponse(
            Verified: true,
            Code: code,
            EventId: eventId,
            DrawId: request.DrawId,
            PrizeName: request.PrizeName.Trim(),
            WinnerName: request.WinnerName.Trim(),
            DrawnAt: request.DrawnAt,
            PoolSha256: request.PoolSha256.Trim());

        await Certificates.PutAsync(store, code.ToUpperInvariant(), cert, clock.GetUtcNow(), cancellationToken);
        return Results.Ok(cert);
    }

    private static async Task<IResult> HandleVerifyPublic(string code, IModalityStateStore store, CancellationToken cancellationToken)
    {
        var cert = string.IsNullOrWhiteSpace(code) || code.Length > 100
            ? null
            : await Certificates.GetAsync(store, code.Trim().ToUpperInvariant(), cancellationToken);
        if (cert is null)
        {
            return new BaseError(
                "No se encontró un certificado de sorteo con ese código.",
                "RAFFLE_VERIFICATION_NOT_FOUND",
                ErrorKind.NotFound).ToProblem();
        }

        return Results.Ok(cert);
    }
}
