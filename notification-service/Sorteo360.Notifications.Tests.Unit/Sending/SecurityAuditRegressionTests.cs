using Shouldly;
using Sorteo360.Notifications.Core.Rendering;
using Sorteo360.Notifications.Core.Sending;
using Xunit;

namespace Sorteo360.Notifications.Tests.Unit.Sending;

public sealed class SecurityAuditRegressionTests
{
    [Fact]
    public void SubstitutionEngine_StripsLineBreaksFromLiteralSubjectTemplate()
    {
        var engine = new SubstitutionEngine();
        var rendered = engine.Render(
            "Hola {{nombre}}\r\nBcc: atacante@evil.test",
            "<p>Cuerpo</p>",
            new Dictionary<string, string> { ["nombre"] = "Ana" });

        rendered.Subject.ShouldNotContain("\r");
        rendered.Subject.ShouldNotContain("\n");
        rendered.Subject.ShouldBe("Hola Ana  Bcc: atacante@evil.test");
    }

    [Theory]
    [InlineData("https://sorteo360.do/baja?t=abc", "https://sorteo360.do/baja?t=abc")]
    [InlineData("mailto:bajas@sorteo360.do", "mailto:bajas@sorteo360.do")]
    [InlineData("javascript:alert(1)", null)]
    [InlineData("https://sorteo360.do/baja\r\nX-Injected: 1", null)]
    [InlineData("https://sorteo360.do/baja><injected", null)]
    [InlineData("   ", null)]
    public void UnsubscribeLink_ValidatesSchemeAndRejectsHeaderInjection(string input, string? expected)
    {
        var result = UnsubscribeLink.From(new Dictionary<string, string>
        {
            [UnsubscribeLink.DataKey] = input,
        });

        result.ShouldBe(expected);
    }

    [Fact]
    public void SendQueue_SettleSql_GuardsAgainstOverwritingTerminalWebhookStatuses()
    {
        var field = typeof(Sorteo360.Notifications.Infrastructure.Database.SendQueue)
            .GetField("SettleSql", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static);
        field.ShouldNotBeNull();
        var sql = (string)field.GetValue(null)!;

        sql.ShouldContain("CASE WHEN delivery_status = 'queued' THEN @status ELSE delivery_status END");
        sql.ShouldContain("CASE WHEN delivery_status = 'queued' THEN @nextAttemptAt ELSE NULL END");
        sql.ShouldContain("CASE WHEN delivery_status = 'queued' THEN @lastError ELSE last_error END");
    }
}
