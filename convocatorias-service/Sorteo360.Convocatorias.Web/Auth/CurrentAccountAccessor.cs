using System.Security.Claims;
using Sorteo360.Convocatorias.Core.Contacts;

namespace Sorteo360.Convocatorias.Web.Auth;

public sealed class CurrentAccountAccessor(IHttpContextAccessor http) : ICurrentAccount
{
    public Guid? AccountId =>
        Guid.TryParse(http.HttpContext?.User.FindFirstValue("account_id"), out var id) && id != Guid.Empty ? id : null;
}
