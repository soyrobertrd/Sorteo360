using Shouldly;
using Sorteo360.Events.Core.Ingest;

namespace Sorteo360.Events.Tests.Unit.Ingest;

public sealed class IngestHelpersTests
{
    [Fact]
    public void RetryDelayForAttempt_FollowsExponentialBackoff()
    {
        IngestHelpers.RetryDelayForAttempt(1).ShouldBe(TimeSpan.FromSeconds(5));
        IngestHelpers.RetryDelayForAttempt(2).ShouldBe(TimeSpan.FromSeconds(15));
        IngestHelpers.RetryDelayForAttempt(3).ShouldBe(TimeSpan.FromSeconds(45));
        IngestHelpers.RetryDelayForAttempt(4).ShouldBe(TimeSpan.FromMinutes(2));
        IngestHelpers.RetryDelayForAttempt(5).ShouldBe(TimeSpan.FromMinutes(5));
    }

    [Theory]
    [InlineData("juan.perez@banreservas.do", "ju***@banreservas.do")]
    [InlineData("a@b.do", "a***@b.do")]
    [InlineData("EMP-12345678", "EMP***5678")]
    [InlineData("E-55", "E-55")]
    [InlineData("", "(sin identificador)")]
    [InlineData(null, "(sin identificador)")]
    public void MaskIdentifier_HidesPiiConsistently(string? raw, string expected)
    {
        IngestHelpers.MaskIdentifier(raw).ShouldBe(expected);
    }
}
