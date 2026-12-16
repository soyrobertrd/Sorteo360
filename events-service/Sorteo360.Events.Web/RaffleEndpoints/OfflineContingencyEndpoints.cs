using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>Contingencia sin internet: exportar bombo con huella SHA-256 y conciliar sorteos locales (Oct–Nov 2027).</summary>
public sealed class OfflineContingencyEndpoints : IEndpoint
{
    public sealed record OfflineParticipantItem(
        Guid Id,
        string FullName,
        string? Company,
        string TicketNumber,
        int Tickets);

    public sealed record OfflinePackResponse(
        Guid EventId,
        DateTimeOffset ExportedAt,
        int ParticipantCount,
        int TotalTickets,
        string PoolSha256,
        IReadOnlyList<OfflineParticipantItem> Participants);

    public sealed record OfflineDrawItem(
        string PrizeName,
        Guid WinnerId,
        string WinnerName,
        DateTimeOffset DrawnAt);

    public sealed record OfflineReconcileRequest(
        string PoolSha256,
        IReadOnlyList<OfflineDrawItem> Draws);

    public sealed record OfflineReconcileResponse(
        Guid EventId,
        bool PoolMatches,
        string CurrentPoolSha256,
        int ReconciledCount,
        IReadOnlyList<string> VerificationCodes,
        DateTimeOffset ReconciledAt);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/raffle/offline-pack", HandleExportPackAsync)
            .WithSummary("Exporta el paquete para sortear sin conexión.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .WithTags("Raffles");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/offline-reconcile", HandleReconcileAsync)
            .WithSummary("Reconcilia un sorteo hecho sin conexión.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .WithTags("Raffles");
    }

    private static async Task<IResult> HandleExportPackAsync(
        Guid eventId,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var list = await participants.ListByEventIdAsync(eventId, cancellationToken);
        if (list.IsFailure)
            return list.Error.ToProblem();

        var fp = RaffleFingerprint.Compute(eventId, list.Value);
        var items = list.Value
            .OrderBy(p => p.Id)
            .Select(p => new OfflineParticipantItem(p.Id, p.FullName, p.Company, p.TicketNumber, Math.Max(1, p.Tickets)))
            .ToList();

        return Results.Ok(new OfflinePackResponse(
            EventId: eventId,
            ExportedAt: clock.GetUtcNow(),
            ParticipantCount: fp.ParticipantCount,
            TotalTickets: fp.TotalTickets,
            PoolSha256: fp.Sha256,
            Participants: items));
    }

    private static async Task<IResult> HandleReconcileAsync(
        Guid eventId,
        [FromBody] OfflineReconcileRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var list = await participants.ListByEventIdAsync(eventId, cancellationToken);
        if (list.IsFailure)
            return list.Error.ToProblem();

        var fp = RaffleFingerprint.Compute(eventId, list.Value);
        var matches = string.Equals(fp.Sha256, request.PoolSha256?.Trim(), StringComparison.OrdinalIgnoreCase);
        var draws = request.Draws ?? [];
        var codes = draws
            .Select(d => RaffleFingerprint.VerificationCodeOf(d.WinnerId, eventId, d.DrawnAt))
            .ToList();

        return Results.Ok(new OfflineReconcileResponse(
            EventId: eventId,
            PoolMatches: matches,
            CurrentPoolSha256: fp.Sha256,
            ReconciledCount: draws.Count,
            VerificationCodes: codes,
            ReconciledAt: clock.GetUtcNow()));
    }
}
