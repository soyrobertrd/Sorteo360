using System.Text.RegularExpressions;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Social;

public sealed record YouTubeComment(
    string AuthorChannelId,
    string AuthorDisplayName,
    string Text);

public sealed record YouTubeFetchResult(
    string VideoId,
    IReadOnlyList<YouTubeComment> Comments);

public interface IYouTubeCommentClient
{
    Task<Result<YouTubeFetchResult, BaseError>> FetchCommentsAsync(
        string videoId,
        string apiKey,
        int maxComments,
        CancellationToken cancellationToken);
}

public static partial class YouTubeVideoId
{
    [GeneratedRegex(@"^[A-Za-z0-9_-]{11}$", RegexOptions.Compiled)]
    private static partial Regex RawIdRegex();

    [GeneratedRegex(@"(?:youtu\.be/|youtube\.com/(?:watch\?.*?v=|shorts/|live/|embed/))([A-Za-z0-9_-]{11})", RegexOptions.IgnoreCase | RegexOptions.Compiled)]
    private static partial Regex UrlIdRegex();

    /// <summary>Extrae el ID de 11 caracteres de una URL de YouTube o de un ID directo.</summary>
    public static string? TryExtract(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
            return null;

        var trimmed = input.Trim();
        if (RawIdRegex().IsMatch(trimmed))
            return trimmed;

        var match = UrlIdRegex().Match(trimmed);
        return match.Success ? match.Groups[1].Value : null;
    }
}

public static class YouTubeCommentFilter
{
    public static IReadOnlyList<YouTubeComment> Apply(
        IReadOnlyList<YouTubeComment> comments,
        string? keyword,
        bool deduplicateByAuthor)
    {
        IEnumerable<YouTubeComment> query = comments
            .Where(c => !string.IsNullOrWhiteSpace(c.AuthorDisplayName));

        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var term = keyword.Trim();
            query = query.Where(c =>
                !string.IsNullOrWhiteSpace(c.Text)
                && c.Text.Contains(term, StringComparison.OrdinalIgnoreCase));
        }

        if (!deduplicateByAuthor)
            return query.ToList();

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var result = new List<YouTubeComment>();
        foreach (var comment in query)
        {
            var key = !string.IsNullOrWhiteSpace(comment.AuthorChannelId)
                ? comment.AuthorChannelId.Trim()
                : comment.AuthorDisplayName.Trim();

            if (seen.Add(key))
                result.Add(comment);
        }

        return result;
    }
}
