using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Loyalty;

/// <summary>
/// Libro mayor por lotes con vencimiento FIFO, idempotencia por referencia dentro de la campaña
/// y anulación que bloquea saldo negativo (<c>LOYALTY_POINTS_SPENT</c>).
/// </summary>
public sealed class CampaignLedger
{
    private readonly List<CampaignMovement> _movements = [];

    public IReadOnlyList<CampaignMovement> Movements => _movements;

    public int BalanceOf(Guid campaignId, string memberKey, DateTimeOffset now)
    {
        var norm = NormalizeKey(memberKey);
        return _movements
            .Where(m => m.CampaignId == campaignId
                        && m.MemberKey == norm
                        && m.VoidedAt is null
                        && m.Remaining > 0
                        && (m.ExpiresAt is null || m.ExpiresAt > now))
            .Sum(m => m.Remaining);
    }

    public Result<CampaignMovement, BaseError> RecordPurchase(
        LoyaltyCampaignConfig config,
        string memberKey,
        string reference,
        PointsCalculation calculation,
        string description,
        DateTimeOffset now)
    {
        var normMember = NormalizeKey(memberKey);
        if (string.IsNullOrWhiteSpace(normMember))
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));

        var normRef = reference?.Trim() ?? string.Empty;
        if (normRef.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar la referencia de la transacción.", "LOYALTY_REFERENCE_REQUIRED", ErrorKind.Invalid));

        var existing = _movements.FirstOrDefault(m => m.CampaignId == config.Id && m.Reference == normRef);
        if (existing is not null)
            return Result.Success<CampaignMovement, BaseError>(existing);

        if (calculation.TotalPoints <= 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("La compra no generó puntos positivos.", "LOYALTY_INVALID_POINTS", ErrorKind.Invalid));

        var expiryMonths = config.ExpiryMonths > 0 ? config.ExpiryMonths : 12;
        var movement = new CampaignMovement(
            Id: Guid.CreateVersion7(),
            CampaignId: config.Id,
            AccountId: config.AccountId,
            MemberKey: normMember,
            Kind: CampaignMovementKind.Purchase,
            PointsDelta: calculation.TotalPoints,
            Remaining: calculation.TotalPoints,
            Description: string.IsNullOrWhiteSpace(description) ? CampaignMovementKind.Purchase : description.Trim(),
            Reference: normRef,
            CreatedAt: now,
            ExpiresAt: now.AddMonths(expiryMonths),
            Breakdown: calculation);

        _movements.Add(movement);
        return Result.Success<CampaignMovement, BaseError>(movement);
    }

    public Result<CampaignMovement, BaseError> RedeemFifo(
        LoyaltyCampaignConfig config,
        string memberKey,
        string kind,
        int points,
        string reference,
        string description,
        DateTimeOffset now)
    {
        var normMember = NormalizeKey(memberKey);
        if (string.IsNullOrWhiteSpace(normMember))
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));

        var normKind = CampaignMovementKind.Normalize(kind);
        if (normKind is not (CampaignMovementKind.RedeemTickets or CampaignMovementKind.RedeemPrize or CampaignMovementKind.RedeemCashier))
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Tipo de canje inválido.", "LOYALTY_INVALID_KIND", ErrorKind.Invalid));

        var normRef = reference?.Trim() ?? string.Empty;
        if (normRef.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar la referencia del canje.", "LOYALTY_REFERENCE_REQUIRED", ErrorKind.Invalid));

        var existing = _movements.FirstOrDefault(m => m.CampaignId == config.Id && m.Reference == normRef);
        if (existing is not null)
            return Result.Success<CampaignMovement, BaseError>(existing);

        if (points <= 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("La cantidad de puntos debe ser positiva.", "LOYALTY_INVALID_POINTS", ErrorKind.Invalid));

        if (BalanceOf(config.Id, normMember, now) < points)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Saldo de puntos insuficiente.", "LOYALTY_INSUFFICIENT_BALANCE", ErrorKind.Conflict));

        var toConsume = points;
        var lotIndices = _movements
            .Select((m, idx) => (m, idx))
            .Where(x => x.m.CampaignId == config.Id
                        && x.m.MemberKey == normMember
                        && x.m.VoidedAt is null
                        && x.m.Remaining > 0
                        && (x.m.ExpiresAt is null || x.m.ExpiresAt > now))
            .OrderBy(x => x.m.ExpiresAt ?? DateTimeOffset.MaxValue)
            .ThenBy(x => x.m.CreatedAt)
            .Select(x => x.idx)
            .ToList();

        foreach (var idx in lotIndices)
        {
            if (toConsume <= 0)
                break;

            var lot = _movements[idx];
            var take = Math.Min(lot.Remaining, toConsume);
            _movements[idx] = lot with { Remaining = lot.Remaining - take };
            toConsume -= take;
        }

        var redeem = new CampaignMovement(
            Id: Guid.CreateVersion7(),
            CampaignId: config.Id,
            AccountId: config.AccountId,
            MemberKey: normMember,
            Kind: normKind,
            PointsDelta: -points,
            Remaining: 0,
            Description: string.IsNullOrWhiteSpace(description) ? normKind : description.Trim(),
            Reference: normRef,
            CreatedAt: now);

        _movements.Add(redeem);
        return Result.Success<CampaignMovement, BaseError>(redeem);
    }

    public IReadOnlyList<CampaignMovement> ExpireDue(Guid campaignId, DateTimeOffset now)
    {
        var expired = new List<CampaignMovement>();
        for (var i = 0; i < _movements.Count; i++)
        {
            var lot = _movements[i];
            if (lot.CampaignId != campaignId || lot.VoidedAt is not null || lot.Remaining <= 0)
                continue;

            if (lot.ExpiresAt is null || lot.ExpiresAt > now)
                continue;

            var expiredPoints = lot.Remaining;
            _movements[i] = lot with { Remaining = 0 };

            var expiryMovement = new CampaignMovement(
                Id: Guid.CreateVersion7(),
                CampaignId: lot.CampaignId,
                AccountId: lot.AccountId,
                MemberKey: lot.MemberKey,
                Kind: CampaignMovementKind.Expiry,
                PointsDelta: -expiredPoints,
                Remaining: 0,
                Description: $"Vencimiento de lote {lot.Reference ?? lot.Id.ToString()}",
                Reference: $"expiry:{lot.Id}",
                CreatedAt: now);

            _movements.Add(expiryMovement);
            expired.Add(expiryMovement);
        }

        return expired;
    }

    public Result<CampaignMovement, BaseError> VoidPurchase(
        Guid campaignId,
        Guid movementId,
        string? reason,
        DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(reason))
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el motivo de anulación.", "LOYALTY_VOID_REASON_REQUIRED", ErrorKind.Invalid));

        var idx = _movements.FindIndex(m => m.Id == movementId && m.CampaignId == campaignId);
        if (idx < 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("El movimiento no existe.", "LOYALTY_MOVEMENT_NOT_FOUND", ErrorKind.NotFound));

        var target = _movements[idx];
        if (target.VoidedAt is not null)
            return Result.Success<CampaignMovement, BaseError>(target);

        if (target.PointsDelta > 0 && target.Remaining < target.PointsDelta)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("No se puede anular una compra cuyos puntos ya fueron gastados o vencidos.", "LOYALTY_POINTS_SPENT", ErrorKind.Conflict));

        var updated = target with
        {
            VoidedAt = now,
            VoidReason = reason.Trim(),
            Remaining = 0,
        };
        _movements[idx] = updated;
        return Result.Success<CampaignMovement, BaseError>(updated);
    }

    private static string NormalizeKey(string? key) => key?.Trim().ToLowerInvariant() ?? string.Empty;
}
