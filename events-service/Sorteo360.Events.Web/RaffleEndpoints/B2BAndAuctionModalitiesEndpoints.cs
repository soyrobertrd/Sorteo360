using System.Collections.Concurrent;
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

public sealed class B2BAndAuctionModalitiesEndpoints : IEndpoint
{
    public sealed record RecordSellOutRequest(
        string SellerCode,
        string SellerName,
        string Zone,
        int UnitsSold,
        int UnitsPerTicket = 1,
        int MilestoneEveryUnits = 0);

    public sealed record BasketItemDto(string Id, string Name, string? Description = null);
    public sealed record ConfigureBasketsRequest(IReadOnlyList<BasketItemDto> Baskets);
    public sealed record AllocateBasketsRequest(string LookupCodeOrEmail, IReadOnlyList<BasketAllocation> Allocations);

    private static readonly ModalityMap<SellOutIncentiveBoard, SellOutIncentiveBoard.State> SellOutBoards =
        new("sellout", b => b.Snapshot(), SellOutIncentiveBoard.Restore);
    private static readonly ModalityMap<RaffleBasketUrns, RaffleBasketUrns.State> BasketUrns =
        new("baskets", b => b.Snapshot(), RaffleBasketUrns.Restore);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/sellout/sales", HandleRecordSaleAsync)
            .WithSummary("Registra una venta en el tablero de metas.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/sellout/leaderboard", HandleLeaderboard)
            .WithSummary("Tablero de ventas por vendedor.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/baskets", HandleConfigureBaskets)
            .WithSummary("Configura las canastas del sorteo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/public/events/{eventId:guid}/baskets", HandleGetBasketsPublicAsync)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("Las canastas visibles al público.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/baskets/allocate", HandleAllocateBasketsAsync)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("Asigna los boletos de una persona a las canastas.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/baskets/{basketId}/draw", HandleDrawBasket)
            .WithSummary("Sortea una canasta.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");
    }

    private static async Task<IResult> HandleRecordSaleAsync(
        Guid eventId,
        [FromBody] RecordSellOutRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.SellerCode) || string.IsNullOrWhiteSpace(request.SellerName))
            return new BaseError("Código y nombre del vendedor son obligatorios.", "SELLOUT_INVALID_SELLER", ErrorKind.Invalid).ToProblem();

        var board = SellOutBoards.GetOrAdd(eventId, _ => new SellOutIncentiveBoard(request.UnitsPerTicket, request.MilestoneEveryUnits));
        SellOutIncentiveBoard.State before;
        SellerRankItem rank;
        lock (board)
        {
            before = board.Snapshot();
            rank = board.RecordSale(request.SellerCode, request.SellerName, request.Zone, request.UnitsSold);
        }

        var imported = await participants.ImportAsync(
            eventId,
            [new RaffleParticipantInput(FullName: rank.SellerName, Email: null, Phone: null, Company: null, Department: "FuerzaVentas", Location: rank.Zone, EmployeeCode: rank.SellerCode, Tickets: rank.TicketsEarned)],
            false, true, "sellout", clock.GetUtcNow(), cancellationToken);
        if (imported.IsFailure)
        {
            SellOutBoards[eventId] = SellOutIncentiveBoard.Restore(before);
            return imported.Error.ToProblem();
        }

        return Results.Ok(rank);
    }

    private static IResult HandleLeaderboard(Guid eventId, [FromQuery] string? zone)
    {
        if (!SellOutBoards.TryGetValue(eventId, out var board))
            return Results.Ok(new { Ranking = Array.Empty<SellerRankItem>(), Zones = Array.Empty<ZoneSalesSummary>() });

        lock (board)
        {
            return Results.Ok(new
            {
                Ranking = board.Leaderboard(zone),
                Zones = board.ZoneSummaries(),
            });
        }
    }

    private static IResult HandleConfigureBaskets(Guid eventId, [FromBody] ConfigureBasketsRequest request)
    {
        var urns = new RaffleBasketUrns((request.Baskets ?? []).Select(b => (b.Id, b.Name, b.Description)));
        BasketUrns[eventId] = urns;
        return Results.Ok(new { EventId = eventId, Urns = urns.GetUrnsStatus() });
    }

    private static async Task<IResult> HandleGetBasketsPublicAsync(
        Guid eventId,
        [FromQuery] string? lookup,
        IRaffleParticipantRepository participants,
        CancellationToken cancellationToken)
    {
        if (!BasketUrns.TryGetValue(eventId, out var urns))
            return new BaseError("Las urnas de subasta no están configuradas.", "BASKETS_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        int? availableTickets = null;
        string? participantName = null;
        IReadOnlyDictionary<string, int>? myAllocations = null;

        if (!string.IsNullOrWhiteSpace(lookup))
        {
            var found = await participants.FindByLookupAsync(eventId, lookup, cancellationToken, bypassAccountFilter: true);
            if (found.IsSuccess && found.Value.HasValue && IsQr(found.Value.Value, lookup))
            {
                var p = found.Value.Value;
                availableTickets = Math.Max(1, p.Tickets);
                participantName = p.FullName;
                lock (urns)
                {
                    myAllocations = urns.PersonAllocations(p.Id.ToString("N"));
                }
            }
        }

        lock (urns)
        {
            return Results.Ok(new
            {
                EventId = eventId,
                Urns = urns.GetUrnsStatus(),
                ParticipantName = participantName,
                AvailableTickets = availableTickets,
                MyAllocations = myAllocations,
            });
        }
    }

    private static async Task<IResult> HandleAllocateBasketsAsync(
        Guid eventId,
        [FromBody] AllocateBasketsRequest request,
        IRaffleParticipantRepository participants,
        CancellationToken cancellationToken)
    {
        if (!BasketUrns.TryGetValue(eventId, out var urns))
            return new BaseError("Las urnas de subasta no están configuradas.", "BASKETS_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        var person = await participants.FindByLookupAsync(eventId, request.LookupCodeOrEmail, cancellationToken, bypassAccountFilter: true);
        if (person.IsFailure)
            return person.Error.ToProblem();
        if (person.Value.HasNoValue || !IsQr(person.Value.Value, request.LookupCodeOrEmail))
            return new BaseError("Participante no encontrado en el padrón del evento.", "PARTICIPANT_NOT_FOUND", ErrorKind.NotFound).ToProblem();

        var p = person.Value.Value;
        lock (urns)
        {
            var res = urns.Allocate(p.Id.ToString("N"), p.FullName, Math.Max(1, p.Tickets), request.Allocations);
            return res.IsFailure
                ? res.Error.ToProblem()
                : Results.Ok(new { Allocated = true, AvailableTickets = p.Tickets, Urns = urns.GetUrnsStatus() });
        }
    }

    /// <summary>Ruta anónima: solo el código QR prueba quién es; un correo o un ID se adivinan.</summary>
    private static bool IsQr(Sorteo360.Events.Core.Raffles.RaffleParticipant person, string code) =>
        string.Equals(person.QrCode, code.Trim(), StringComparison.OrdinalIgnoreCase);

    private static IResult HandleDrawBasket(Guid eventId, string basketId)
    {
        if (!BasketUrns.TryGetValue(eventId, out var urns))
            return new BaseError("Las urnas de subasta no están configuradas.", "BASKETS_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        lock (urns)
        {
            var res = urns.DrawBasket(basketId);
            return res.IsFailure ? res.Error.ToProblem() : Results.Ok(res.Value);
        }
    }
}
