using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Loyalty;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.RaffleEndpoints;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.AccountEndpoints;

public sealed class LoyaltyCampaignEndpoints : IEndpoint
{
    public sealed record UpsertCampaignRequest(
        string Name,
        string Status = CampaignStatus.Draft,
        DateTimeOffset? StartsAt = null,
        DateTimeOffset? EndsAt = null,
        int ExpiryMonths = 12,
        decimal EarnSpendUnit = 100.00m,
        int EarnPointsPerUnit = 1,
        string BonusStacking = BonusStackingMode.Sum,
        decimal PointValue = 1.00m,
        int TicketCost = 1,
        int? DailyCashierRedeemLimitPoints = null,
        int? DailyCashierRedeemMaxTxns = null);

    public sealed record RecordTransactionRequest(
        string MemberKey,
        string Reference,
        decimal Amount,
        string? Description = null,
        string? ProductCode = null,
        string? ProductLine = null,
        string? Brand = null,
        string? CardBin = null,
        string? PaymentMethod = null);

    public sealed record RecordInteractionRequest(
        string MemberKey,
        string InteractionType,
        int Points,
        string Reference,
        string? Description = null);

    public sealed record RedeemCashierRequest(
        string MemberKey,
        int Points,
        string Reference,
        string? Description = null);

    public sealed record RedeemPrizeRequest(
        string MemberKey,
        Guid PrizeId,
        string Reference,
        string? Description = null);

    public sealed record RedeemTicketsRequest(
        string MemberKey,
        int TicketCount,
        string Reference,
        string? Description = null);

    public sealed record VoidMovementRequest(string Reason);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("v{version:apiVersion}/campaigns")
            .WithTags("Loyalty Campaigns");

