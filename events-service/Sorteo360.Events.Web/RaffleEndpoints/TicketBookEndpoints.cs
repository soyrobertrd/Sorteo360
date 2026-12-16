using System.Collections.Concurrent;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Core.TicketBook;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class TicketBookEndpoints : IEndpoint
{
    public sealed record CreateTicketBookRequest(int TotalNumbers = 100);
    public sealed record ReserveTicketRequest(string BuyerName, string? BuyerPhone = null, string? BuyerEmail = null);
    public sealed record PayTicketRequest(string? BuyerName = null);

    public sealed record TicketBookResponse(
        Guid EventId,
        int TotalNumbers,
        int AvailableCount,
        int ReservedCount,
        int PaidCount,
        IReadOnlyList<TicketSlot> Slots);

    private static readonly PersistentModality<TicketBookGrid, List<TicketSlot>> Books =
        new("ticket-book", g => [.. g.Slots], s => TicketBookGrid.Restore(s));

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/ticket-book", HandleCreate)
            .WithSummary("Crea el talonario de boletos.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("TicketBook");

        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/ticket-book", HandleGet)
            .WithSummary("El talonario de boletos.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("TicketBook");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/ticket-book/{number:int}/reserve", HandleReserve)
            .WithSummary("Reserva un boleto del talonario.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("TicketBook");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/ticket-book/{number:int}/pay", HandlePay)
            .WithSummary("Marca como pagado un boleto del talonario.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("TicketBook");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/ticket-book/{number:int}/release", HandleRelease)
            .WithSummary("Libera un boleto del talonario.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("TicketBook");
    }

    private static async Task<IResult> HandleCreate(
        Guid eventId, [FromBody] CreateTicketBookRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var grid = new TicketBookGrid(request.TotalNumbers);
        await Books.PutAsync(store, eventId.ToString(), grid, clock.GetUtcNow(), cancellationToken);
        return Results.Ok(ToResponse(eventId, grid));
    }

    private static async Task<IResult> HandleGet(Guid eventId, IModalityStateStore store, CancellationToken cancellationToken)
    {
        var grid = await Books.GetAsync(store, eventId.ToString(), cancellationToken);
        return grid is null ? NotFound() : Results.Ok(ToResponse(eventId, grid));
    }

    private static async Task<IResult> HandleReserve(
        Guid eventId, int number, [FromBody] ReserveTicketRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken) =>
        await Change(eventId, store, clock, cancellationToken,
            (grid, now) => grid.Reserve(number, request.BuyerName, request.BuyerPhone, request.BuyerEmail, now));

    private static async Task<IResult> HandlePay(
        Guid eventId, int number, [FromBody] PayTicketRequest? request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken) =>
        await Change(eventId, store, clock, cancellationToken, (grid, now) => grid.MarkPaid(number, request?.BuyerName, now));

    private static async Task<IResult> HandleRelease(
        Guid eventId, int number, IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken) =>
        await Change(eventId, store, clock, cancellationToken, (grid, now) => grid.Release(number, now));

    private static async Task<IResult> Change(
        Guid eventId, IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken,
        Func<TicketBookGrid, DateTimeOffset, CSharpFunctionalExtensions.Result<TicketSlot, BaseError>> change)
    {
        var key = eventId.ToString();
        var grid = await Books.GetAsync(store, key, cancellationToken);
        if (grid is null)
            return NotFound();

        CSharpFunctionalExtensions.Result<TicketSlot, BaseError> res;
        var now = clock.GetUtcNow();
        lock (grid)
            res = change(grid, now);
        if (res.IsFailure)
            return res.Error.ToProblem();

        await Books.SaveAsync(store, key, grid, now, cancellationToken);
        return Results.Ok(res.Value);
    }

    private static IResult NotFound() =>
        new BaseError("No existe un talonario digital para este evento.", "TICKET_BOOK_NOT_FOUND", ErrorKind.NotFound).ToProblem();

    private static TicketBookResponse ToResponse(Guid eventId, TicketBookGrid grid) => new(
        EventId: eventId,
        TotalNumbers: grid.TotalNumbers,
        AvailableCount: grid.Slots.Count(s => s.State == TicketSlotState.Available),
        ReservedCount: grid.Slots.Count(s => s.State == TicketSlotState.Reserved),
        PaidCount: grid.Slots.Count(s => s.State == TicketSlotState.Paid),
        Slots: grid.Slots);
}
