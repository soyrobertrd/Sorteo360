using Sorteo360.Events.Core.Users;
using Shouldly;

namespace Sorteo360.Events.Tests.Unit.Accounts;

/// <summary>
/// El techo del panel de usuarios: nadie da ni toca un puesto con más de lo que tiene
/// (auditoría 2026-11 run-2, NV1 y NV2).
/// </summary>
public sealed class AccountUserRolesTests
{
    // Roles efectivos del compuesto account_admin (realm JSON): incluye convocatorias y check-in.
    private static readonly string[] AccountAdmin =
        ["account_admin", "events:write", "events:start", "events:cancel", "events:close",
         "raffles:write", "raffles:draw", "users:manage", "events:delete",
         "campaigns:write", "campaigns:launch", "convocatorias:read",
         "check-in:write", "check-in:read", "platform:staff"];

    private static readonly string[] CentralAdmin =
        ["central_admin", "campaigns:write", "campaigns:launch", "convocatorias:read",
         "check-in:write", "check-in:read", "users:manage", "platform:staff"];

    private static Func<string, bool> Has(string[] roles) => roles.Contains;

    [Fact]
    public void AssignableBy_ReturnsAllAccountJobsExceptCentralAdmin_ForAnAccountAdmin()
    {
        AccountUserRoles.AssignableBy(Has(AccountAdmin))
            .ShouldBe(["account_admin", "opt_director", "opt_coordinator", "proyector", "event_staff"]);
    }

    [Fact]
    public void AssignableBy_ReturnsEveryRole_ForACentralAdmin()
    {
        AccountUserRoles.AssignableBy(Has(CentralAdmin))
            .ShouldBe(["central_admin", "account_admin", "opt_director", "opt_coordinator", "proyector", "event_staff"]);
    }

    [Theory]
    [InlineData("central_admin", false)]
    [InlineData("opt_director", true)]
    [InlineData("opt_coordinator", true)]
    [InlineData("event_staff", true)]
    [InlineData("account_admin", true)]
    [InlineData("proyector", true)]
    [InlineData(null, true)]
    public void CanManage_ReturnsWhetherAnAccountAdminMayTouchTheTarget(string? targetRole, bool expected)
    {
        AccountUserRoles.CanManage(Has(AccountAdmin), targetRole).ShouldBe(expected);
    }
}
