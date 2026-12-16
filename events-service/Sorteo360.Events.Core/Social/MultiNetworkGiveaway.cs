using System.Text.RegularExpressions;

namespace Sorteo360.Events.Core.Social;

public sealed record SocialCommentEntry(
    string Network,
    string Handle,
    string? DisplayName = null,
    string? Text = null);

/// <summary>Filtro y deduplicación para Giveaway multi-red (YouTube, Instagram, Facebook, TikTok, X — S10/S11).</summary>
public static partial class MultiNetworkGiveaway
{
    public static readonly IReadOnlySet<string> SupportedNetworks = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "youtube", "instagram", "facebook", "tiktok", "x"
    };

    [GeneratedRegex(@"@[A-Za-z0-9._]{2,30}", RegexOptions.Compiled)]
    private static partial Regex MentionRegex();

    public static int CountMentions(string? text) =>
        string.IsNullOrWhiteSpace(text)
            ? 0
            : MentionRegex().Matches(text).Select(m => m.Value.ToLowerInvariant()).Distinct().Count();

    public static IReadOnlyList<SocialCommentEntry> FilterAndDeduplicate(
        IReadOnlyList<SocialCommentEntry> entries,
        string? keyword = null,
        int minMentions = 0,
        bool deduplicateAcrossNetworks = true)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var result = new List<SocialCommentEntry>();

        foreach (var raw in entries)
        {
            if (string.IsNullOrWhiteSpace(raw.Handle))
                continue;

            var network = string.IsNullOrWhiteSpace(raw.Network) ? "social" : raw.Network.Trim().ToLowerInvariant();
            var handle = raw.Handle.Trim().TrimStart('@');
            if (string.IsNullOrWhiteSpace(handle))
                continue;

            if (!string.IsNullOrWhiteSpace(keyword))
            {
                if (string.IsNullOrWhiteSpace(raw.Text)
                    || !raw.Text.Contains(keyword.Trim(), StringComparison.OrdinalIgnoreCase))
                    continue;
            }

            if (minMentions > 0 && CountMentions(raw.Text) < minMentions)
                continue;

            var dedupeKey = deduplicateAcrossNetworks
                ? handle.ToLowerInvariant()
                : $"{network}:{handle.ToLowerInvariant()}";

            if (seen.Add(dedupeKey))
            {
                result.Add(new SocialCommentEntry(
                    Network: network,
                    Handle: $"@{handle}",
                    DisplayName: string.IsNullOrWhiteSpace(raw.DisplayName) ? $"@{handle}" : raw.DisplayName.Trim(),
                    Text: raw.Text));
            }
        }

        return result;
    }
}
