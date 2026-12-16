using Shouldly;
using Sorteo360.Events.Core.Referrals;

namespace Sorteo360.Events.Tests.Unit.Referrals;

public sealed class ReferralRulesTests
{
    [Fact]
    public void ValidateReferral_RejectsSelfReferral()
    {
        var result = ReferralRules.ValidateReferral("ana@ejemplo.com", "ANA@EJEMPLO.COM", 1);
        result.IsFailure.ShouldBeTrue();
        result.Error.Code.ShouldBe("REFERRAL_SELF_NOT_ALLOWED");
    }

    [Fact]
    public void ValidateReferral_RejectsInvalidEmail()
    {
        var result = ReferralRules.ValidateReferral("ana@ejemplo.com", "sin-arroba", 1);
        result.IsFailure.ShouldBeTrue();
        result.Error.Code.ShouldBe("REFERRAL_INVALID_EMAIL");
    }

    [Theory]
    [InlineData(1, 10, 1)]
    [InlineData(10, 10, 1)]
    [InlineData(11, 10, 0)]
    [InlineData(20, 10, 0)]
    public void BonusTicketsToAward_EnforcesCap(int currentTickets, int cap, int expectedBonus)
    {
        ReferralRules.BonusTicketsToAward(currentTickets, cap).ShouldBe(expectedBonus);
    }
}
