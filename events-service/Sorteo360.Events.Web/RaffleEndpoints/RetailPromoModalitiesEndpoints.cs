using System.Collections.Concurrent;
using CSharpFunctionalExtensions;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class RetailPromoModalitiesEndpoints : IEndpoint
{
    public sealed record ConfigureAlbumRequest(IReadOnlyList<string>? Pieces, IReadOnlyList<AlbumPieceInfo>? DetailedPieces = null);
    public sealed record ClaimAlbumPieceRequest(string FullName, string Email, string PieceId);
    public sealed record ConfigureJackpotRequest(decimal BaseAmount, string Currency = "DOP");
    public sealed record RolloverJackpotRequest(decimal UnclaimedAmount, string Reason);
    public sealed record ClaimJackpotRequest(string WinnerName);
    public sealed record MintPinsRequest(int Count = 100, string? Prefix = null, int? MaxPinsPerPerson = null);
    public sealed record RedeemPinRequest(string Pin, string FullName, string Email);
    public sealed record ConfigureMultiplierRuleRequest(
        decimal UnitAmount = 1000m,
        IReadOnlyList<string>? AlliedCardBins = null,
        int AlliedCardMultiplier = 2,
        IReadOnlyList<string>? SponsorSkus = null,
        int SponsorSkuBonusTickets = 1,
        int MaxTicketsPerPurchase = 50);

    public sealed record MultipliedPurchaseRequest(
        string FullName,
        string Email,
        decimal PurchaseAmount,
        decimal UnitAmount = 1000m,
        string? CardBin = null,
        IReadOnlyList<string>? AlliedCardBins = null,
        int AlliedCardMultiplier = 2,
        IReadOnlyList<string>? PurchasedSkus = null,
        IReadOnlyList<string>? SponsorSkus = null,
        int SponsorSkuBonusTickets = 1,
        int MaxTicketsPerPurchase = 50);

    private static readonly PersistentModality<CollectibleAlbumTracker, CollectibleAlbumTracker.State> Albums =
        new("album", a => a.Snapshot(), CollectibleAlbumTracker.Restore);
    private static readonly PersistentModality<JackpotPool, JackpotPool.State> Jackpots =
        new("jackpot", p => p.Snapshot(), JackpotPool.Restore);
    private static readonly PersistentModality<PromoPinVault, PromoPinVault.State> PinVaults =
        new("promo-pins", v => v.Snapshot(), PromoPinVault.Restore);
    private static readonly PersistentModality<PurchaseMultiplierRule, PurchaseMultiplierRuleState> MultiplierRules =
        new("multiplier-rule", PurchaseMultiplierRuleState.From, PurchaseMultiplierRuleState.Restore);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/album", HandleConfigureAlbum)
            .WithSummary("Configura el álbum de piezas.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/public/events/{eventId:guid}/album", HandleGetAlbumBoardPublic)
            .WithSummary("El álbum de piezas, para el público.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/album/claim", HandleClaimPieceAsync)
            .WithSummary("Reclama una pieza del álbum.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/raffle/jackpot", HandleConfigureJackpot)
            .WithSummary("Configura el pozo acumulado.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/jackpot/rollover", HandleRolloverJackpot)
            .WithSummary("Pasa el pozo acumulado al siguiente sorteo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/jackpot/claim", HandleClaimJackpot)
            .WithSummary("Entrega el pozo acumulado.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/raffle/jackpot", HandleGetJackpot)
            .WithSummary("El estado del pozo acumulado.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/promo-pins/mint", HandleMintPins)
            .WithSummary("Genera PIN promocionales.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/promo-pins/stats", HandleGetPinStats)
            .WithSummary("Estadísticas de los PIN promocionales.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/promo-pins/redeem", HandleRedeemPinAsync)
            .WithSummary("Canjea un PIN promocional.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/raffle/purchase-multiplier-rule", HandleSaveMultiplierRule)
            .WithSummary("Guarda la regla de multiplicador por compra.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/raffle/purchase-multiplier-rule", HandleGetMultiplierRule)
            .WithSummary("La regla de multiplicador por compra.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/modalities/multiplied-purchase", HandleMultipliedPurchaseAsync)
            .WithSummary("Sortea con boletos multiplicados por compra.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");
    }

    private static async Task<IResult> HandleConfigureAlbum(
        Guid eventId, [FromBody] ConfigureAlbumRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var album = request.DetailedPieces is { Count: > 0 }
            ? new CollectibleAlbumTracker(request.DetailedPieces)
            : new CollectibleAlbumTracker(request.Pieces ?? []);
        await Albums.PutAsync(store, eventId.ToString(), album, clock.GetUtcNow(), cancellationToken);
        return Results.Ok(new { EventId = eventId, album.TotalPieces, Board = album.GetBoard(null) });
    }

    private static async Task<IResult> HandleGetAlbumBoardPublic(
        Guid eventId, [FromQuery] string? email, IModalityStateStore store, CancellationToken cancellationToken)
    {
        var album = await Albums.GetAsync(store, eventId.ToString(), cancellationToken);
        if (album is null)
            return new BaseError("El álbum coleccionable no está configurado.", "ALBUM_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        lock (album)
        {
            var board = album.GetBoard(email);
            return Results.Ok(new
            {
                EventId = eventId,
                board.Pieces,
                board.CollectedIds,
                board.CollectedCount,
                board.TotalPieces,
                board.ProgressPercent,
                board.Completed,
                album.CompletedCollectors,
            });
        }
    }

    private static async Task<IResult> HandleClaimPieceAsync(
        Guid eventId,
        [FromBody] ClaimAlbumPieceRequest request,
        IRaffleParticipantRepository participants,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.FullName))
            return new BaseError("Debe indicar el nombre completo.", "ALBUM_NAME_REQUIRED", ErrorKind.Invalid).ToProblem();

        var album = await Albums.GetAsync(store, eventId.ToString(), cancellationToken);
        if (album is null)
            return new BaseError("El álbum coleccionable no está configurado.", "ALBUM_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        CollectibleAlbumTracker.State before;
        Result<(int CollectedCount, int TotalPieces, bool Completed), BaseError> res;
        AlbumProgressView board;
        lock (album)
        {
            before = album.Snapshot();
            res = album.ClaimPiece(request.Email, request.PieceId);
            board = album.GetBoard(request.Email);
        }

        if (res.IsFailure)
            return res.Error.ToProblem();

        if (res.Value.Completed)
        {
            var imported = await participants.ImportAsync(
                eventId,
                [new RaffleParticipantInput(FullName: request.FullName.Trim(), Email: request.Email.Trim().ToLowerInvariant(), Department: "AlbumCompleto", Tickets: 1)],
                false, true, "collectible_album", clock.GetUtcNow(), cancellationToken, bypassAccountFilter: true, preserveExisting: true);
            if (imported.IsFailure)
            {
                Albums.RestoreInMemory(eventId.ToString(), CollectibleAlbumTracker.Restore(before));
                return imported.Error.ToProblem();
            }
        }

        await Albums.SaveAsync(store, eventId.ToString(), album, clock.GetUtcNow(), cancellationToken);

        return Results.Ok(new
        {
            res.Value.CollectedCount,
            res.Value.TotalPieces,
            res.Value.Completed,
            board.CollectedIds,
            board.ProgressPercent,
        });
    }

    private static async Task<IResult> HandleConfigureJackpot(
        Guid eventId, [FromBody] ConfigureJackpotRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var pool = new JackpotPool(request.BaseAmount, request.Currency);
        await Jackpots.PutAsync(store, eventId.ToString(), pool, clock.GetUtcNow(), cancellationToken);
        return Results.Ok(new { EventId = eventId, pool.BaseAmount, pool.CurrentAmount, pool.Currency, pool.History });
    }

    private static async Task<IResult> HandleRolloverJackpot(
        Guid eventId, [FromBody] RolloverJackpotRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var key = eventId.ToString();
        var pool = await Jackpots.GetOrCreateAsync(store, key, () => new JackpotPool(0), now, cancellationToken);
        object body;
        lock (pool)
        {
            var current = pool.Rollover(request.UnclaimedAmount, request.Reason, now);
            body = new { EventId = eventId, CurrentAmount = current, pool.Currency, pool.History };
        }

        await Jackpots.SaveAsync(store, key, pool, now, cancellationToken);
        return Results.Ok(body);
    }

    private static async Task<IResult> HandleClaimJackpot(
        Guid eventId, [FromBody] ClaimJackpotRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var pool = await Jackpots.GetAsync(store, eventId.ToString(), cancellationToken);
        if (pool is null)
            return new BaseError("No hay pozo acumulado configurado.", "JACKPOT_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();
        if (string.IsNullOrWhiteSpace(request.WinnerName))
            return new BaseError("Debe indicar el nombre del ganador.", "JACKPOT_WINNER_REQUIRED", ErrorKind.Invalid).ToProblem();

        var now = clock.GetUtcNow();
        object body;
        lock (pool)
        {
            var paid = pool.Claim(request.WinnerName, now);
            body = new { EventId = eventId, PaidAmount = paid, pool.CurrentAmount, pool.Currency, pool.History };
        }

        await Jackpots.SaveAsync(store, eventId.ToString(), pool, now, cancellationToken);
        return Results.Ok(body);
    }

    private static async Task<IResult> HandleGetJackpot(Guid eventId, IModalityStateStore store, CancellationToken cancellationToken)
    {
        var pool = await Jackpots.GetAsync(store, eventId.ToString(), cancellationToken);
        if (pool is null)
            return new BaseError("No hay pozo acumulado configurado.", "JACKPOT_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();
        return Results.Ok(new { EventId = eventId, pool.BaseAmount, pool.CurrentAmount, pool.Currency, pool.History });
    }

    private static async Task<IResult> HandleMintPins(
        Guid eventId, [FromBody] MintPinsRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var key = eventId.ToString();
        var vault = await PinVaults.GetOrCreateAsync(store, key, () => new PromoPinVault(), now, cancellationToken);
        object body;
        lock (vault)
        {
            if (request.MaxPinsPerPerson is > 0)
                vault.MaxPinsPerPerson = request.MaxPinsPerPerson.Value;
            var pins = vault.MintBatch(request.Count, request.Prefix);
            body = new { EventId = eventId, Count = pins.Count, Pins = pins, Stats = vault.Stats() };
        }

        await PinVaults.SaveAsync(store, key, vault, now, cancellationToken);
        return Results.Ok(body);
    }

    private static async Task<IResult> HandleGetPinStats(Guid eventId, IModalityStateStore store, CancellationToken cancellationToken)
    {
        var vault = await PinVaults.GetAsync(store, eventId.ToString(), cancellationToken);
        return Results.Ok(vault?.Stats() ?? new PromoPinStats(0, 0, 0, 0, 25));
    }

    private static async Task<IResult> HandleRedeemPinAsync(
        Guid eventId,
        [FromBody] RedeemPinRequest request,
        IRaffleParticipantRepository participants,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.FullName))
            return new BaseError("Debe indicar el nombre completo.", "PIN_NAME_REQUIRED", ErrorKind.Invalid).ToProblem();

        var vault = await PinVaults.GetAsync(store, eventId.ToString(), cancellationToken);
        if (vault is null)
            return new BaseError("No hay promoción de códigos PIN activa en este evento.", "PIN_PROMO_NOT_ACTIVE", ErrorKind.NotFound).ToProblem();

        PromoPinVault.State before;
        lock (vault)
        {
            before = vault.Snapshot();
            var check = vault.Redeem(request.Pin, request.Email);
            if (check.IsFailure)
                return check.Error.ToProblem();
        }

        var email = request.Email.Trim().ToLowerInvariant();
        var added = await participants.AddTicketsAsync(
            eventId,
            email,
            request.FullName.Trim(),
            "PromoPIN",
            deltaTickets: 1,
            source: "promo_pin",
            now: clock.GetUtcNow(),
            cancellationToken: cancellationToken,
            bypassAccountFilter: true);
        if (added.IsFailure)
        {
            PinVaults.RestoreInMemory(eventId.ToString(), PromoPinVault.Restore(before));
            return added.Error.ToProblem();
        }

        await PinVaults.SaveAsync(store, eventId.ToString(), vault, clock.GetUtcNow(), cancellationToken);

        return Results.Ok(new { Redeemed = true, TotalTickets = added.Value });
    }

    private static async Task<IResult> HandleSaveMultiplierRule(
        Guid eventId, [FromBody] ConfigureMultiplierRuleRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var rule = new PurchaseMultiplierRule(
            UnitAmount: request.UnitAmount,
            AlliedCardBins: new HashSet<string>(request.AlliedCardBins ?? [], StringComparer.OrdinalIgnoreCase),
            AlliedCardMultiplier: request.AlliedCardMultiplier,
            SponsorSkus: new HashSet<string>(request.SponsorSkus ?? [], StringComparer.OrdinalIgnoreCase),
            SponsorSkuBonusTickets: request.SponsorSkuBonusTickets,
            MaxTicketsPerPurchase: request.MaxTicketsPerPurchase);
        await MultiplierRules.PutAsync(store, eventId.ToString(), rule, clock.GetUtcNow(), cancellationToken);
        return Results.Ok(rule);
    }

    private static async Task<IResult> HandleGetMultiplierRule(Guid eventId, IModalityStateStore store, CancellationToken cancellationToken)
    {
        var rule = await MultiplierRules.GetAsync(store, eventId.ToString(), cancellationToken);
        if (rule is null)
            return new BaseError("No hay regla de multiplicadores guardada.", "MULTIPLIER_RULE_NOT_FOUND", ErrorKind.NotFound).ToProblem();
        return Results.Ok(rule);
    }

    private static async Task<IResult> HandleMultipliedPurchaseAsync(
        Guid eventId,
        [FromBody] MultipliedPurchaseRequest request,
        IRaffleParticipantRepository participants,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var saved = await MultiplierRules.GetAsync(store, eventId.ToString(), cancellationToken);
        var rule = saved is not null && request.AlliedCardBins is null && request.SponsorSkus is null
            ? saved
            : new PurchaseMultiplierRule(
                UnitAmount: request.UnitAmount,
                AlliedCardBins: new HashSet<string>(request.AlliedCardBins ?? [], StringComparer.OrdinalIgnoreCase),
                AlliedCardMultiplier: request.AlliedCardMultiplier,
                SponsorSkus: new HashSet<string>(request.SponsorSkus ?? [], StringComparer.OrdinalIgnoreCase),
                SponsorSkuBonusTickets: request.SponsorSkuBonusTickets,
                MaxTicketsPerPurchase: request.MaxTicketsPerPurchase);

        var eval = PurchaseMultiplierEngine.Evaluate(rule, request.PurchaseAmount, request.CardBin, request.PurchasedSkus);
        if (eval.FinalTickets <= 0)
            return new BaseError("El monto de compra no alcanza para generar boletos.", "PURCHASE_BELOW_MINIMUM", ErrorKind.Invalid).ToProblem();

        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.Email))
            return new BaseError("Debe indicar nombre completo y correo.", "PURCHASE_PARTICIPANT_REQUIRED", ErrorKind.Invalid).ToProblem();

        var email = request.Email.Trim().ToLowerInvariant();
        var added = await participants.AddTicketsAsync(
            eventId,
            email,
            request.FullName.Trim(),
            "CompraMultiplicada",
            deltaTickets: eval.FinalTickets,
            source: "multiplied_purchase",
            now: clock.GetUtcNow(),
            cancellationToken: cancellationToken);
        if (added.IsFailure)
            return added.Error.ToProblem();

        return Results.Ok(new
        {
            TicketsAwarded = eval.FinalTickets,
            TotalTickets = added.Value,
            Breakdown = eval,
        });
    }
}
