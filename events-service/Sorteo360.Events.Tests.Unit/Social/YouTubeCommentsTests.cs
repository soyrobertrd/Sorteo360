using Shouldly;
using Sorteo360.Events.Core.Social;

namespace Sorteo360.Events.Tests.Unit.Social;

public sealed class YouTubeCommentsTests
{
    [Theory]
    [InlineData("dQw4w9WgXcQ", "dQw4w9WgXcQ")]
    [InlineData("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ")]
    [InlineData("https://youtu.be/dQw4w9WgXcQ?t=10", "dQw4w9WgXcQ")]
    [InlineData("https://www.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ")]
    [InlineData("https://www.youtube.com/live/dQw4w9WgXcQ", "dQw4w9WgXcQ")]
    [InlineData("not-a-valid-url", null)]
    [InlineData("", null)]
    public void TryExtract_ParsesVideoIdFromUrlsAndRawIds(string input, string? expected)
    {
        YouTubeVideoId.TryExtract(input).ShouldBe(expected);
    }

    [Fact]
    public void Apply_FiltersByKeywordAndDeduplicatesByAuthorChannelId()
    {
        var comments = new[]
        {
            new YouTubeComment("UC_1", "Ana Pérez", "¡Quiero participar #Sorteo360!"),
            new YouTubeComment("UC_1", "Ana Pérez", "Segundo comentario #sorteo360"),
            new YouTubeComment("UC_2", "Luis Gómez", "Excelente video"),
            new YouTubeComment("UC_3", "María Cruz", "Participando con #SORTEO360"),
        };

        var result = YouTubeCommentFilter.Apply(comments, "#sorteo360", deduplicateByAuthor: true);

        result.Count.ShouldBe(2);
        result.Select(c => c.AuthorChannelId).ShouldBe(["UC_1", "UC_3"]);
    }
}
