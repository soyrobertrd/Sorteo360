using Sorteo360.Events.Core.Loyalty;
using Xunit;

namespace Sorteo360.Events.Tests.Unit.Loyalty;

public sealed class LoyaltyCampaignTests
{
    private static LoyaltyCampaignConfig DefaultConfig(
        decimal earnSpendUnit = 100m,
        int earnPointsPerUnit = 1,
        string stacking = BonusStackingMode.Sum,
        int expiryMonths = 12) =>
        new(
            Id: Guid.CreateVersion7(),
            AccountId: Guid.CreateVersion7(),
            Name: "Fidelidad 2027",
            Status: CampaignStatus.Active,
            ExpiryMonths: expiryMonths,
            EarnSpendUnit: earnSpendUnit,
            EarnPointsPerUnit: earnPointsPerUnit,
            BonusStacking: stacking,
            PointValue: 1.00m,
            TicketCost: 5,
            DailyCashierRedeemLimitPoints: 500,
            DailyCashierRedeemMaxTxns: 3);

    [Fact]
    public void Defaults_PointValue_IsOne_And_ExpiryMonths_IsTwelve()
    {
        var config = new LoyaltyCampaignConfig(Guid.NewGuid(), Guid.NewGuid(), "Test");
        Assert.Equal(1.00m, config.PointValue);
        Assert.Equal(12, config.ExpiryMonths);
        Assert.Equal(BonusStackingMode.Sum, config.BonusStacking);
        Assert.Null(config.DailyCashierRedeemLimitPoints);
        Assert.Null(config.DailyCashierRedeemMaxTxns);
    }

    [Theory]
    [InlineData(100, 1, 550, 5)]
    [InlineData(200, 1, 550, 2)]
    [InlineData(300, 2, 650, 4)]
    [InlineData(100, 1, 99.99, 0)]
    public void Calculate_ComputesBasePoints_FromConfigurableSpendUnit(
        decimal spendUnit, int pointsPerUnit, decimal amount, int expectedBase)
    {
        var config = DefaultConfig(spendUnit, pointsPerUnit);
        var result = LoyaltyPointsCalculator.Calculate(config, new PurchaseInput(amount), [], []);

        Assert.True(result.IsSuccess);
        Assert.Equal(expectedBase, result.Value.BasePoints);
        Assert.Equal(0, result.Value.BonusPoints);
        Assert.Equal(expectedBase, result.Value.TotalPoints);
    }

    [Fact]
    public void Calculate_AppliesAllFiveBonusKinds_WithNormalizedExactMatch_SumMode()
    {
        var config = DefaultConfig(100m, 1, BonusStackingMode.Sum);
        var bins = new[]
        {
            new CampaignBinType(Guid.NewGuid(), config.Id, "453914", "VISA_GOLD"),
            new CampaignBinType(Guid.NewGuid(), config.Id, "45391488", "VISA_INFINITE"),
        };
        var rules = new[]
        {
            new CampaignBonusRule(Guid.NewGuid(), config.Id, BonusRuleKind.Product, "SKU-001", FixedPoints: 10),
            new CampaignBonusRule(Guid.NewGuid(), config.Id, BonusRuleKind.ProductLine, "ELECTRO", FixedPoints: 20),
            new CampaignBonusRule(Guid.NewGuid(), config.Id, BonusRuleKind.Brand, "ACME", Multiplier: 2m),
            new CampaignBonusRule(Guid.NewGuid(), config.Id, BonusRuleKind.CardType, "VISA_INFINITE", FixedPoints: 30),
            new CampaignBonusRule(Guid.NewGuid(), config.Id, BonusRuleKind.PaymentMethod, "TRANSFER", FixedPoints: 5),
            new CampaignBonusRule(Guid.NewGuid(), config.Id, BonusRuleKind.Product, "SKU-0012", FixedPoints: 999), // non-exact
        };

        var input = new PurchaseInput(
            Amount: 1000m, // base = 10
            ProductCode: "  sku-001 ",
            ProductLine: "electro",
            Brand: " Acme ",
            CardBin: "45391488",
            PaymentMethod: "transfer");

        var result = LoyaltyPointsCalculator.Calculate(config, input, rules, bins);

        Assert.True(result.IsSuccess);
        Assert.Equal("VISA_INFINITE", result.Value.ResolvedCardType);
        Assert.Equal(10, result.Value.BasePoints);
        // 10 (product) + 20 (product_line) + 10 (brand 2x -> +1x base) + 30 (card_type) + 5 (payment_method) = 75
        Assert.Equal(75, result.Value.BonusPoints);
        Assert.Equal(85, result.Value.TotalPoints);
        Assert.Equal(5, result.Value.AppliedBonuses.Count);
    }

    [Fact]
    public void Calculate_MaxStacking_AppliesOnlyHighestBonus()
    {
        var config = DefaultConfig(100m, 1, BonusStackingMode.Max);
        var rules = new[]
        {
            new CampaignBonusRule(Guid.NewGuid(), config.Id, BonusRuleKind.Product, "SKU-1", FixedPoints: 15),
            new CampaignBonusRule(Guid.NewGuid(), config.Id, BonusRuleKind.Brand, "SONY", FixedPoints: 40),
        };

        var result = LoyaltyPointsCalculator.Calculate(
            config,
            new PurchaseInput(500m, ProductCode: "SKU-1", Brand: "SONY"),
            rules,
            []);

        Assert.True(result.IsSuccess);
        Assert.Equal(5, result.Value.BasePoints);
        Assert.Equal(40, result.Value.BonusPoints);
        Assert.Equal(45, result.Value.TotalPoints);
        Assert.Single(result.Value.AppliedBonuses);
    }

