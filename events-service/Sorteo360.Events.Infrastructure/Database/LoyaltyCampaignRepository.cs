using System.Text.Json;
using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Loyalty;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class LoyaltyCampaignRepository(EventsDbContext db) : ILoyaltyCampaignRepository
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<CampaignSummary>> ListCampaignsAsync(Guid accountId, CancellationToken ct)
    {
        var rows = await db.Campaigns
            .AsNoTracking()
            .Where(c => c.AccountId == accountId)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(ct);

        return rows.Select(ToSummary).ToList();
    }

    public async Task<Result<CampaignDetail, BaseError>> GetCampaignAsync(Guid accountId, Guid campaignId, CancellationToken ct)
    {
        var campaign = await db.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == campaignId && c.AccountId == accountId, ct);

        if (campaign is null)
            return CampaignNotFound<CampaignDetail>();

        var bonusRules = await db.CampaignBonusRules
            .AsNoTracking()
            .Where(r => r.CampaignId == campaignId && r.AccountId == accountId)
            .OrderBy(r => r.Kind)
            .ThenBy(r => r.MatchValue)
            .Select(r => new CampaignBonusRule(r.Id, r.CampaignId, r.Kind, r.MatchValue, r.Multiplier, r.FixedPoints, r.Active))
            .ToListAsync(ct);

        var binTypes = await db.CampaignBinTypes
            .AsNoTracking()
            .Where(b => b.CampaignId == campaignId && b.AccountId == accountId)
            .OrderBy(b => b.BinPrefix)
            .Select(b => new CampaignBinType(b.Id, b.CampaignId, b.BinPrefix, b.CardType))
            .ToListAsync(ct);

        var prizes = await db.CampaignPrizes
            .AsNoTracking()
            .Where(p => p.CampaignId == campaignId && p.AccountId == accountId)
            .OrderBy(p => p.Name)
            .Select(p => new CampaignPrize(p.Id, p.CampaignId, p.Name, p.PointsCost, p.Stock, p.Active))
            .ToListAsync(ct);

        return Result.Success<CampaignDetail, BaseError>(new CampaignDetail(
            ToConfig(campaign),
            campaign.StartsAt,
            campaign.EndsAt,
            campaign.CreatedAt,
            campaign.UpdatedAt,
            bonusRules,
            binTypes,
            prizes));
    }

    public async Task<Result<CampaignSummary, BaseError>> CreateCampaignAsync(
        LoyaltyCampaignConfig config,
        DateTimeOffset? startsAt,
        DateTimeOffset? endsAt,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var validation = ValidateConfig(config);
        if (validation.IsFailure)
            return Result.Failure<CampaignSummary, BaseError>(validation.Error);

        var entity = new LoyaltyCampaignData
        {
            Id = config.Id == Guid.Empty ? Guid.CreateVersion7() : config.Id,
            AccountId = config.AccountId,
            Name = config.Name.Trim(),
            Status = NormalizeStatus(config.Status),
            StartsAt = startsAt,
            EndsAt = endsAt,
            ExpiryMonths = config.ExpiryMonths,
            EarnSpendUnit = config.EarnSpendUnit,
            EarnPointsPerUnit = config.EarnPointsPerUnit,
            BonusStacking = BonusStackingMode.Normalize(config.BonusStacking),
            PointValue = config.PointValue,
            TicketCost = config.TicketCost,
            DailyCashierRedeemLimitPoints = config.DailyCashierRedeemLimitPoints,
            DailyCashierRedeemMaxTxns = config.DailyCashierRedeemMaxTxns,
            CreatedAt = now,
            UpdatedAt = now,
        };

        db.Campaigns.Add(entity);
        await db.SaveChangesAsync(ct);

        return Result.Success<CampaignSummary, BaseError>(ToSummary(entity));
    }

    public async Task<Result<CampaignSummary, BaseError>> UpdateCampaignAsync(
        LoyaltyCampaignConfig config,
        DateTimeOffset? startsAt,
        DateTimeOffset? endsAt,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var validation = ValidateConfig(config);
        if (validation.IsFailure)
            return Result.Failure<CampaignSummary, BaseError>(validation.Error);

        var entity = await db.Campaigns
            .FirstOrDefaultAsync(c => c.Id == config.Id && c.AccountId == config.AccountId, ct);

        if (entity is null)
            return CampaignNotFound<CampaignSummary>();

        entity.Name = config.Name.Trim();
        entity.Status = NormalizeStatus(config.Status);
        entity.StartsAt = startsAt;
        entity.EndsAt = endsAt;
        entity.ExpiryMonths = config.ExpiryMonths;
        entity.EarnSpendUnit = config.EarnSpendUnit;
        entity.EarnPointsPerUnit = config.EarnPointsPerUnit;
        entity.BonusStacking = BonusStackingMode.Normalize(config.BonusStacking);
        entity.PointValue = config.PointValue;
        entity.TicketCost = config.TicketCost;
        entity.DailyCashierRedeemLimitPoints = config.DailyCashierRedeemLimitPoints;
        entity.DailyCashierRedeemMaxTxns = config.DailyCashierRedeemMaxTxns;
        entity.UpdatedAt = now;

        await db.SaveChangesAsync(ct);

        return Result.Success<CampaignSummary, BaseError>(ToSummary(entity));
    }

    public async Task<Result<CampaignMovement, BaseError>> RecordPurchaseAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        string reference,
        PurchaseInput input,
        string description,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var normMember = NormalizeMemberKey(memberKey);
        if (normMember.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));

        var normRef = reference?.Trim() ?? string.Empty;
        if (normRef.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar la referencia de la transacción.", "LOYALTY_REFERENCE_REQUIRED", ErrorKind.Invalid));

        var campaign = await db.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == campaignId && c.AccountId == accountId, ct);

        if (campaign is null)
            return CampaignNotFound<CampaignMovement>();

        var existing = await db.LoyaltyMovements
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.CampaignId == campaignId && m.AccountId == accountId && m.Reference == normRef, ct);

        if (existing is not null)
            return Result.Success<CampaignMovement, BaseError>(ToMovement(existing));

        var rules = await db.CampaignBonusRules
            .AsNoTracking()
            .Where(r => r.CampaignId == campaignId && r.AccountId == accountId && r.Active)
            .Select(r => new CampaignBonusRule(r.Id, r.CampaignId, r.Kind, r.MatchValue, r.Multiplier, r.FixedPoints, r.Active))
            .ToListAsync(ct);

        var binTypes = await db.CampaignBinTypes
            .AsNoTracking()
            .Where(b => b.CampaignId == campaignId && b.AccountId == accountId)
            .Select(b => new CampaignBinType(b.Id, b.CampaignId, b.BinPrefix, b.CardType))
            .ToListAsync(ct);

        var config = ToConfig(campaign);
        var calcResult = LoyaltyPointsCalculator.Calculate(config, input, rules, binTypes);
        if (calcResult.IsFailure)
            return Result.Failure<CampaignMovement, BaseError>(calcResult.Error);

        var calc = calcResult.Value;
        if (calc.TotalPoints <= 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("La compra no generó puntos positivos.", "LOYALTY_INVALID_POINTS", ErrorKind.Invalid));

        var expiryMonths = config.ExpiryMonths > 0 ? config.ExpiryMonths : 12;
        var entity = new LoyaltyMovementData
        {
            Id = Guid.CreateVersion7(),
            CampaignId = campaignId,
            AccountId = accountId,
            MemberKey = normMember,
            Kind = CampaignMovementKind.Purchase,
            PointsDelta = calc.TotalPoints,
            Remaining = calc.TotalPoints,
            Breakdown = JsonSerializer.Serialize(calc, JsonOptions),
            Reference = normRef,
            Description = string.IsNullOrWhiteSpace(description) ? CampaignMovementKind.Purchase : description.Trim(),
            ExpiresAt = now.AddMonths(expiryMonths),
            CreatedAt = now,
        };

        db.LoyaltyMovements.Add(entity);
        await db.SaveChangesAsync(ct);

        return Result.Success<CampaignMovement, BaseError>(ToMovement(entity));
    }

    public async Task<Result<CampaignMovement, BaseError>> RecordInteractionAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        string interactionType,
        int points,
        string reference,
        string description,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var normMember = NormalizeMemberKey(memberKey);
        if (normMember.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));

        var normRef = reference?.Trim() ?? string.Empty;
        if (normRef.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar la referencia de la interacción.", "LOYALTY_REFERENCE_REQUIRED", ErrorKind.Invalid));

        if (points <= 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("La cantidad de puntos debe ser positiva.", "LOYALTY_INVALID_POINTS", ErrorKind.Invalid));

        var campaign = await db.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == campaignId && c.AccountId == accountId, ct);

        if (campaign is null)
            return CampaignNotFound<CampaignMovement>();

        var existing = await db.LoyaltyMovements
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.CampaignId == campaignId && m.AccountId == accountId && m.Reference == normRef, ct);

        if (existing is not null)
            return Result.Success<CampaignMovement, BaseError>(ToMovement(existing));

        var expiryMonths = campaign.ExpiryMonths > 0 ? campaign.ExpiryMonths : 12;
        var type = string.IsNullOrWhiteSpace(interactionType) ? CampaignMovementKind.Interaction : interactionType.Trim().ToLowerInvariant();
        var entity = new LoyaltyMovementData
        {
            Id = Guid.CreateVersion7(),
            CampaignId = campaignId,
            AccountId = accountId,
            MemberKey = normMember,
            Kind = CampaignMovementKind.Interaction,
            PointsDelta = points,
            Remaining = points,
            Reference = normRef,
            Description = string.IsNullOrWhiteSpace(description) ? type : description.Trim(),
            ExpiresAt = now.AddMonths(expiryMonths),
            CreatedAt = now,
        };

        db.LoyaltyMovements.Add(entity);
        await db.SaveChangesAsync(ct);

        return Result.Success<CampaignMovement, BaseError>(ToMovement(entity));
    }

    public async Task<Result<MemberLoyaltySummary, BaseError>> GetMemberSummaryAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var normMember = NormalizeMemberKey(memberKey);
        if (normMember.Length == 0)
            return Result.Failure<MemberLoyaltySummary, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));

        var campaign = await db.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == campaignId && c.AccountId == accountId, ct);

        if (campaign is null)
            return CampaignNotFound<MemberLoyaltySummary>();

        var rows = await db.LoyaltyMovements
            .AsNoTracking()
            .Where(m => m.CampaignId == campaignId && m.AccountId == accountId && m.MemberKey == normMember)
            .OrderByDescending(m => m.CreatedAt)
            .ToListAsync(ct);

        var balance = rows
            .Where(m => m.VoidedAt is null && m.Remaining > 0 && (m.ExpiresAt is null || m.ExpiresAt > now))
            .Sum(m => m.Remaining);

        var ticketCost = campaign.TicketCost > 0 ? campaign.TicketCost : 1;

        return Result.Success<MemberLoyaltySummary, BaseError>(new MemberLoyaltySummary(
            CampaignId: campaignId,
            MemberKey: normMember,
            Balance: balance,
            AvailableTickets: balance / ticketCost,
            TicketCost: ticketCost,
            PointValue: campaign.PointValue,
            Movements: rows.Select(ToMovement).ToList()));
    }

    public async Task<Result<CampaignMovement, BaseError>> RedeemCashierAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        int points,
        string reference,
        string description,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var normMember = NormalizeMemberKey(memberKey);
        var normRef = reference?.Trim() ?? string.Empty;
        if (normMember.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));
        if (normRef.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar la referencia del canje.", "LOYALTY_REFERENCE_REQUIRED", ErrorKind.Invalid));
        if (points <= 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("La cantidad de puntos debe ser positiva.", "LOYALTY_INVALID_POINTS", ErrorKind.Invalid));

        var campaign = await db.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == campaignId && c.AccountId == accountId, ct);

        if (campaign is null)
            return CampaignNotFound<CampaignMovement>();

        var existing = await db.LoyaltyMovements
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.CampaignId == campaignId && m.AccountId == accountId && m.Reference == normRef, ct);

        if (existing is not null)
            return Result.Success<CampaignMovement, BaseError>(ToMovement(existing));

        if (campaign.DailyCashierRedeemLimitPoints is not null || campaign.DailyCashierRedeemMaxTxns is not null)
        {
            var dayStart = new DateTimeOffset(now.UtcDateTime.Date, TimeSpan.Zero);
            var dayEnd = dayStart.AddDays(1);

            var todayCashier = await db.LoyaltyMovements
                .AsNoTracking()
                .Where(m => m.CampaignId == campaignId
                            && m.AccountId == accountId
                            && m.MemberKey == normMember
                            && m.Kind == CampaignMovementKind.RedeemCashier
                            && m.VoidedAt == null
                            && m.CreatedAt >= dayStart
                            && m.CreatedAt < dayEnd)
                .Select(m => m.PointsDelta)
                .ToListAsync(ct);

            var usedTxns = todayCashier.Count;
            var usedPoints = todayCashier.Sum(p => Math.Abs(p));

            if (campaign.DailyCashierRedeemMaxTxns is { } maxTxns && usedTxns + 1 > maxTxns)
                return Result.Failure<CampaignMovement, BaseError>(new BaseError(
                    $"Se alcanzó el límite diario de transacciones de canje en caja ({maxTxns}).",
                    "LOYALTY_DAILY_LIMIT_EXCEEDED",
                    ErrorKind.Conflict));

            if (campaign.DailyCashierRedeemLimitPoints is { } maxPoints && usedPoints + points > maxPoints)
                return Result.Failure<CampaignMovement, BaseError>(new BaseError(
                    $"Se excede el límite diario de puntos para canje en caja ({maxPoints}).",
                    "LOYALTY_DAILY_LIMIT_EXCEEDED",
                    ErrorKind.Conflict));
        }

        return await ConsumeFifoAndSaveAsync(
            accountId, campaignId, normMember, CampaignMovementKind.RedeemCashier, points, normRef, description, now, ct);
    }

    public async Task<Result<CampaignMovement, BaseError>> RedeemPrizeAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        Guid prizeId,
        string reference,
        string description,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var normMember = NormalizeMemberKey(memberKey);
        var normRef = reference?.Trim() ?? string.Empty;
        if (normMember.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));
        if (normRef.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar la referencia del canje.", "LOYALTY_REFERENCE_REQUIRED", ErrorKind.Invalid));

        var campaign = await db.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == campaignId && c.AccountId == accountId, ct);

        if (campaign is null)
            return CampaignNotFound<CampaignMovement>();

        var existing = await db.LoyaltyMovements
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.CampaignId == campaignId && m.AccountId == accountId && m.Reference == normRef, ct);

        if (existing is not null)
            return Result.Success<CampaignMovement, BaseError>(ToMovement(existing));

        var prize = await db.CampaignPrizes
            .FirstOrDefaultAsync(p => p.Id == prizeId && p.CampaignId == campaignId && p.AccountId == accountId, ct);

        if (prize is null || !prize.Active)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("El premio no existe o no está activo.", "LOYALTY_PRIZE_NOT_FOUND", ErrorKind.NotFound));

        if (prize.Stock <= 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("El premio no tiene stock disponible.", "LOYALTY_PRIZE_OUT_OF_STOCK", ErrorKind.Conflict));

        var desc = string.IsNullOrWhiteSpace(description) ? $"Canje premio: {prize.Name}" : description.Trim();
        var result = await ConsumeFifoAndSaveAsync(
            accountId, campaignId, normMember, CampaignMovementKind.RedeemPrize, prize.PointsCost, normRef, desc, now, ct,
            onBeforeSave: () =>
            {
                prize.Stock -= 1;
                prize.UpdatedAt = now;
            });

        return result;
    }

    public async Task<Result<CampaignMovement, BaseError>> RedeemTicketsAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        int ticketCount,
        string reference,
        string description,
        DateTimeOffset now,
        CancellationToken ct)
    {
        var normMember = NormalizeMemberKey(memberKey);
        var normRef = reference?.Trim() ?? string.Empty;
        if (normMember.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el identificador del miembro.", "LOYALTY_MEMBER_REQUIRED", ErrorKind.Invalid));
        if (normRef.Length == 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar la referencia del canje.", "LOYALTY_REFERENCE_REQUIRED", ErrorKind.Invalid));
        if (ticketCount <= 0)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("La cantidad de boletos debe ser positiva.", "LOYALTY_INVALID_TICKETS", ErrorKind.Invalid));

        var campaign = await db.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == campaignId && c.AccountId == accountId, ct);

        if (campaign is null)
            return CampaignNotFound<CampaignMovement>();

        var existing = await db.LoyaltyMovements
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.CampaignId == campaignId && m.AccountId == accountId && m.Reference == normRef, ct);

        if (existing is not null)
            return Result.Success<CampaignMovement, BaseError>(ToMovement(existing));

        var ticketCost = campaign.TicketCost > 0 ? campaign.TicketCost : 1;
        var pointsRequired = checked(ticketCount * ticketCost);
        var desc = string.IsNullOrWhiteSpace(description) ? $"Canje de {ticketCount} boleto(s)" : description.Trim();

        return await ConsumeFifoAndSaveAsync(
            accountId, campaignId, normMember, CampaignMovementKind.RedeemTickets, pointsRequired, normRef, desc, now, ct);
    }

    public async Task<Result<CampaignMovement, BaseError>> VoidMovementAsync(
        Guid accountId,
        Guid campaignId,
        Guid movementId,
        string reason,
        DateTimeOffset now,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(reason))
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Debe indicar el motivo de anulación.", "LOYALTY_VOID_REASON_REQUIRED", ErrorKind.Invalid));

        var target = await db.LoyaltyMovements
            .FirstOrDefaultAsync(m => m.Id == movementId && m.CampaignId == campaignId && m.AccountId == accountId, ct);

        if (target is null)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("El movimiento no existe.", "LOYALTY_MOVEMENT_NOT_FOUND", ErrorKind.NotFound));

        if (target.VoidedAt is not null)
            return Result.Success<CampaignMovement, BaseError>(ToMovement(target));

        if (target.PointsDelta > 0 && target.Remaining < target.PointsDelta)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError(
                "No se puede anular un movimiento cuyos puntos ya fueron gastados o vencidos.",
                "LOYALTY_POINTS_SPENT",
                ErrorKind.Conflict));

        target.VoidedAt = now;
        target.VoidReason = reason.Trim();
        target.Remaining = 0;

        await db.SaveChangesAsync(ct);

        return Result.Success<CampaignMovement, BaseError>(ToMovement(target));
    }

    private async Task<Result<CampaignMovement, BaseError>> ConsumeFifoAndSaveAsync(
        Guid accountId,
        Guid campaignId,
        string normMember,
        string kind,
        int points,
        string normRef,
        string description,
        DateTimeOffset now,
        CancellationToken ct,
        Action? onBeforeSave = null)
    {
        var lots = await db.LoyaltyMovements
            .Where(m => m.CampaignId == campaignId
                        && m.AccountId == accountId
                        && m.MemberKey == normMember
                        && m.VoidedAt == null
                        && m.Remaining > 0
                        && (m.ExpiresAt == null || m.ExpiresAt > now))
            .OrderBy(m => m.ExpiresAt ?? DateTimeOffset.MaxValue)
            .ThenBy(m => m.CreatedAt)
            .ToListAsync(ct);

        var available = lots.Sum(l => l.Remaining);
        if (available < points)
            return Result.Failure<CampaignMovement, BaseError>(new BaseError("Saldo de puntos insuficiente.", "LOYALTY_INSUFFICIENT_BALANCE", ErrorKind.Conflict));

        var remainingToConsume = points;
        foreach (var lot in lots)
        {
            if (remainingToConsume <= 0)
                break;

            var take = Math.Min(lot.Remaining, remainingToConsume);
            lot.Remaining -= take;
            remainingToConsume -= take;
        }

        var movement = new LoyaltyMovementData
        {
            Id = Guid.CreateVersion7(),
            CampaignId = campaignId,
            AccountId = accountId,
            MemberKey = normMember,
            Kind = kind,
            PointsDelta = -points,
            Remaining = 0,
            Reference = normRef,
            Description = string.IsNullOrWhiteSpace(description) ? kind : description.Trim(),
            CreatedAt = now,
        };

        onBeforeSave?.Invoke();
        db.LoyaltyMovements.Add(movement);
        await db.SaveChangesAsync(ct);

        return Result.Success<CampaignMovement, BaseError>(ToMovement(movement));
    }

    private static Result<bool, BaseError> ValidateConfig(LoyaltyCampaignConfig config)
    {
        if (string.IsNullOrWhiteSpace(config.Name))
            return Result.Failure<bool, BaseError>(new BaseError("El nombre de la campaña es obligatorio.", "LOYALTY_NAME_REQUIRED", ErrorKind.Invalid));
        if (config.ExpiryMonths <= 0)
            return Result.Failure<bool, BaseError>(new BaseError("Los meses de vencimiento deben ser mayores que cero.", "LOYALTY_INVALID_CONFIG", ErrorKind.Invalid));
        if (config.EarnSpendUnit <= 0 || config.EarnPointsPerUnit <= 0)
            return Result.Failure<bool, BaseError>(new BaseError("La unidad de consumo y puntos por unidad deben ser mayores que cero.", "LOYALTY_INVALID_CONFIG", ErrorKind.Invalid));
        if (config.PointValue <= 0 || config.TicketCost <= 0)
            return Result.Failure<bool, BaseError>(new BaseError("El valor del punto y el costo del boleto deben ser mayores que cero.", "LOYALTY_INVALID_CONFIG", ErrorKind.Invalid));
        if (!BonusStackingMode.IsValid(config.BonusStacking))
            return Result.Failure<bool, BaseError>(new BaseError("Modo de acumulación de bonos inválido (use 'sum' o 'max').", "LOYALTY_INVALID_CONFIG", ErrorKind.Invalid));
        if (config.DailyCashierRedeemLimitPoints is <= 0 || config.DailyCashierRedeemMaxTxns is <= 0)
            return Result.Failure<bool, BaseError>(new BaseError("Los límites diarios de canje en caja deben ser mayores que cero.", "LOYALTY_INVALID_CONFIG", ErrorKind.Invalid));

        return Result.Success<bool, BaseError>(true);
    }

    private static string NormalizeStatus(string? status)
    {
        var s = (status ?? string.Empty).Trim().ToLowerInvariant();
        return s is CampaignStatus.Draft or CampaignStatus.Active or CampaignStatus.Paused or CampaignStatus.Closed
            ? s
            : CampaignStatus.Draft;
    }

    private static string NormalizeMemberKey(string? key) => key?.Trim().ToLowerInvariant() ?? string.Empty;

    private static Result<T, BaseError> CampaignNotFound<T>() =>
        Result.Failure<T, BaseError>(new BaseError("La campaña no existe.", "LOYALTY_CAMPAIGN_NOT_FOUND", ErrorKind.NotFound));

    private static LoyaltyCampaignConfig ToConfig(LoyaltyCampaignData c) =>
        new(
            Id: c.Id,
            AccountId: c.AccountId,
            Name: c.Name,
            Status: c.Status,
            ExpiryMonths: c.ExpiryMonths,
            EarnSpendUnit: c.EarnSpendUnit,
            EarnPointsPerUnit: c.EarnPointsPerUnit,
            BonusStacking: c.BonusStacking,
            PointValue: c.PointValue,
            TicketCost: c.TicketCost,
            DailyCashierRedeemLimitPoints: c.DailyCashierRedeemLimitPoints,
            DailyCashierRedeemMaxTxns: c.DailyCashierRedeemMaxTxns);

    private static CampaignSummary ToSummary(LoyaltyCampaignData c) =>
        new(ToConfig(c), c.StartsAt, c.EndsAt, c.CreatedAt, c.UpdatedAt);

    private static CampaignMovement ToMovement(LoyaltyMovementData m) =>
        new(
            Id: m.Id,
            CampaignId: m.CampaignId,
            AccountId: m.AccountId,
            MemberKey: m.MemberKey,
            Kind: m.Kind,
            PointsDelta: m.PointsDelta,
            Remaining: m.Remaining,
            Description: m.Description,
            Reference: m.Reference,
            CreatedAt: m.CreatedAt,
            ExpiresAt: m.ExpiresAt,
            VoidedAt: m.VoidedAt,
            VoidReason: m.VoidReason,
            Breakdown: string.IsNullOrWhiteSpace(m.Breakdown)
                ? null
                : JsonSerializer.Deserialize<PointsCalculation>(m.Breakdown, JsonOptions));
}
