using System.Text.Json;
using Shouldly;
using Sorteo360.Events.Core.Branding;

namespace Sorteo360.Events.Tests.Unit.Branding;

public sealed class ScreenTemplateRulesTests
{
    private static JsonElement Json(string text) => JsonDocument.Parse(text).RootElement.Clone();

    [Fact]
    public void Normalize_Fails_WhenTheTemplateIsNotAnObject()
    {
        var result = ScreenTemplateRules.Normalize(Json("[1]"), null);

        result.IsFailure.ShouldBeTrue();
        result.Error.Code.ShouldBe("SCREEN_TEMPLATE_INVALID");
    }

    [Fact]
    public void Normalize_DropsTheCustomScreenSentByTheCompany_WhenNoKeyIsAssigned()
    {
        var result = ScreenTemplateRules.Normalize(Json("""{"formato":"16:9","pantallaPropia":"otra-empresa"}"""), null);

        result.IsSuccess.ShouldBeTrue();
        ScreenTemplateRules.CustomScreenOf(result.Value).ShouldBeNull();
        result.Value.ShouldContain("formato");
    }

    [Fact]
    public void Normalize_SetsTheAssignedKey_WhenThePlatformGivesOne()
    {
        var result = ScreenTemplateRules.Normalize(Json("""{"pantallaPropia":"otra"}"""), "minimalista");

        ScreenTemplateRules.CustomScreenOf(result.Value).ShouldBe("minimalista");
    }

    [Theory]
    [InlineData("Mayus")]
    [InlineData("../x")]
    [InlineData("-guion")]
    public void Normalize_RefusesTheKey_WhenItIsNotLowercaseSlug(string key)
    {
        ScreenTemplateRules.Normalize(Json("{}"), key).IsFailure.ShouldBeTrue();
    }

    [Fact]
    public void Normalize_Fails_WhenTheTemplateExceedsTheLimit()
    {
        var big = new string('a', ScreenTemplateRules.MaxBytes);

        ScreenTemplateRules.Normalize(Json($$"""{"x":"{{big}}"}"""), null).IsFailure.ShouldBeTrue();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("no es json")]
    [InlineData("""{"pantallaPropia":5}""")]
    public void CustomScreenOf_ReturnsNull_WhenThereIsNoValidKey(string? json)
    {
        ScreenTemplateRules.CustomScreenOf(json).ShouldBeNull();
    }
}
