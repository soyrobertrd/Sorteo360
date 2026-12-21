namespace Sorteo360.Events.Core.Loyalty;

public static class CampaignStatus
{
    public const string Draft = "draft";
    public const string Active = "active";
    public const string Paused = "paused";
    public const string Closed = "closed";
}

public static class BonusRuleKind
{
    public const string Product = "product";
    public const string ProductLine = "product_line";
    public const string Brand = "brand";
    public const string CardType = "card_type";
    public const string PaymentMethod = "payment_method";

    public static bool IsValid(string? kind) =>
        Normalize(kind) is Product or ProductLine or Brand or CardType or PaymentMethod;

    public static string Normalize(string? kind) =>
        (kind ?? string.Empty).Trim().ToLowerInvariant();
}

public static class BonusStackingMode
{
    public const string Sum = "sum";
    public const string Max = "max";

    public static bool IsValid(string? mode) =>
        Normalize(mode) is Sum or Max;

    public static string Normalize(string? mode) =>
        (mode ?? string.Empty).Trim().ToLowerInvariant();
}

public static class CampaignMovementKind
{
    public const string Purchase = "purchase";
    public const string Interaction = "interaction";
    public const string RedeemTickets = "redeem_tickets";
    public const string RedeemPrize = "redeem_prize";
    public const string RedeemCashier = "redeem_cashier";
    public const string Adjustment = "adjustment";
    public const string Expiry = "expiry";

    public static bool IsValid(string? kind) =>
        Normalize(kind) is Purchase or Interaction or RedeemTickets or RedeemPrize or RedeemCashier or Adjustment or Expiry;

    public static string Normalize(string? kind) =>
        (kind ?? string.Empty).Trim().ToLowerInvariant();
}

public sealed record LoyaltyCampaignConfig(
    Guid Id,
    Guid AccountId,
    string Name,
    string Status = CampaignStatus.Draft,
    int ExpiryMonths = 12,
    decimal EarnSpendUnit = 100.00m,
    int EarnPointsPerUnit = 1,
    string BonusStacking = BonusStackingMode.Sum,
    decimal PointValue = 1.00m,
    int TicketCost = 1,
    int? DailyCashierRedeemLimitPoints = null,
    int? DailyCashierRedeemMaxTxns = null);

public sealed record CampaignBonusRule(
    Guid Id,
    Guid CampaignId,
    string Kind,
    string MatchValue,
    decimal? Multiplier = null,
    int? FixedPoints = null,
    bool Active = true);

public sealed record CampaignBinType(
    Guid Id,
    Guid CampaignId,
    string BinPrefix,
    string CardType);

public sealed record PurchaseInput(
    decimal Amount,
    string? ProductCode = null,
    string? ProductLine = null,
    string? Brand = null,
    string? CardBin = null,
    string? PaymentMethod = null);

public sealed record BonusBreakdownItem(
    Guid RuleId,
    string Kind,
    string MatchValue,
    int BonusPoints);

public sealed record PointsCalculation(
    int BasePoints,
    int BonusPoints,
    int TotalPoints,
    string? ResolvedCardType,
    IReadOnlyList<BonusBreakdownItem> AppliedBonuses);

public sealed record CampaignMovement(
    Guid Id,
    Guid CampaignId,
    Guid AccountId,
    string MemberKey,
    string Kind,
    int PointsDelta,
    int Remaining,
    string Description,
    string? Reference,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ExpiresAt = null,
    DateTimeOffset? VoidedAt = null,
    string? VoidReason = null,
    PointsCalculation? Breakdown = null);
