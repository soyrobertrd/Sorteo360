using System.Collections.Concurrent;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Core.SecretSanta;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class SecretSantaEndpoints : IEndpoint
{
    public sealed record CreateSecretSantaRequest(
        string Title,
        string? Budget,
        IReadOnlyList<SecretSantaParticipant> Participants,
        IReadOnlyList<SecretSantaExclusion>? Exclusions = null);

    public sealed record SecretSantaLinkItem(
        string GiverName,
        string? GiverEmail,
        string Token,
        string RevealPath);

    public sealed record CreateSecretSantaResponse(
        Guid EventId,
        string Title,
        IReadOnlyList<SecretSantaLinkItem> Links);

    public sealed record RevealSecretSantaResponse(
        string Title,
        string? Budget,
        string GiverName,
        string ReceiverName,
        string? ReceiverWishlist);

    private static readonly PersistentModality<RevealSecretSantaResponse, RevealSecretSantaResponse> Store =
        new("secret-santa", r => r, r => r);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/secret-santa", HandleCreateAsync)
            .WithSummary("Crea el amigo secreto y devuelve un enlace por persona.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("SecretSanta");

        app.MapGet("v{version:apiVersion}/public/secret-santa/{token}", HandleReveal)
            .WithSummary("Revela a quién le toca regalar.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("SecretSanta");
    }

    private static async Task<IResult> HandleCreateAsync(
        Guid eventId,
        [FromBody] CreateSecretSantaRequest request,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var title = string.IsNullOrWhiteSpace(request.Title) ? "Angelito" : request.Title.Trim();
        var match = SecretSantaMatcher.Match(request.Participants, request.Exclusions);
        if (match.IsFailure)
            return match.Error.ToProblem();

        var links = new List<SecretSantaLinkItem>(match.Value.Count);
        foreach (var item in match.Value)
        {
            await Store.PutAsync(store, item.Token, new RevealSecretSantaResponse(
                Title: title,
                Budget: request.Budget?.Trim(),
                GiverName: item.GiverName,
                ReceiverName: item.ReceiverName,
                ReceiverWishlist: item.ReceiverWishlist), clock.GetUtcNow(), cancellationToken);

            links.Add(new SecretSantaLinkItem(
                GiverName: item.GiverName,
                GiverEmail: item.GiverEmail,
                Token: item.Token,
                RevealPath: $"/angelito/{item.Token}"));
        }

        return Results.Ok(new CreateSecretSantaResponse(eventId, title, links));
    }

    private static async Task<IResult> HandleReveal(string token, IModalityStateStore store, CancellationToken cancellationToken)
    {
        var reveal = string.IsNullOrWhiteSpace(token) || token.Length > 100
            ? null
            : await Store.GetAsync(store, token.Trim(), cancellationToken);
        if (reveal is null)
        {
            return new BaseError(
                "El enlace de angelito no existe o ya venció.",
                "SECRET_SANTA_TOKEN_NOT_FOUND",
                ErrorKind.NotFound).ToProblem();
        }

        return Results.Ok(reveal);
    }
}
