using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Loyalty;

/// <summary>
/// Cálculo puro de puntos de lealtad: base por unidad de consumo, bonos con modo sum/max
/// y resolución de tipo de tarjeta por prefijo BIN más largo (6 a 8 dígitos; nunca PAN).
/// </summary>
public static class LoyaltyPointsCalculator
{
    public const int MinBinLength = 6;
    public const int MaxBinLength = 8;

    public static string NormalizeMatchValue(string? value) =>
        (value ?? string.Empty).Trim().ToUpperInvariant();

    /// <summary>
    /// Valida y normaliza un BIN de 6 a 8 dígitos numéricos. Rechaza cualquier valor más largo (ej. PAN).
    /// </summary>
    public static Result<string, BaseError> NormalizeBin(string? rawBin)
    {
        if (string.IsNullOrWhiteSpace(rawBin))
            return Result.Failure<string, BaseError>(new BaseError("El BIN no puede estar vacío.", "LOYALTY_INVALID_BIN", ErrorKind.Invalid));

        var trimmed = rawBin.Trim();
        if (trimmed.Length < MinBinLength || trimmed.Length > MaxBinLength)
            return Result.Failure<string, BaseError>(new BaseError($"El BIN debe tener entre {MinBinLength} y {MaxBinLength} dígitos (nunca PAN completo).", "LOYALTY_INVALID_BIN", ErrorKind.Invalid));

        for (var i = 0; i < trimmed.Length; i++)
        {
            if (trimmed[i] < '0' || trimmed[i] > '9')
                return Result.Failure<string, BaseError>(new BaseError("El BIN solo puede contener dígitos.", "LOYALTY_INVALID_BIN", ErrorKind.Invalid));
        }

        return Result.Success<string, BaseError>(trimmed);
    }

    /// <summary>
    /// Resuelve el tipo de tarjeta usando el prefijo BIN más largo que coincida.
    /// </summary>
    public static string? ResolveCardType(string? normalizedBin, IReadOnlyList<CampaignBinType>? binTypes)
    {
        if (string.IsNullOrWhiteSpace(normalizedBin) || binTypes is null || binTypes.Count == 0)
            return null;

        CampaignBinType? best = null;
        foreach (var entry in binTypes)
        {
            var prefix = entry.BinPrefix?.Trim() ?? string.Empty;
            if (prefix.Length == 0)
                continue;

            if (!normalizedBin.StartsWith(prefix, StringComparison.Ordinal))
                continue;

            if (best is null || prefix.Length > (best.BinPrefix?.Trim().Length ?? 0))
                best = entry;
        }

        return best is null ? null : NormalizeMatchValue(best.CardType);
    }

    public static Result<PointsCalculation, BaseError> Calculate(
        LoyaltyCampaignConfig config,
        PurchaseInput input,
        IReadOnlyList<CampaignBonusRule>? rules,
        IReadOnlyList<CampaignBinType>? binTypes)
    {
        if (input.Amount < 0)
            return Result.Failure<PointsCalculation, BaseError>(new BaseError("El monto de la compra no puede ser negativo.", "LOYALTY_INVALID_AMOUNT", ErrorKind.Invalid));

        string? normalizedBin = null;
        if (!string.IsNullOrWhiteSpace(input.CardBin))
        {
            var binResult = NormalizeBin(input.CardBin);
            if (binResult.IsFailure)
                return Result.Failure<PointsCalculation, BaseError>(binResult.Error);

            normalizedBin = binResult.Value;
        }

        var resolvedCardType = ResolveCardType(normalizedBin, binTypes);

        var basePoints = config.EarnSpendUnit <= 0 || config.EarnPointsPerUnit <= 0 || input.Amount == 0
            ? 0
            : (int)Math.Floor(input.Amount / config.EarnSpendUnit) * config.EarnPointsPerUnit;

        var candidates = new List<BonusBreakdownItem>();
        if (rules is not null && rules.Count > 0)
        {
            var productCode = NormalizeMatchValue(input.ProductCode);
            var productLine = NormalizeMatchValue(input.ProductLine);
            var brand = NormalizeMatchValue(input.Brand);
            var paymentMethod = NormalizeMatchValue(input.PaymentMethod);

            foreach (var rule in rules)
            {
                if (!rule.Active)
                    continue;

                var kind = BonusRuleKind.Normalize(rule.Kind);
                var expected = NormalizeMatchValue(rule.MatchValue);
                if (expected.Length == 0)
                    continue;

                var matched = kind switch
                {
                    BonusRuleKind.Product => productCode.Length > 0 && productCode == expected,
                    BonusRuleKind.ProductLine => productLine.Length > 0 && productLine == expected,
                    BonusRuleKind.Brand => brand.Length > 0 && brand == expected,
                    BonusRuleKind.CardType => resolvedCardType is not null && resolvedCardType == expected,
                    BonusRuleKind.PaymentMethod => paymentMethod.Length > 0 && paymentMethod == expected,
                    _ => false,
                };

                if (!matched)
                    continue;

                var multBonus = rule.Multiplier is > 1m
                    ? (int)Math.Floor(basePoints * (rule.Multiplier.Value - 1m))
                    : 0;
                var fixedBonus = rule.FixedPoints is > 0 ? rule.FixedPoints.Value : 0;
                var totalRuleBonus = multBonus + fixedBonus;

                if (totalRuleBonus > 0)
                {
                    candidates.Add(new BonusBreakdownItem(rule.Id, kind, expected, totalRuleBonus));
                }
            }
        }

        var stacking = BonusStackingMode.Normalize(config.BonusStacking);
        IReadOnlyList<BonusBreakdownItem> applied;
        int bonusPoints;

        if (stacking == BonusStackingMode.Max)
        {
            var best = candidates.OrderByDescending(c => c.BonusPoints).FirstOrDefault();
            applied = best is null ? [] : [best];
            bonusPoints = best?.BonusPoints ?? 0;
        }
        else
        {
            applied = candidates;
            bonusPoints = candidates.Sum(c => c.BonusPoints);
        }

        return Result.Success<PointsCalculation, BaseError>(new PointsCalculation(
            BasePoints: basePoints,
            BonusPoints: bonusPoints,
            TotalPoints: basePoints + bonusPoints,
            ResolvedCardType: resolvedCardType,
            AppliedBonuses: applied));
    }
}
