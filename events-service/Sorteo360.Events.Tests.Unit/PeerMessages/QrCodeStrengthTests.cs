using Shouldly;
using Sorteo360.Events.Core.Raffles;

namespace Sorteo360.Events.Tests.Unit.PeerMessages;

public sealed class QrCodeStrengthTests
{
    [Theory]
    [InlineData("1234", true)]
    [InlineData("0000000000", true)]
    [InlineData("ababababab", true)]
    [InlineData("100234", true)]
    [InlineData("4829103756", true)]
    [InlineData("QR-LAURA", false)]
    [InlineData("k3Zp9xQ2mW7v", false)]
    [InlineData("demo-entrada-0000000000000000000000000000000", false)]
    public void IsWeak_flags_short_repeated_and_numeric_codes(string code, bool weak) =>
        QrCodeStrength.IsWeak(code).ShouldBe(weak);
}
