using System.Security.Claims;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Identity;

namespace Sorteo360.Events.Web.Auth;

/// <summary>
/// Resuelve <see cref="ICurrentAccount"/> desde el claim <c>account_id</c> del JWT actual.
/// <para>
/// <c>platform-admin</c> puede trabajar dentro de la cuenta de un cliente (crearle eventos y
/// sorteos) mandando <see cref="ActAsHeader"/> con el id de esa cuenta. Cualquier otro usuario que
/// mande la cabecera la ve ignorada y sigue en su propia cuenta: nunca abre otra.
/// </para>
/// </summary>
public sealed class CurrentAccountAccessor : ICurrentAccount
{
    public const string ActAsHeader = "X-Account-Id";

    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentAccountAccessor(IHttpContextAccessor httpContextAccessor)
    {
        ArgumentNullException.ThrowIfNull(httpContextAccessor);
        _httpContextAccessor = httpContextAccessor;
    }

    public Guid? TryAccountId
    {
        get
        {
            var context = _httpContextAccessor.HttpContext;
            if (context is null)
                return null;

            if (ActingAs(context) is { } actingAs)
                return actingAs;

            var raw = context.User.FindFirstValue("account_id");
            return Guid.TryParse(raw, out var parsed) && parsed != Guid.Empty
                ? parsed
                : null;
        }
    }

    public Guid AccountId => TryAccountId ?? Guid.Empty;

    /// <summary>La cuenta en la que trabaja <c>platform-admin</c>, o <c>null</c> si no aplica.</summary>
    public static Guid? ActingAs(HttpContext context)
    {
        if (!context.Request.Headers.TryGetValue(ActAsHeader, out var values))
            return null;
        if (!context.User.IsInRole(AuthorizationPolicies.PlatformAdmin))
            return null;
        return Guid.TryParse(values.ToString(), out var accountId) && accountId != Guid.Empty
            ? accountId
            : null;
    }
}