        group.MapGet("/", HandleList)
            .WithSummary("Lista las campañas de fidelidad de la cuenta.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces<IReadOnlyList<CampaignSummary>>(StatusCodes.Status200OK);

        group.MapPost("/", HandleCreate)
            .WithSummary("Crea una campaña de fidelidad.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces<CampaignSummary>(StatusCodes.Status201Created)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite);

        group.MapGet("/{campaignId:guid}", HandleGet)
            .WithSummary("Obtiene el detalle de una campaña de fidelidad.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .Produces<CampaignDetail>(StatusCodes.Status200OK);

        group.MapPut("/{campaignId:guid}", HandleUpdate)
            .WithSummary("Actualiza la configuración de una campaña de fidelidad.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .Produces<CampaignSummary>(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite);

        group.MapPost("/{campaignId:guid}/transactions", HandleRecordTransaction)
            .WithSummary("Registra una compra (idempotente por reference) y calcula puntos con bonos.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .Produces<CampaignMovement>(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite);

        group.MapPost("/{campaignId:guid}/interactions", HandleRecordInteraction)
            .WithSummary("Acredita puntos por una interacción de evento (idempotente por reference).")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .Produces<CampaignMovement>(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite);

        group.MapGet("/{campaignId:guid}/members/{memberKey}", HandleGetMember)
            .WithSummary("Saldo FIFO disponible y movimientos de un miembro en la campaña.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .Produces<MemberLoyaltySummary>(StatusCodes.Status200OK);

        group.MapPost("/{campaignId:guid}/redeem/cashier", HandleRedeemCashier)
            .WithSummary("Canjea puntos en caja respetando los límites diarios de la campaña.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .Produces<CampaignMovement>(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite);

        group.MapPost("/{campaignId:guid}/redeem/prize", HandleRedeemPrize)
            .WithSummary("Canjea puntos por un premio del catálogo de la campaña.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .Produces<CampaignMovement>(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite);

        group.MapPost("/{campaignId:guid}/redeem/tickets", HandleRedeemTickets)
            .WithSummary("Canjea puntos por boletos según TicketCost de la campaña.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .Produces<CampaignMovement>(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite);

        group.MapPost("/{campaignId:guid}/movements/{movementId:guid}/void", HandleVoidMovement)
            .WithSummary("Anula un movimiento; responde 409 LOYALTY_POINTS_SPENT si el saldo ya fue consumido.")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .Produces<CampaignMovement>(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite);
    }

    private static Guid? RequireAccountId(ICurrentAccount currentAccount) =>
        currentAccount.TryAccountId is { } id && id != Guid.Empty ? id : null;

    private static IResult MissingAccount() =>
        new BaseError("Cuenta no autenticada.", "ACCOUNT_REQUIRED", ErrorKind.Forbidden).ToProblem();

    private static async Task<IResult> HandleList(
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var items = await repo.ListCampaignsAsync(accountId, ct);
        return Results.Ok(items);
    }

    private static async Task<IResult> HandleCreate(
        [FromBody] UpsertCampaignRequest request,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var config = new LoyaltyCampaignConfig(
            Id: Guid.CreateVersion7(),
            AccountId: accountId,
            Name: request.Name,
            Status: request.Status,
            ExpiryMonths: request.ExpiryMonths,
            EarnSpendUnit: request.EarnSpendUnit,
            EarnPointsPerUnit: request.EarnPointsPerUnit,
            BonusStacking: request.BonusStacking,
            PointValue: request.PointValue,
            TicketCost: request.TicketCost,
            DailyCashierRedeemLimitPoints: request.DailyCashierRedeemLimitPoints,
            DailyCashierRedeemMaxTxns: request.DailyCashierRedeemMaxTxns);

        var result = await repo.CreateCampaignAsync(config, request.StartsAt, request.EndsAt, clock.GetUtcNow(), ct);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Created($"/v1/campaigns/{result.Value.Config.Id}", result.Value);
    }

    private static async Task<IResult> HandleGet(
        Guid campaignId,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var result = await repo.GetCampaignAsync(accountId, campaignId, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> HandleUpdate(
        Guid campaignId,
        [FromBody] UpsertCampaignRequest request,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var config = new LoyaltyCampaignConfig(
            Id: campaignId,
            AccountId: accountId,
            Name: request.Name,
            Status: request.Status,
            ExpiryMonths: request.ExpiryMonths,
            EarnSpendUnit: request.EarnSpendUnit,
            EarnPointsPerUnit: request.EarnPointsPerUnit,
            BonusStacking: request.BonusStacking,
            PointValue: request.PointValue,
            TicketCost: request.TicketCost,
            DailyCashierRedeemLimitPoints: request.DailyCashierRedeemLimitPoints,
            DailyCashierRedeemMaxTxns: request.DailyCashierRedeemMaxTxns);

        var result = await repo.UpdateCampaignAsync(config, request.StartsAt, request.EndsAt, clock.GetUtcNow(), ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> HandleRecordTransaction(
        Guid campaignId,
        [FromBody] RecordTransactionRequest request,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var input = new PurchaseInput(
            Amount: request.Amount,
            ProductCode: request.ProductCode,
            ProductLine: request.ProductLine,
            Brand: request.Brand,
            CardBin: request.CardBin,
            PaymentMethod: request.PaymentMethod);

        var result = await repo.RecordPurchaseAsync(
            accountId, campaignId, request.MemberKey, request.Reference, input, request.Description ?? "purchase", clock.GetUtcNow(), ct);

        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> HandleRecordInteraction(
        Guid campaignId,
        [FromBody] RecordInteractionRequest request,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var result = await repo.RecordInteractionAsync(
            accountId, campaignId, request.MemberKey, request.InteractionType, request.Points, request.Reference, request.Description ?? string.Empty, clock.GetUtcNow(), ct);

        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> HandleGetMember(
        Guid campaignId,
        string memberKey,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var result = await repo.GetMemberSummaryAsync(accountId, campaignId, memberKey, clock.GetUtcNow(), ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> HandleRedeemCashier(
        Guid campaignId,
        [FromBody] RedeemCashierRequest request,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var result = await repo.RedeemCashierAsync(
            accountId, campaignId, request.MemberKey, request.Points, request.Reference, request.Description ?? "redeem_cashier", clock.GetUtcNow(), ct);

        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> HandleRedeemPrize(
        Guid campaignId,
        [FromBody] RedeemPrizeRequest request,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var result = await repo.RedeemPrizeAsync(
            accountId, campaignId, request.MemberKey, request.PrizeId, request.Reference, request.Description ?? string.Empty, clock.GetUtcNow(), ct);

        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> HandleRedeemTickets(
        Guid campaignId,
        [FromBody] RedeemTicketsRequest request,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var result = await repo.RedeemTicketsAsync(
            accountId, campaignId, request.MemberKey, request.TicketCount, request.Reference, request.Description ?? string.Empty, clock.GetUtcNow(), ct);

        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> HandleVoidMovement(
        Guid campaignId,
        Guid movementId,
        [FromBody] VoidMovementRequest request,
        ICurrentAccount currentAccount,
        ILoyaltyCampaignRepository repo,
        TimeProvider clock,
        CancellationToken ct)
    {
        if (RequireAccountId(currentAccount) is not { } accountId)
            return MissingAccount();

        var result = await repo.VoidMovementAsync(accountId, campaignId, movementId, request.Reason, clock.GetUtcNow(), ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }
}
