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
    // Solo el sorteo: premio, ganador y hora salen de lo guardado, nunca de quien llama.
    public sealed record PublishVerificationRequest(Guid DrawId);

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
        IRaffleService raffles,
        IRaffleParticipantRepository participants,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var detail = await raffles.GetAsync(eventId, cancellationToken);
        if (detail.IsFailure)
            return detail.Error.ToProblem();

        var raffle = detail.Value.Raffle;
        var draw = raffle.Draws.FirstOrDefault(d => d.Id == request.DrawId && d.VoidCode is null);
        var found = (
            Prize: draw is null ? null : raffle.Rounds.SelectMany(r => r.Prizes).FirstOrDefault(p => p.Id == draw.PrizeId),
            Draw: draw);
        if (found.Draw is null || found.Prize is null)
            return new BaseError("Ese sorteo no existe o está anulado.", "PRIZE_NOT_DRAWN", ErrorKind.NotFound).ToProblem();

        var list = await participants.ListByEventIdAsync(eventId, cancellationToken);
        if (list.IsFailure)
            return list.Error.ToProblem();

        var code = RaffleFingerprint.VerificationCodeOf(found.Draw.Id, eventId, found.Draw.DrawnAt);
        var existing = await Certificates.GetAsync(store, code, cancellationToken);
        // Ya publicado: se devuelve tal cual. El código de otro sorteo no se pisa.
        if (existing is not null)
        {
            return existing.DrawId == found.Draw.Id && existing.EventId == eventId
                ? Results.Ok(existing)
                : new BaseError("Ese código de verificación ya está en uso.", "RAFFLE_VERIFICATION_CODE_TAKEN", ErrorKind.Conflict).ToProblem();
        }

        var cert = new VerificationCertificateResponse(
            Verified: true,
            Code: code,
            EventId: eventId,
            DrawId: found.Draw.Id,
            PrizeName: found.Prize.Name,
            WinnerName: found.Draw.WinnerName,
            DrawnAt: found.Draw.DrawnAt,
            PoolSha256: RaffleFingerprint.Compute(eventId, list.Value).Sha256);

        await Certificates.PutAsync(store, code, cert, clock.GetUtcNow(), cancellationToken);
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
