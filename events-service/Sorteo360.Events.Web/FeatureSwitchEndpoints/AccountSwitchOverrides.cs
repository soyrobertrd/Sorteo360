using System.Text.Json;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.FeatureSwitchEndpoints;

/// <summary>Los interruptores propios de una cuenta (pilotos), guardados en <c>modality_state</c>.</summary>
public static class AccountSwitchOverrides
{
    private const string Kind = "account-switches";

    public static async Task<Dictionary<string, bool>> LoadAsync(
        IModalityStateStore store, Guid accountId, CancellationToken cancellationToken)
    {
        var json = await store.GetAsync(Kind, accountId.ToString(), cancellationToken);
        return json is null
            ? new Dictionary<string, bool>(StringComparer.OrdinalIgnoreCase)
            : new Dictionary<string, bool>(
                JsonSerializer.Deserialize<Dictionary<string, bool>>(json) ?? [],
                StringComparer.OrdinalIgnoreCase);
    }

    public static Task SaveAsync(
        IModalityStateStore store, Guid accountId, Dictionary<string, bool> overrides, DateTimeOffset now, CancellationToken cancellationToken) =>
        store.SaveAsync(Kind, accountId.ToString(), JsonSerializer.Serialize(overrides), now, cancellationToken);
}

/// <summary>
/// Apaga las dinámicas (bingo, jackpot, talonario…) para quien tenga <c>sorteo.dinamicas</c> en falso:
/// primero manda el interruptor de la cuenta; sin él, el global. Sin ninguno, están encendidas.
/// </summary>
public sealed class DinamicasSwitchFilter(
    IFeatureSwitchRepository globals,
    IModalityStateStore store,
    ICurrentAccount currentAccount) : IEndpointFilter
{
    /// <summary>La misma decisión para las rutas anónimas, con la cuenta dueña del evento.</summary>
    public static async Task<bool> IsEnabledAsync(
        IFeatureSwitchRepository globals, IModalityStateStore store, Guid? accountId, CancellationToken ct)
    {
        if (accountId is { } id
            && (await AccountSwitchOverrides.LoadAsync(store, id, ct)).TryGetValue(FeatureSwitchSetting.DinamicasKey, out var own))
            return own;

        var list = await globals.ListAsync(ct);
        return !(list.IsSuccess && list.Value.FirstOrDefault(s => s.Key == FeatureSwitchSetting.DinamicasKey) is { Enabled: false });
    }

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var ct = context.HttpContext.RequestAborted;
        var enabled = await IsEnabledAsync(globals, store, currentAccount.AccountId, ct);

        return enabled
            ? await next(context)
            : (IResult)new BaseError(
                "Las dinámicas no están activadas para tu cuenta.", "FEATURE_DISABLED", ErrorKind.Forbidden).ToProblem();
    }
}
