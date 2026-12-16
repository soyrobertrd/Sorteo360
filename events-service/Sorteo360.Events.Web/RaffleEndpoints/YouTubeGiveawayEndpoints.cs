using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Social;
using Sorteo360.Events.Infrastructure.Social;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class YouTubeGiveawayEndpoints : IEndpoint
{
    public sealed record ImportYouTubeCommentsRequest(
        string VideoUrl,
        string? Keyword = null,
        bool DeduplicateByAuthor = true,
        bool ReplaceExisting = false,
        string? ApiKey = null);

    public sealed record ImportYouTubeCommentsResponse(
        string VideoId,
        int TotalCommentsRead,
        int QualifiedParticipants,
        int ImportedCount,
        int UpdatedCount);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddHttpClient<IYouTubeCommentClient, YouTubeCommentClient>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(15);
        });
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/participants/from-youtube", HandleImportAsync)
            .WithSummary("Importa participantes desde comentarios de YouTube.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithTags("Raffles");
    }

    private static async Task<IResult> HandleImportAsync(
        Guid eventId,
        [FromBody] ImportYouTubeCommentsRequest request,
        IYouTubeCommentClient youtubeClient,
        IRaffleParticipantRepository participants,
        IConfiguration configuration,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var videoId = YouTubeVideoId.TryExtract(request.VideoUrl);
        if (videoId is null)
        {
            return new BaseError(
                "El enlace o ID de video de YouTube no es válido.",
                "YOUTUBE_INVALID_VIDEO_URL",
                ErrorKind.Invalid).ToProblem();
        }

        var apiKey = !string.IsNullOrWhiteSpace(request.ApiKey)
            ? request.ApiKey.Trim()
            : configuration["YouTube:ApiKey"]?.Trim();

        if (string.IsNullOrWhiteSpace(apiKey))
        {
            return new BaseError(
                "Falta la clave de YouTube Data API (configure YouTube__ApiKey o envíela en la petición).",
                "YOUTUBE_API_KEY_MISSING",
                ErrorKind.Invalid).ToProblem();
        }

        var fetched = await youtubeClient.FetchCommentsAsync(videoId, apiKey, maxComments: 1000, cancellationToken);
        if (fetched.IsFailure)
            return fetched.Error.ToProblem();

        var qualified = YouTubeCommentFilter.Apply(
            fetched.Value.Comments,
            request.Keyword,
            request.DeduplicateByAuthor);

        var inputs = qualified.Select((c, idx) => new RaffleParticipantInput(
            FullName: c.AuthorDisplayName,
            Email: null,
            Phone: null,
            Company: null,
            Department: "YouTube",
            Location: videoId,
            EmployeeCode: !string.IsNullOrWhiteSpace(c.AuthorChannelId)
                ? $"yt:{c.AuthorChannelId}"
                : $"yt:{videoId}:{idx + 1}",
            Tickets: 1)).ToList();

        var import = await participants.ImportAsync(
            eventId,
            inputs,
            replaceExisting: request.ReplaceExisting,
            markCheckedIn: true,
            source: "youtube",
            now: clock.GetUtcNow(),
            cancellationToken: cancellationToken);

        if (import.IsFailure)
            return import.Error.ToProblem();

        return Results.Ok(new ImportYouTubeCommentsResponse(
            VideoId: videoId,
            TotalCommentsRead: fetched.Value.Comments.Count,
            QualifiedParticipants: qualified.Count,
            ImportedCount: import.Value.Imported,
            UpdatedCount: import.Value.Updated));
    }
}
