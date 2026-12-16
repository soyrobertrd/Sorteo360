using Shouldly;
using Sorteo360.Events.Core.Raffles;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class RaffleFingerprintTests
{
    [Fact]
    public void Compute_IsDeterministicRegardlessOfInputOrder()
    {
        var eventId = Guid.Parse("11111111-1111-1111-1111-111111111111");

        var p1 = (Guid.Parse("00000000-0000-0000-0000-000000000010"), "Ana Pérez", 3);
        var p2 = (Guid.Parse("00000000-0000-0000-0000-000000000020"), "Luis Gómez", 1);

        var fpA = RaffleFingerprint.Compute(eventId, [p1, p2]);
        var fpB = RaffleFingerprint.Compute(eventId, [p2, p1]);

        fpA.Sha256.ShouldBe(fpB.Sha256);
        fpA.Sha256.Length.ShouldBe(64);
        fpA.TotalTickets.ShouldBe(4);
    }

    [Fact]
    public void VerificationCodeOf_ProducesStableFormattedCode()
    {
        var code = RaffleFingerprint.VerificationCodeOf(
            Guid.Parse("22222222-2222-2222-2222-222222222222"),
            Guid.Parse("11111111-1111-1111-1111-111111111111"),
            DateTimeOffset.FromUnixTimeSeconds(1797200000));

        code.ShouldStartWith("S360-");
        code.Length.ShouldBe(14);
    }
}
