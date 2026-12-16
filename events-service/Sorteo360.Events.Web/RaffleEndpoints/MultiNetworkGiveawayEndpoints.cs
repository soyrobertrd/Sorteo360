using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Core.Social;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class MultiNetworkGiveawayEndpoints : IEndpoint
{
    public sealed record ImportMultiNetworkRequest(
        IReadOnlyList<SocialCommentEntry> Entries,
        string? Keyword = null,
        int MinMentions = 0,
        bool DeduplicateAcrossNetworks = true,
        bool ReplaceExisting = false);

    public sealed record ImportMultiNetworkResponse(
        int TotalEntriesRead,
        int QualifiedParticipants,
        int ImportedCount,
        int UpdatedCount,
        string PoolSha256);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/participants/from-social", HandleImportAsync)
            .WithSummary("Importa participantes desde redes sociales.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithTags("Raffles");
    }

    private static async Task<IResult> HandleImportAsync(
        Guid eventId,
        [FromBody] ImportMultiNetworkRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var entries = request.Entries ?? [];
        if (entries.Count == 0)
        {
            return new BaseError(
                "Debe enviar al menos un comentario o participante de redes sociales.",
                "SOCIAL_ENTRIES_REQUIRED",
                ErrorKind.Invalid).ToProblem();
        }

        var qualified = MultiNetworkGiveaway.FilterAndDeduplicate(
            entries,
            request.Keyword,
            Math.Max(0, request.MinMentions),
            request.DeduplicateAcrossNetworks);

        var inputs = qualified.Select(e => new RaffleParticipantInput(
            FullName: e.DisplayName ?? e.Handle,
            Email: null,
            Phone: null,
            Company: null,
            Department: e.Network,
            Location: e.Handle,
            EmployeeCode: $"social:{e.Network}:{e.Handle.TrimStart('@').ToLowerInvariant()}",
            Tickets: 1)).ToList();

        var import = await participants.ImportAsync(
            eventId,
            inputs,
            replaceExisting: request.ReplaceExisting,
            markCheckedIn: true,
            source: "social",
            now: clock.GetUtcNow(),
            cancellationToken: cancellationToken);

        if (import.IsFailure)
            return import.Error.ToProblem();

        var fp = RaffleFingerprint.Compute(eventId, import.Value.Participants);

        return Results.Ok(new ImportMultiNetworkResponse(
            TotalEntriesRead: entries.Count,
            QualifiedParticipants: qualified.Count,
            ImportedCount: import.Value.Imported,
            UpdatedCount: import.Value.Updated,
            PoolSha256: fp.Sha256));
    }
}
