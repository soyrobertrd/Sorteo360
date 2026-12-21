using System.Security.Claims;
using Sorteo360.Convocatorias.Core.Contacts;

namespace Sorteo360.Convocatorias.Web.Auth;

public sealed class CurrentAccountAccessor(IHttpContextAccessor http) : ICurrentAccount
{
    public const string ActAsHeader = "X-Account-Id";
    private const string PlatformAdminRole = "platform-admin";

    public Guid? AccountId
    {
        get
        {
            var context = http.HttpContext;
            if (context is null)
                return null;

            if (context.Request.Headers.TryGetValue(ActAsHeader, out var values)
                && context.User.IsInRole(PlatformAdminRole)
                && Guid.TryParse(values.ToString(), out var actingAs)
                && actingAs != Guid.Empty)
            {
                return actingAs;
            }

            return Guid.TryParse(context.User.FindFirstValue("account_id"), out var id) && id != Guid.Empty
                ? id
                : null;
        }
    }

    public bool BypassAccountFilter
    {
        get
        {
            var context = http.HttpContext;
            if (context is null)
                return false;
            if (context.User.Identity?.IsAuthenticated != true)
                return false;
            return context.User.IsInRole(AuthorizationPolicies.PlatformService);
        }
    }
}
