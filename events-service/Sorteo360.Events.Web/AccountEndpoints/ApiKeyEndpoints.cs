using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Infrastructure.Connectors;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.AccountEndpoints;

/// <summary>Claves de API de la cuenta (ADR-0038). Rotar es crear otra y revocar la vieja.</summary>
public sealed class ApiKeyEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/account/api-keys")
            .WithApiVersionSet(versionSet)
            .WithTags("API Keys")
            .RequireAuthorization(AuthorizationPolicies.UsersManage)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapGet("", List)
            .MapToApiVersion(1)
            .WithName("ListApiKeys")
            .WithSummary("Lista las claves de API de la cuenta, sin sus secretos.")
            .Produces<IReadOnlyList<ApiKeyResponse>>();

        group.MapPost("", Create)
            .MapToApiVersion(1)
            .WithName("CreateApiKey")
            .WithSummary("Crea una clave de API. La clave y el secreto de firma solo se devuelven aquí.")
            .Produces<CreatedApiKeyResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("{id:guid}", Revoke)
            .MapToApiVersion(1)
            .WithName("RevokeApiKey")
            .WithSummary("Revoca una clave de API: deja de servir en el acto.")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<IResult> List(
        [FromServices] IApiKeyRepository keys,
        [FromServices] ICurrentAccount account,
        CancellationToken cancellationToken)
    {
        if (account.TryAccountId is null)
            return AccountRequired();

        var result = await keys.ListAsync(cancellationToken);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(result.Value.Select(ApiKeyResponse.From).ToList());
    }

    private static async Task<IResult> Create(
        [FromBody] CreateApiKeyRequest request,
        [FromServices] IApiKeyRepository keys,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] ICurrentAccount account,
        [FromServices] ICurrentUser currentUser,
        [FromServices] SecretBox secrets,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (account.TryAccountId is not { } accountId)
            return AccountRequired();

        var name = request.Name?.Trim() ?? string.Empty;
        if (name.Length is 0 or > ApiKey.MaxNameLength)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["name"] = ["El nombre es obligatorio (hasta 100 caracteres)."],
            });
        }

        var feature = await planLimits.EnsureFeatureEnabledAsync(accountId, "api", cancellationToken);
        if (feature.IsFailure)
            return feature.Error.ToProblem();

        if (!secrets.Available)
            return ConnectorErrors.SecretKeyMissing().ToProblem();

        var (key, prefix) = ApiKey.Generate();
        var signingSecret = ApiKey.GenerateSigningSecret();
        var result = await keys.AddAsync(
            new ApiKey(Guid.NewGuid(), accountId, name, prefix, ApiKey.Hash(key),
                secrets.Encrypt(signingSecret), clock.GetUtcNow(), currentUser.Id),
            cancellationToken);

        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Created(
                $"/v1/account/api-keys/{result.Value.Id}",
                new CreatedApiKeyResponse(ApiKeyResponse.From(result.Value), key, signingSecret));
    }

    private static async Task<IResult> Revoke(
        [FromRoute] Guid id,
        [FromServices] IApiKeyRepository keys,
        [FromServices] ICurrentAccount account,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (account.TryAccountId is null)
            return AccountRequired();

        var result = await keys.RevokeAsync(id, clock.GetUtcNow(), cancellationToken);
        if (result.IsFailure)
            return result.Error.ToProblem();

        return result.Value
            ? Results.NoContent()
            : new BaseError("La clave no existe.", "API_KEY_NOT_FOUND", ErrorKind.NotFound).ToProblem();
    }

    private static IResult AccountRequired() =>
        new BaseError("La operación necesita una cuenta.", "ACCOUNT_REQUIRED", ErrorKind.Forbidden).ToProblem();
}

public sealed record CreateApiKeyRequest(string? Name);

public sealed record ApiKeyResponse(
    Guid Id,
    string Name,
    string Prefix,
    DateTimeOffset CreatedAt,
    DateTimeOffset? LastUsedAt,
    DateTimeOffset? RevokedAt)
{
    public static ApiKeyResponse From(ApiKey k) => new(k.Id, k.Name, k.Prefix, k.CreatedAt, k.LastUsedAt, k.RevokedAt);
}

public sealed record CreatedApiKeyResponse(ApiKeyResponse ApiKey, string Key, string SigningSecret);
