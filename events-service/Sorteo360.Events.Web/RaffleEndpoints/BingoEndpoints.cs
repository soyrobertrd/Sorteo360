using System.Collections.Concurrent;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Core.Bingo;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class BingoEndpoints : IEndpoint
{
    public sealed record GenerateBingoCardsRequest(int Count = 30);

    public sealed record CallBingoBallResponse(
        BingoBall Ball,
        int CalledCount,
        int RemainingCount,
        IReadOnlyList<BingoBall> History);

    private static readonly ModalityMap<BingoCaller, BingoCaller.State> Callers =
        new("bingo", c => c.Snapshot(), BingoCaller.Restore);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/bingo/cards", HandleGenerateCards)
            .WithSummary("Genera los cartones del bingo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Bingo");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/bingo/call", HandleCallNext)
            .WithSummary("Canta la siguiente bola del bingo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Bingo");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/bingo/reset", HandleReset)
            .WithSummary("Reinicia el bingo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Bingo");
    }

    private static IResult HandleGenerateCards(Guid eventId, [FromBody] GenerateBingoCardsRequest request)
    {
        var cards = BingoGame.GenerateCards(request.Count);
        return Results.Ok(new { EventId = eventId, Count = cards.Count, Cards = cards });
    }

    private static IResult HandleCallNext(Guid eventId)
    {
        var caller = Callers.GetOrAdd(eventId, _ => new BingoCaller());
        lock (caller)
        {
            var ball = caller.DrawNext();
            if (ball is null)
            {
                return new BaseError(
                    "Ya salieron las 75 bolas del bingo.",
                    "BINGO_ALL_BALLS_CALLED",
                    ErrorKind.Conflict).ToProblem();
            }

            return Results.Ok(new CallBingoBallResponse(
                Ball: ball,
                CalledCount: caller.Called.Count,
                RemainingCount: caller.RemainingCount,
                History: caller.Called.ToList()));
        }
    }

    private static IResult HandleReset(Guid eventId)
    {
        Callers[eventId] = new BingoCaller();
        return Results.NoContent();
    }
}
