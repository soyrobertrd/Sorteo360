using System.Security.Claims;
using CSharpFunctionalExtensions;
using Microsoft.AspNetCore.Http;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Tests.Unit.Shared;
using Sorteo360.Events.Core.Users;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.UserEndpoints;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.Accounts;

public sealed class PlatformAccountServiceTests
{
    private readonly IPlatformAccountRepository _repository = Substitute.For<IPlatformAccountRepository>();
    private readonly IAccountOnboardingRepository _onboarding = Substitute.For<IAccountOnboardingRepository>();
    private readonly IKeycloakAccountProvisioner _keycloak = Substitute.For<IKeycloakAccountProvisioner>();
    private readonly TestTimeProvider _clock = new();
    private readonly PlatformAccountService _sut;

    public PlatformAccountServiceTests()
    {
        _sut = new PlatformAccountService(_repository, _onboarding, _keycloak, _clock);
        _onboarding.HasActiveAccountWithEmailAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<bool, BaseError>(false));
        _repository.CreatePendingAsync(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<string>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(c => Result.Success<Account, BaseError>(SampleAccount(AccountStatus.PendingActivation, c.ArgAt<string>(0))));
        _repository.SetStatusAsync(Arg.Any<Guid>(), Arg.Any<string>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(c => Result.Success<Account, BaseError>(SampleAccount(c.ArgAt<string>(1), "Acme")));
    }

    [Fact]
    public async Task Create_ProvisionsTheAdminWithATemporaryPassword_AndActivatesTheAccount()
    {
        _keycloak.CreateAccountAdminAsync(default!, default!, default!, default, default, default)
            .ReturnsForAnyArgs(Result.Success<Guid, BaseError>(Guid.NewGuid()));

        var result = await _sut.CreateAsync(
            new CreateClientAccountInput(" Acme ", "pro", "Ana Pérez", " ANA@acme.com "), CancellationToken.None);

        result.IsSuccess.ShouldBeTrue();
        result.Value.AdminEmail.ShouldBe("ana@acme.com");
        result.Value.Account.Status.ShouldBe(AccountStatus.Active);
        await _keycloak.Received(1).CreateAccountAdminAsync(
            "ana@acme.com", "Ana Pérez", result.Value.TemporaryPassword, Arg.Any<Guid>(), Arg.Any<CancellationToken>(), true);
        await _repository.Received(1).CreatePendingAsync("Acme", "pro", "ana@acme.com", Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Create_DeletesThePendingAccount_WhenKeycloakFails()
    {
        _keycloak.CreateAccountAdminAsync(default!, default!, default!, default, default, default)
            .ReturnsForAnyArgs(Result.Failure<Guid, BaseError>(AccountErrors.EmailTaken()));

        var result = await _sut.CreateAsync(
            new CreateClientAccountInput("Acme", "pro", "Ana Pérez", "ana@acme.com"), CancellationToken.None);

        result.IsFailure.ShouldBeTrue();
        result.Error.Code.ShouldBe("ACCOUNT_EMAIL_TAKEN");
        await _repository.Received(1).DeletePendingAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>());
        await _repository.DidNotReceiveWithAnyArgs().SetStatusAsync(default, default!, default, default);
    }

    [Fact]
    public async Task Create_Rejects_WhenTheEmailAlreadyOwnsAnAccount()
    {
        _onboarding.HasActiveAccountWithEmailAsync("ana@acme.com", Arg.Any<CancellationToken>())
            .Returns(Result.Success<bool, BaseError>(true));

        var result = await _sut.CreateAsync(
            new CreateClientAccountInput("Acme", "pro", "Ana Pérez", "ana@acme.com"), CancellationToken.None);

        result.Error.Code.ShouldBe("ACCOUNT_EMAIL_TAKEN");
        await _repository.DidNotReceiveWithAnyArgs().CreatePendingAsync(default!, default!, default!, default, default);
    }

    [Theory]
    [InlineData("", "pro", "Ana", "ana@acme.com")]
    [InlineData("Acme", "pro", "", "ana@acme.com")]
    [InlineData("Acme", "pro", "Ana", "sin-arroba")]
    [InlineData("Acme", "platino", "Ana", "ana@acme.com")]
    public async Task Create_ValidatesTheInput(string company, string plan, string name, string email)
    {
        var result = await _sut.CreateAsync(new CreateClientAccountInput(company, plan, name, email), CancellationToken.None);

        result.Error.Code.ShouldBe("ACCOUNT_INVALID");
    }

    [Fact]
    public async Task SetEnabled_RefusesToSuspendTheMainAccount()
    {
        var result = await _sut.SetEnabledAsync(Account.DefaultBanreservasAccountId, enabled: false, CancellationToken.None);

        result.Error.Code.ShouldBe("ACCOUNT_CANNOT_BE_SUSPENDED");
    }

    [Fact]
    public void TemporaryPassword_MeetsTheRealmPolicyAndVaries()
    {
        var passwords = Enumerable.Range(0, 200).Select(_ => PlatformAccountService.GenerateTemporaryPassword()).ToList();

        foreach (var password in passwords)
        {
            password.Length.ShouldBe(14);
            password.Count(char.IsDigit).ShouldBeGreaterThanOrEqualTo(2);
            password.Any(char.IsUpper).ShouldBeTrue();
            password.Any(char.IsLower).ShouldBeTrue();
            password.IndexOfAny(['0', 'O', '1', 'l', 'I']).ShouldBe(-1);
        }
        passwords.Distinct().Count().ShouldBe(passwords.Count);
    }

    [Fact]
    public void ActAsHeader_OnlyWorksForPlatformAdmin()
    {
        var target = Guid.NewGuid();
        var own = Guid.NewGuid();

        AccountFor(own, target, "platform-admin").ShouldBe(target);
        AccountFor(own, target, "events:write").ShouldBe(own);
        AccountFor(own, actAs: null, "platform-admin").ShouldBe(own);
    }

    [Fact]
    public void InsideAClientAccount_PlatformAdminGivesAccountAdminButNeverCentralAdmin()
    {
        var context = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity(
                [new Claim("roles", "central_admin"), new Claim("roles", "platform-admin"),
                 new Claim("roles", "check-in:write"), new Claim("roles", "check-in:read")],
                "test", "sub", "roles")),
        };
        AccountUserRoles.AssignableBy(UserEndpoints.CallerHas(context)).ShouldContain(AccountUserRoles.CentralAdmin);

        context.Request.Headers[CurrentAccountAccessor.ActAsHeader] = Guid.NewGuid().ToString();
        var assignable = AccountUserRoles.AssignableBy(UserEndpoints.CallerHas(context));

        assignable.ShouldNotContain(AccountUserRoles.CentralAdmin);
        assignable.ShouldContain(AccountUserRoles.AccountAdmin);
        assignable.ShouldContain(AccountUserRoles.Door);
    }

    private static Guid? AccountFor(Guid own, Guid? actAs, string role)
    {
        var context = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity(
                [new Claim("account_id", own.ToString()), new Claim("roles", role)], "test", "sub", "roles")),
        };
        if (actAs is { } id)
            context.Request.Headers[CurrentAccountAccessor.ActAsHeader] = id.ToString();
        return new CurrentAccountAccessor(new HttpContextAccessor { HttpContext = context }).TryAccountId;
    }

    private static Account SampleAccount(string status, string name) => new(
        Guid.NewGuid(), name, "pro", status, "ana@acme.com", null, null, null,
        DateTimeOffset.UnixEpoch, DateTimeOffset.UnixEpoch);
}