    [Theory]
    [InlineData("45391")]            // too short
    [InlineData("453914889")]        // too long
    [InlineData("4539148812345678")] // full PAN rejected
    [InlineData("4539AB")]           // non-digits
    public void NormalizeBin_RejectsInvalidBinsAndFullPan(string invalidBin)
    {
        var result = LoyaltyPointsCalculator.NormalizeBin(invalidBin);
        Assert.True(result.IsFailure);
        Assert.Equal("LOYALTY_INVALID_BIN", result.Error.Code);
    }

    [Fact]
    public void ResolveCardType_UsesLongestMatchingPrefix()
    {
        var campaignId = Guid.NewGuid();
        var bins = new[]
        {
            new CampaignBinType(Guid.NewGuid(), campaignId, "453914", "VISA_CLASSIC"),
            new CampaignBinType(Guid.NewGuid(), campaignId, "4539148", "VISA_PLATINUM"),
            new CampaignBinType(Guid.NewGuid(), campaignId, "45391488", "VISA_SIGNATURE"),
        };

        Assert.Equal("VISA_CLASSIC", LoyaltyPointsCalculator.ResolveCardType("45391400", bins));
        Assert.Equal("VISA_PLATINUM", LoyaltyPointsCalculator.ResolveCardType("45391480", bins));
        Assert.Equal("VISA_SIGNATURE", LoyaltyPointsCalculator.ResolveCardType("45391488", bins));
        Assert.Null(LoyaltyPointsCalculator.ResolveCardType("510000", bins));
    }

    [Fact]
    public void Ledger_RedeemFifo_And_ExpireDue_WorkChronologically()
    {
        var config = DefaultConfig(expiryMonths: 12);
        var ledger = new CampaignLedger();
        var t0 = new DateTimeOffset(2027, 1, 1, 0, 0, 0, TimeSpan.Zero);

        var p1 = ledger.RecordPurchase(config, "MEM-1", "ref-1", new PointsCalculation(100, 0, 100, null, []), "Compra 1", t0);
        var p2 = ledger.RecordPurchase(config, "MEM-1", "ref-2", new PointsCalculation(50, 0, 50, null, []), "Compra 2", t0.AddMonths(2));
        Assert.True(p1.IsSuccess);
        Assert.True(p2.IsSuccess);

        // Idempotent replay by reference
        var replay = ledger.RecordPurchase(config, "MEM-1", "ref-1", new PointsCalculation(999, 0, 999, null, []), "Replay", t0);
        Assert.True(replay.IsSuccess);
        Assert.Equal(p1.Value.Id, replay.Value.Id);

        // Redeem 120 -> consumes 100 from p1 (oldest expiry) and 20 from p2
        var redeem = ledger.RedeemFifo(config, "MEM-1", CampaignMovementKind.RedeemCashier, 120, "rdm-1", "Pago en caja", t0.AddMonths(3));
        Assert.True(redeem.IsSuccess);
        Assert.Equal(30, ledger.BalanceOf(config.Id, "MEM-1", t0.AddMonths(3)));

        // Advance past p2 expiry (14 months from t0)
        var expired = ledger.ExpireDue(config.Id, t0.AddMonths(15));
        Assert.Single(expired);
        Assert.Equal(-30, expired[0].PointsDelta);
        Assert.Equal(CampaignMovementKind.Expiry, expired[0].Kind);
        Assert.Equal(0, ledger.BalanceOf(config.Id, "MEM-1", t0.AddMonths(15)));
    }

    [Fact]
    public void Ledger_VoidPurchase_BlocksNegativeBalance_WithLoyaltyPointsSpent()
    {
        var config = DefaultConfig();
        var ledger = new CampaignLedger();
        var t0 = new DateTimeOffset(2027, 1, 1, 0, 0, 0, TimeSpan.Zero);

        var p1 = ledger.RecordPurchase(config, "MEM-1", "ref-1", new PointsCalculation(100, 0, 100, null, []), "Compra 1", t0);
        var p2 = ledger.RecordPurchase(config, "MEM-1", "ref-2", new PointsCalculation(50, 0, 50, null, []), "Compra 2", t0.AddDays(1));
        Assert.True(p1.IsSuccess);
        Assert.True(p2.IsSuccess);

        var redeem = ledger.RedeemFifo(config, "MEM-1", CampaignMovementKind.RedeemPrize, 40, "rdm-1", "Premio", t0.AddDays(2));
        Assert.True(redeem.IsSuccess);

        // p1 was partially spent -> blocked with LOYALTY_POINTS_SPENT
        var voidSpent = ledger.VoidPurchase(config.Id, p1.Value.Id, "Error de facturación", t0.AddDays(3));
        Assert.True(voidSpent.IsFailure);
        Assert.Equal("LOYALTY_POINTS_SPENT", voidSpent.Error.Code);

        // p2 is untouched -> void succeeds
        var voidUnspent = ledger.VoidPurchase(config.Id, p2.Value.Id, "Devolución", t0.AddDays(3));
        Assert.True(voidUnspent.IsSuccess);
        Assert.NotNull(voidUnspent.Value.VoidedAt);
    }
}
