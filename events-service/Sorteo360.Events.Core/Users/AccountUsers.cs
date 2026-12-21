using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Users;

/// <summary>
/// Una persona que entra a la plataforma, vista desde el panel de usuarios de su cuenta. El rol es
/// el puesto (un compuesto del realm, ADR-0010), no los roles funcionales que trae adentro.
/// </summary>
public sealed record AccountUser(
    Guid Id,
    string Username,
    string? Email,
    string FirstName,
    string LastName,
    bool Enabled,
    string? Role,
    DateTimeOffset? CreatedAt);

/// <summary>Un usuario nuevo: entra con una contraseña temporal que Keycloak le pide cambiar.</summary>
public sealed record NewAccountUser(
    string Email,
    string FirstName,
    string LastName,
    string Role,
    string TemporaryPassword);

/// <summary>
/// Los usuarios del realm que pertenecen a una cuenta (atributo <c>account_id</c>). La
/// implementación habla con la Admin API de Keycloak; la cuenta de servicio necesita
/// <c>manage-users</c>.
/// </summary>
public interface IAccountUserDirectory
{
    Task<Result<IReadOnlyList<AccountUser>, BaseError>> ListAsync(Guid accountId, CancellationToken cancellationToken);

    /// <summary>El usuario, solo si es de <paramref name="accountId"/>: uno de otra cuenta no existe.</summary>
    Task<Result<Maybe<AccountUser>, BaseError>> GetAsync(Guid accountId, Guid userId, CancellationToken cancellationToken);

    Task<Result<Guid, BaseError>> CreateAsync(Guid accountId, NewAccountUser user, CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> SetEnabledAsync(Guid userId, bool enabled, CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> ResetPasswordAsync(Guid userId, string temporaryPassword, CancellationToken cancellationToken);
}

/// <summary>Los puestos que el panel asigna, y quién puede asignar cuál.</summary>
public static class AccountUserRoles
{
    public const string Operator = "opt_coordinator";
    public const string Supervisor = "opt_director";
    public const string Door = "event_staff";
    public const string Projector = "proyector";
    public const string AccountAdmin = "account_admin";
    public const string CentralAdmin = "central_admin";

    /// <summary>De mayor a menor: el rol que se muestra de un usuario es el primero que tiene.</summary>
    public static IReadOnlyList<string> All { get; } =
        [CentralAdmin, AccountAdmin, Supervisor, Operator, Projector, Door];

    // Roles de convocatorias y check-in que trae cada puesto (realm JSON). Nadie da más de lo que
    // tiene; convocatorias ya separa por cuenta (`AccountId`) y `account_admin` los trae todos.
    private static readonly string[] ConvocatoriasRoles =
        ["campaigns:write", "campaigns:launch", "convocatorias:read", "check-in:write", "check-in:read"];

    private static readonly string[] CheckInRoles = ["check-in:write", "check-in:read"];

    /// <summary>
    /// Nadie da más de lo que tiene: un puesto de operación solo lo da quien ya tiene los roles de
    /// convocatorias y check-in que trae adentro (el administrador de cuenta los tiene, así que da
    /// todos menos el general); el de administrador de cuenta, quien lo es (o el general); y el general,
    /// solo otro general, porque trae los interruptores y la aprobación de planes de todas las cuentas.
    /// </summary>
    public static IReadOnlyList<string> AssignableBy(Func<string, bool> callerHas)
    {
        ArgumentNullException.ThrowIfNull(callerHas);

        var roles = new List<string>();
        if (callerHas(CentralAdmin))
            roles.Add(CentralAdmin);
        if (callerHas(AccountAdmin) || callerHas(CentralAdmin))
            roles.Add(AccountAdmin);
        if (ConvocatoriasRoles.All(callerHas))
            roles.AddRange([Supervisor, Operator]);
        roles.Add(Projector);
        if (CheckInRoles.All(callerHas))
            roles.Add(Door);
        return roles;
    }

    /// <summary>Si quien llama puede actuar sobre un usuario que ya tiene <paramref name="targetRole"/>.</summary>
    public static bool CanManage(Func<string, bool> callerHas, string? targetRole) =>
        targetRole is null || AssignableBy(callerHas).Contains(targetRole);
}

public static class AccountUserErrors
{
    public static BaseError NotFound() => new("El usuario no existe.", "USER_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError EmailTaken() => new(
        "Ya hay un usuario con ese correo.", "USER_EMAIL_TAKEN", ErrorKind.Conflict);

    public static BaseError RoleNotAllowed() => new(
        "No puede asignar ese rol.", "USER_ROLE_NOT_ALLOWED", ErrorKind.Forbidden);

    public static BaseError NotYourself() => new(
        "No puede desactivarse a sí mismo.", "USER_CANNOT_DISABLE_SELF", ErrorKind.Conflict);

    public static BaseError IdentityProviderUnavailable() => new(
        "El servicio de identidad no está disponible en este momento.",
        "IDENTITY_PROVIDER_UNAVAILABLE",
        ErrorKind.Unavailable);

    public static BaseError PasswordRejected(string? message) => new(
        string.IsNullOrWhiteSpace(message) ? "La contraseña no cumple la política de seguridad." : message,
        "PASSWORD_POLICY_REJECTED",
        ErrorKind.Invalid);
}
