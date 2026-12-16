using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Loyalty;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.RaffleEndpoints;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.AccountEndpoints;

public sealed class LoyaltyEndpoints : IEndpoint
{
    public sealed record RecordMovementRequest(
        string MemberKey,
        string Kind,
        int Points,
        string Description,
        string? Reference = null);

    public sealed record VoidMovementRequest(string Reason);

    private static readonly PersistentModality<LoyaltyLedger, List<LoyaltyMovement>> Ledgers =
        new("loyalty", l => l.Snapshot(), LoyaltyLedger.Restore);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/loyalty/movements", HandleRecord)
            .WithSummary("Registra un movimiento de puntos de fidelidad.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithTags("Loyalty");

        app.MapPost("v{version:apiVersion}/loyalty/movements/{movementId:guid}/void", HandleVoid)
            .WithSummary("Anula un movimiento de puntos de fidelidad.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithTags("Loyalty");

        app.MapGet("v{version:apiVersion}/loyalty/members/{memberKey}", HandleGetMember)
            .WithSummary("Saldo e historial de puntos de un miembro.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithTags("Loyalty");
    }

    private static async Task<IResult> HandleRecord(
        [FromBody] RecordMovementRequest request,
        ICurrentAccount currentAccount,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var key = currentAccount.AccountId.ToString();
        var ledger = await Ledgers.GetOrCreateAsync(store, key, () => new LoyaltyLedger(), now, cancellationToken);
        LoyaltyMovement movement;
        lock (ledger)
        {
            var res = ledger.Record(
                currentAccount.AccountId,
                request.MemberKey,
                request.Kind,
                request.Points,
                request.Description,
                request.Reference,
                now);
            if (res.IsFailure)
                return res.Error.ToProblem();
            movement = res.Value;
        }

        await Ledgers.SaveAsync(store, key, ledger, now, cancellationToken);
        return Results.Ok(movement);
    }

    private static async Task<IResult> HandleVoid(
        Guid movementId,
        [FromBody] VoidMovementRequest request,
        ICurrentAccount currentAccount,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var key = currentAccount.AccountId.ToString();
        var ledger = await Ledgers.GetAsync(store, key, cancellationToken);
        if (ledger is null)
            return new Sorteo360.Platform.Errors.BaseError("El movimiento no existe.", "LOYALTY_MOVEMENT_NOT_FOUND", Sorteo360.Platform.Errors.ErrorKind.NotFound).ToProblem();
        LoyaltyMovement movement;
        lock (ledger)
        {
            var res = ledger.Void(currentAccount.AccountId, movementId, request.Reason, now);
            if (res.IsFailure)
                return res.Error.ToProblem();
            movement = res.Value;
        }

        await Ledgers.SaveAsync(store, key, ledger, now, cancellationToken);
        return Results.Ok(movement);
    }

    private static async Task<IResult> HandleGetMember(
        string memberKey,
        [FromQuery] int pointsPerTicket,
        ICurrentAccount currentAccount,
        IModalityStateStore store,
        CancellationToken cancellationToken)
    {
        var ledger = await Ledgers.GetAsync(store, currentAccount.AccountId.ToString(), cancellationToken)
            ?? new LoyaltyLedger();
        lock (ledger)
        {
            var balance = ledger.BalanceOf(currentAccount.AccountId, memberKey);
            var movements = ledger.MovementsOf(currentAccount.AccountId, memberKey);
            var unit = pointsPerTicket > 0 ? pointsPerTicket : 100;
            return Results.Ok(new
            {
                MemberKey = memberKey.Trim().ToLowerInvariant(),
                Balance = balance,
                AvailableTickets = LoyaltyLedger.TicketsFromBalance(balance, unit),
                PointsPerTicket = unit,
                Movements = movements,
            });
        }
    }
}
