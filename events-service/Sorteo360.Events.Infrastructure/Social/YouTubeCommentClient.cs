using System.Net.Http.Json;
using System.Text.Json;
using CSharpFunctionalExtensions;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Social;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Social;

public sealed class YouTubeCommentClient : IYouTubeCommentClient
{
    private const string Endpoint = "https://www.googleapis.com/youtube/v3/commentThreads";
    private readonly HttpClient _http;
    private readonly ILogger<YouTubeCommentClient> _logger;

    public YouTubeCommentClient(HttpClient http, ILogger<YouTubeCommentClient> logger)
    {
        _http = http;
        _logger = logger;
    }

    public async Task<Result<YouTubeFetchResult, BaseError>> FetchCommentsAsync(
        string videoId,
        string apiKey,
        int maxComments,
        CancellationToken cancellationToken)
    {
        var cap = Math.Clamp(maxComments, 1, 1000);
        var collected = new List<YouTubeComment>();
        string? pageToken = null;

        try
        {
            while (collected.Count < cap)
            {
                var remaining = Math.Min(100, cap - collected.Count);
                var url = $"{Endpoint}?part=snippet&videoId={Uri.EscapeDataString(videoId)}&maxResults={remaining}&textFormat=plainText&key={Uri.EscapeDataString(apiKey)}";
                if (!string.IsNullOrEmpty(pageToken))
                    url += $"&pageToken={Uri.EscapeDataString(pageToken)}";

                using var response = await _http.GetAsync(url, cancellationToken);
                if (!response.IsSuccessStatusCode)
                {
                    var body = await response.Content.ReadAsStringAsync(cancellationToken);
                    _logger.LogWarning("YouTube API devolvió {Status} para video {VideoId}: {Body}", (int)response.StatusCode, videoId, body);
                    return Result.Failure<YouTubeFetchResult, BaseError>(new BaseError(
                        "No se pudieron leer los comentarios de YouTube. Verifique el enlace del video y la clave de API.",
                        "YOUTUBE_API_ERROR",
                        ErrorKind.Unavailable));
                }

                using var doc = await response.Content.ReadFromJsonAsync<JsonDocument>(cancellationToken: cancellationToken);
                if (doc is null)
                    break;

                if (doc.RootElement.TryGetProperty("items", out var items) && items.ValueKind == JsonValueKind.Array)
                {
                    foreach (var item in items.EnumerateArray())
                    {
                        if (!item.TryGetProperty("snippet", out var outer)
                            || !outer.TryGetProperty("topLevelComment", out var top)
                            || !top.TryGetProperty("snippet", out var snippet))
                            continue;

                        var authorName = snippet.TryGetProperty("authorDisplayName", out var n) ? n.GetString() ?? "" : "";
                        var text = snippet.TryGetProperty("textDisplay", out var t) ? t.GetString() ?? "" : "";
                        var channelId = "";
                        if (snippet.TryGetProperty("authorChannelId", out var ch)
                            && ch.TryGetProperty("value", out var v))
                            channelId = v.GetString() ?? "";

                        if (!string.IsNullOrWhiteSpace(authorName))
                            collected.Add(new YouTubeComment(channelId, authorName.Trim(), text));
                    }
                }

                pageToken = doc.RootElement.TryGetProperty("nextPageToken", out var next)
                    ? next.GetString()
                    : null;

                if (string.IsNullOrEmpty(pageToken))
                    break;
            }

            return Result.Success<YouTubeFetchResult, BaseError>(new YouTubeFetchResult(videoId, collected));
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Error al consultar YouTube Data API para video {VideoId}", videoId);
            return Result.Failure<YouTubeFetchResult, BaseError>(new BaseError(
                "No se pudo conectar con YouTube Data API.",
                "YOUTUBE_UNAVAILABLE",
                ErrorKind.Unavailable));
        }
    }
}
