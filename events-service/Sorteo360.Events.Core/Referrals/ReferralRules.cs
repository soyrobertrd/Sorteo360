using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Referrals;

/// <summary>Reglas de negocio y anti-fraude para referidos (S12).</summary>
public static class ReferralRules
{
    public const int DefaultMaxBonusTickets = 10;

    public static UnitResult<BaseError> ValidateReferral(
        string? referrerEmail,
        string referredEmail,
        int currentReferrerTickets,
        int maxBonusTickets = DefaultMaxBonusTickets)
    {
        var normalizedReferred = referredEmail.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(normalizedReferred) || !normalizedReferred.Contains('@'))
        {
            return UnitResult.Failure(new BaseError(
                "El correo del referido no es válido.",
                "REFERRAL_INVALID_EMAIL",
                ErrorKind.Invalid));
        }

        if (!string.IsNullOrWhiteSpace(referrerEmail)
            && string.Equals(referrerEmail.Trim(), normalizedReferred, StringComparison.OrdinalIgnoreCase))
        {
            return UnitResult.Failure(new BaseError(
                "Un participante no puede referirse a sí mismo.",
                "REFERRAL_SELF_NOT_ALLOWED",
                ErrorKind.Invalid));
        }

        return UnitResult.Success<BaseError>();
    }

    /// <summary>Calcula cuántos boletos extra sumar (+1 si no alcanzó el tope, 0 si ya lo alcanzó).</summary>
    public static int BonusTicketsToAward(int currentReferrerTickets, int maxBonusTickets = DefaultMaxBonusTickets)
    {
        var cap = Math.Max(1, maxBonusTickets);
        // 1 boleto base + hasta `cap` boletos por referidos.
        return currentReferrerTickets < 1 + cap ? 1 : 0;
    }
}
