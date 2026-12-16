using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Loyalty;

public static class LoyaltyMovementKind
{
    public const string Purchase = "purchase";
    public const string Redeem = "redeem";
    public const string Adjustment = "adjustment";
}

public sealed record LoyaltyMovement(
    Guid Id,
    Guid AccountId,
    string MemberKey,
    string Kind,
    int PointsDelta,
    string Description,
    string? Reference,
    DateTimeOffset CreatedAt,
    DateTimeOffset? VoidedAt = null,
    string? VoidReason = null);

/// <summary>Libro mayor de puntos, canjes, ajustes anulables y conversión a boletos recurrentes (Oct–Dic 2027).</summary>
public sealed class LoyaltyLedger
{
    private readonly List<LoyaltyMovement> _movements = [];

    public IReadOnlyList<LoyaltyMovement> MovementsOf(Guid accountId, string memberKey)
    {
        var norm = NormalizeKey(memberKey);
        return _movements
            .Where(m => m.AccountId == accountId && m.MemberKey == norm)
            .OrderByDescending(m => m.CreatedAt)
            .ToList();
    }

    public int BalanceOf(Guid accountId, string memberKey)
    {
        var norm = NormalizeKey(memberKey);
        return _movements
            .Where(m => m.AccountId == accountId && m.MemberKey == norm && m.VoidedAt is null)
            .Sum(m => m.PointsDelta);
    }

    public Result<LoyaltyMovement, BaseError> Record(
        Guid accountId,
        string memberKey,
        string kind,
        int points,
        string description,
        string? reference,
        DateTimeOffset now)
    {
        var norm = NormalizeKey(memberKey);
        if (string.IsNullOrWhiteSpace(norm))
            return Result.Failure<LoyaltyMovement, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));

        var cleanKind = (kind ?? string.Empty).Trim().ToLowerInvariant();
        if (cleanKind is not (LoyaltyMovementKind.Purchase or LoyaltyMovementKind.Redeem or LoyaltyMovementKind.Adjustment))
            return Result.Failure<LoyaltyMovement, BaseError>(new BaseError("Tipo de movimiento inválido.", "LOYALTY_INVALID_KIND", ErrorKind.Invalid));

        if (points == 0 || (cleanKind is LoyaltyMovementKind.Purchase or LoyaltyMovementKind.Redeem && points < 0))
            return Result.Failure<LoyaltyMovement, BaseError>(new BaseError("La cantidad de puntos debe ser positiva.", "LOYALTY_INVALID_POINTS", ErrorKind.Invalid));

        var delta = cleanKind == LoyaltyMovementKind.Redeem ? -Math.Abs(points) : points;
        if (delta < 0 && BalanceOf(accountId, norm) + delta < 0)
            return Result.Failure<LoyaltyMovement, BaseError>(new BaseError("Saldo de puntos insuficiente.", "LOYALTY_INSUFFICIENT_BALANCE", ErrorKind.Conflict));

        var movement = new LoyaltyMovement(
            Id: Guid.CreateVersion7(),
            AccountId: accountId,
            MemberKey: norm,
            Kind: cleanKind,
            PointsDelta: delta,
            Description: string.IsNullOrWhiteSpace(description) ? cleanKind : description.Trim(),
            Reference: reference?.Trim(),
            CreatedAt: now);

        _movements.Add(movement);
        return Result.Success<LoyaltyMovement, BaseError>(movement);
    }

    public Result<LoyaltyMovement, BaseError> Void(Guid accountId, Guid movementId, string? reason, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(reason))
            return Result.Failure<LoyaltyMovement, BaseError>(new BaseError("Debe indicar el motivo de anulación.", "LOYALTY_VOID_REASON_REQUIRED", ErrorKind.Invalid));

        var idx = _movements.FindIndex(m => m.Id == movementId && m.AccountId == accountId);
        if (idx < 0)
            return Result.Failure<LoyaltyMovement, BaseError>(new BaseError("El movimiento no existe.", "LOYALTY_MOVEMENT_NOT_FOUND", ErrorKind.NotFound));

        if (_movements[idx].VoidedAt is not null)
            return Result.Success<LoyaltyMovement, BaseError>(_movements[idx]);

        var updated = _movements[idx] with { VoidedAt = now, VoidReason = reason.Trim() };
        _movements[idx] = updated;
        return Result.Success<LoyaltyMovement, BaseError>(updated);
    }

    public static int TicketsFromBalance(int balance, int pointsPerTicket) =>
        pointsPerTicket <= 0 || balance <= 0 ? 0 : balance / pointsPerTicket;

    public List<LoyaltyMovement> Snapshot() => [.. _movements];

    public static LoyaltyLedger Restore(List<LoyaltyMovement>? movements)
    {
        var ledger = new LoyaltyLedger();
        if (movements is not null)
            ledger._movements.AddRange(movements);
        return ledger;
    }

    private static string NormalizeKey(string? key) => key?.Trim().ToLowerInvariant() ?? "";
}
