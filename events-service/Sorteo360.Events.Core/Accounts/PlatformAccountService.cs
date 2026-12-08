using System.Security.Cryptography;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Accounts;

/// <summary>Una cuenta cliente en la lista de <c>platform-admin</c>, con lo que tiene creado.</summary>
public sealed record PlatformAccountListItem(Account Account, int EventsCount);

/// <summary>Lo que pide <c>platform-admin</c> para dar de alta a un cliente.</summary>
public sealed record CreateClientAccountInput(
    string CompanyName,
    string Plan,
    string AdminFullName,
    string AdminEmail);

/// <summary>
/// La cuenta creada y la contraseña temporal de su primer administrador. La contraseña se muestra
/// una sola vez a quien la creó: no se guarda ni se registra en ningún log.
/// </summary>
public sealed record CreatedClientAccount(Account Account, string AdminEmail, string TemporaryPassword);

public interface IPlatformAccountRepository
{
    Task<Result<IReadOnlyList<PlatformAccountListItem>, BaseError>> ListAsync(CancellationToken cancellationToken);

    /// <summary>Crea la cuenta en <see cref="AccountStatus.PendingActivation"/> hasta que exista su usuario.</summary>
    Task<Result<Account, BaseError>> CreatePendingAsync(
        string companyName,
        string plan,
        string ownerEmail,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    Task<Result<Account, BaseError>> SetStatusAsync(
        Guid accountId,
        string status,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    /// <summary>Borra una cuenta pendiente que no llegó a tener usuario (compensación del alta).</summary>
    Task<UnitResult<BaseError>> DeletePendingAsync(Guid accountId, CancellationToken cancellationToken);
}

public interface IPlatformAccountService
{
    Task<Result<IReadOnlyList<PlatformAccountListItem>, BaseError>> ListAsync(CancellationToken cancellationToken);
    Task<Result<CreatedClientAccount, BaseError>> CreateAsync(CreateClientAccountInput input, CancellationToken cancellationToken);
    Task<Result<Account, BaseError>> SetEnabledAsync(Guid accountId, bool enabled, CancellationToken cancellationToken);
}

/// <summary>
/// Alta de clientes por <c>platform-admin</c>, sin el registro público: la cuenta nace activa con su
/// primer administrador en Keycloak y una contraseña temporal que Keycloak obliga a cambiar en el
/// primer inicio de sesión.
/// </summary>
public sealed class PlatformAccountService : IPlatformAccountService
{
    private readonly IPlatformAccountRepository _repository;
    private readonly IAccountOnboardingRepository _onboarding;
    private readonly IKeycloakAccountProvisioner _keycloak;
    private readonly TimeProvider _clock;

    public PlatformAccountService(
        IPlatformAccountRepository repository,
        IAccountOnboardingRepository onboarding,
        IKeycloakAccountProvisioner keycloak,
        TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(repository);
        ArgumentNullException.ThrowIfNull(onboarding);
        ArgumentNullException.ThrowIfNull(keycloak);
        ArgumentNullException.ThrowIfNull(clock);
        _repository = repository;
        _onboarding = onboarding;
        _keycloak = keycloak;
        _clock = clock;
    }

    public Task<Result<IReadOnlyList<PlatformAccountListItem>, BaseError>> ListAsync(CancellationToken cancellationToken) =>
        _repository.ListAsync(cancellationToken);

    public async Task<Result<CreatedClientAccount, BaseError>> CreateAsync(
        CreateClientAccountInput input,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(input);

        var companyName = input.CompanyName?.Trim();
        var fullName = input.AdminFullName?.Trim();
        var email = input.AdminEmail?.Trim().ToLowerInvariant();
        var plan = input.Plan?.Trim().ToLowerInvariant();

        if (string.IsNullOrWhiteSpace(companyName))
            return Invalid("El nombre de la empresa es obligatorio.");
        if (string.IsNullOrWhiteSpace(fullName))
            return Invalid("El nombre del administrador es obligatorio.");
        if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
            return Invalid("Debe indicar un correo electrónico válido.");
        if (!PlanCatalog.IsValidPlan(plan))
            return Invalid("El plan indicado no existe.");

        var taken = await _onboarding.HasActiveAccountWithEmailAsync(email, cancellationToken);
        if (taken.IsFailure)
            return Result.Failure<CreatedClientAccount, BaseError>(taken.Error);
        if (taken.Value)
            return Result.Failure<CreatedClientAccount, BaseError>(AccountErrors.EmailTaken());

        var now = _clock.GetUtcNow();
        var created = await _repository.CreatePendingAsync(companyName, plan!, email, now, cancellationToken);
        if (created.IsFailure)
            return Result.Failure<CreatedClientAccount, BaseError>(created.Error);

        var account = created.Value;
        var password = GenerateTemporaryPassword();
        var provisioned = await _keycloak.CreateAccountAdminAsync(
            email, fullName, password, account.Id, cancellationToken, temporaryPassword: true);
        if (provisioned.IsFailure)
        {
            // Sin usuario la cuenta no sirve: se borra para que el alta se pueda repetir limpia.
            await _repository.DeletePendingAsync(account.Id, cancellationToken);
            return Result.Failure<CreatedClientAccount, BaseError>(provisioned.Error);
        }

        var activated = await _repository.SetStatusAsync(account.Id, AccountStatus.Active, now, cancellationToken);
        if (activated.IsFailure)
            return Result.Failure<CreatedClientAccount, BaseError>(activated.Error);

        return new CreatedClientAccount(activated.Value, email, password);
    }

    public Task<Result<Account, BaseError>> SetEnabledAsync(Guid accountId, bool enabled, CancellationToken cancellationToken)
    {
        // La cuenta de Banreservas sostiene la operación sembrada; suspenderla dejaría sin acceso a todos.
        if (!enabled && accountId == Account.DefaultBanreservasAccountId)
        {
            return Task.FromResult(Result.Failure<Account, BaseError>(new BaseError(
                "La cuenta principal de la plataforma no se puede suspender.",
                "ACCOUNT_CANNOT_BE_SUSPENDED",
                ErrorKind.Conflict)));
        }

        return _repository.SetStatusAsync(
            accountId,
            enabled ? AccountStatus.Active : AccountStatus.Suspended,
            _clock.GetUtcNow(),
            cancellationToken);
    }

    // Sin 0/O, 1/l/I: se dicta por teléfono o se copia a mano.
    private const string Upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private const string Lower = "abcdefghijkmnpqrstuvwxyz";
    private const string Digits = "23456789";

    /// <summary>
    /// 14 caracteres en tres grupos ("Kfqm-x7Rp-4tw9"): cumple la política del realm (10 o más,
    /// un dígito) con margen y lleva al menos una mayúscula, una minúscula y dos dígitos.
    /// </summary>
    public static string GenerateTemporaryPassword()
    {
        var all = Upper + Lower + Digits;
        var chars = new char[12];
        chars[0] = Upper[RandomNumberGenerator.GetInt32(Upper.Length)];
        chars[1] = Lower[RandomNumberGenerator.GetInt32(Lower.Length)];
        chars[2] = Digits[RandomNumberGenerator.GetInt32(Digits.Length)];
        chars[3] = Digits[RandomNumberGenerator.GetInt32(Digits.Length)];
        for (var i = 4; i < chars.Length; i++)
            chars[i] = all[RandomNumberGenerator.GetInt32(all.Length)];
        RandomNumberGenerator.Shuffle(chars.AsSpan());
        return $"{new string(chars, 0, 4)}-{new string(chars, 4, 4)}-{new string(chars, 8, 4)}";
    }

    private static Result<CreatedClientAccount, BaseError> Invalid(string message) =>
        Result.Failure<CreatedClientAccount, BaseError>(new BaseError(message, "ACCOUNT_INVALID", ErrorKind.Invalid));
}
