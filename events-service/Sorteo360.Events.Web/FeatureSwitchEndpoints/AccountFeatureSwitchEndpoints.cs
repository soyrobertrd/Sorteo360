using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Platform.Errors;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.FeatureSwitchEndpoints;

/// <summary>Interruptores por cuenta para pilotos antes de abrir globalmente (May–Jun 2027).</summary>
public sealed class AccountFeatureSwitchEndpoints : IEndpoint
{
    public sealed record SetAccountSwitchRequest(bool Enabled);
    public sealed record AccountFeatureSwitchItem(string Key, bool Enabled, string Scope);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("v{version:apiVersion}/admin/accounts/{accountId:guid}/feature-switches", HandleListEffectiveForAccountAsync)
            .WithSummary("Interruptores efectivos de una cuenta específica (global + propios).")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.PlatformAdmin)
            .WithTags("FeatureSwitches");

        app.MapPut("v{version:apiVersion}/admin/accounts/{accountId:guid}/feature-switches/{key}", HandleSetAccountOverride)
            .WithSummary("Fija el interruptor de una función para una cuenta.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.PlatformAdmin)
            .WithTags("FeatureSwitches");

        app.MapDelete("v{version:apiVersion}/admin/accounts/{accountId:guid}/feature-switches/{key}", HandleClearAccountOverride)
            .WithSummary("Quita el interruptor propio de una cuenta (vuelve al general).")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status204NoContent)
            .RequireAuthorization(AuthorizationPolicies.PlatformAdmin)
            .WithTags("FeatureSwitches");

        app.MapGet("v{version:apiVersion}/account/feature-switches", HandleListEffectiveForCurrentAccountAsync)
            .WithSummary("Interruptores efectivos de la cuenta actual.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .WithTags("FeatureSwitches");
    }

    private static async Task<IResult> HandleSetAccountOverride(
        Guid accountId,
        string key,
        [FromBody] SetAccountSwitchRequest request,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var cleanKey = key.Trim().ToLowerInvariant();
        if (!FeatureSwitchSetting.IsValidKey(cleanKey))
            return new BaseError("La clave del interruptor no es válida.", "FEATURE_SWITCH_KEY_INVALID", ErrorKind.Invalid).ToProblem();

        var overrides = await AccountSwitchOverrides.LoadAsync(store, accountId, cancellationToken);
        overrides[cleanKey] = request.Enabled;
        await AccountSwitchOverrides.SaveAsync(store, accountId, overrides, clock.GetUtcNow(), cancellationToken);
        return Results.Ok(new AccountFeatureSwitchItem(cleanKey, request.Enabled, "account"));
    }

    private static async Task<IResult> HandleClearAccountOverride(
        Guid accountId,
        string key,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var overrides = await AccountSwitchOverrides.LoadAsync(store, accountId, cancellationToken);
        if (overrides.Remove(key.Trim().ToLowerInvariant()))
            await AccountSwitchOverrides.SaveAsync(store, accountId, overrides, clock.GetUtcNow(), cancellationToken);
        return Results.NoContent();
    }

    private static Task<IResult> HandleListEffectiveForAccountAsync(
        Guid accountId,
        IFeatureSwitchRepository globalSwitches,
        IModalityStateStore store,
        CancellationToken cancellationToken) =>
        ListEffectiveAsync(accountId, globalSwitches, store, cancellationToken);

    private static Task<IResult> HandleListEffectiveForCurrentAccountAsync(
        ICurrentAccount currentAccount,
        IFeatureSwitchRepository globalSwitches,
        IModalityStateStore store,
        CancellationToken cancellationToken) =>
        ListEffectiveAsync(currentAccount.AccountId, globalSwitches, store, cancellationToken);

    private static async Task<IResult> ListEffectiveAsync(
        Guid accountId,
        IFeatureSwitchRepository globalSwitches,
        IModalityStateStore store,
        CancellationToken cancellationToken)
    {
        var globals = await globalSwitches.ListAsync(cancellationToken);
        if (globals.IsFailure)
            return globals.Error.ToProblem();

        var map = new Dictionary<string, AccountFeatureSwitchItem>(StringComparer.OrdinalIgnoreCase)
        {
            [FeatureSwitchSetting.DinamicasKey] = new AccountFeatureSwitchItem(FeatureSwitchSetting.DinamicasKey, true, "global"),
        };

        foreach (var g in globals.Value)
            map[g.Key] = new AccountFeatureSwitchItem(g.Key, g.Enabled, "global");

        foreach (var (key, enabled) in await AccountSwitchOverrides.LoadAsync(store, accountId, cancellationToken))
            map[key] = new AccountFeatureSwitchItem(key, enabled, "account");

        return Results.Ok(map.Values.OrderBy(x => x.Key).ToList());
    }
}
