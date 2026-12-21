using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Loyalty;

public sealed record CampaignPrize(
    Guid Id,
    Guid CampaignId,
    string Name,
    int PointsCost,
    int Stock,
    bool Active);

public sealed record CampaignSummary(
    LoyaltyCampaignConfig Config,
    DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record CampaignDetail(
    LoyaltyCampaignConfig Config,
    DateTimeOffset? StartsAt,
    DateTimeOffset? EndsAt,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<CampaignBonusRule> BonusRules,
    IReadOnlyList<CampaignBinType> BinTypes,
    IReadOnlyList<CampaignPrize> Prizes);

public sealed record MemberLoyaltySummary(
    Guid CampaignId,
    string MemberKey,
    int Balance,
    int AvailableTickets,
    int TicketCost,
    decimal PointValue,
    IReadOnlyList<CampaignMovement> Movements);

public interface ILoyaltyCampaignRepository
{
    Task<IReadOnlyList<CampaignSummary>> ListCampaignsAsync(Guid accountId, CancellationToken ct);

    Task<Result<CampaignDetail, BaseError>> GetCampaignAsync(Guid accountId, Guid campaignId, CancellationToken ct);

    Task<Result<CampaignSummary, BaseError>> CreateCampaignAsync(
        LoyaltyCampaignConfig config,
        DateTimeOffset? startsAt,
        DateTimeOffset? endsAt,
        DateTimeOffset now,
        CancellationToken ct);

    Task<Result<CampaignSummary, BaseError>> UpdateCampaignAsync(
        LoyaltyCampaignConfig config,
        DateTimeOffset? startsAt,
        DateTimeOffset? endsAt,
        DateTimeOffset now,
        CancellationToken ct);

    Task<Result<CampaignMovement, BaseError>> RecordPurchaseAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        string reference,
        PurchaseInput input,
        string description,
        DateTimeOffset now,
        CancellationToken ct);

    Task<Result<CampaignMovement, BaseError>> RecordInteractionAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        string interactionType,
        int points,
        string reference,
        string description,
        DateTimeOffset now,
        CancellationToken ct);

    Task<Result<MemberLoyaltySummary, BaseError>> GetMemberSummaryAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        DateTimeOffset now,
        CancellationToken ct);

    Task<Result<CampaignMovement, BaseError>> RedeemCashierAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        int points,
        string reference,
        string description,
        DateTimeOffset now,
        CancellationToken ct);

    Task<Result<CampaignMovement, BaseError>> RedeemPrizeAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        Guid prizeId,
        string reference,
        string description,
        DateTimeOffset now,
        CancellationToken ct);

    Task<Result<CampaignMovement, BaseError>> RedeemTicketsAsync(
        Guid accountId,
        Guid campaignId,
        string memberKey,
        int ticketCount,
        string reference,
        string description,
        DateTimeOffset now,
        CancellationToken ct);

    Task<Result<CampaignMovement, BaseError>> VoidMovementAsync(
        Guid accountId,
        Guid campaignId,
        Guid movementId,
        string reason,
        DateTimeOffset now,
        CancellationToken ct);
}
