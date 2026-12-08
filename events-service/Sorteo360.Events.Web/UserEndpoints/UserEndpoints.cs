using System.Net.Mail;
using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Users;
using Sorteo360.Events.Infrastructure.Keycloak;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using Sorteo360.Platform.Http;

namespace Sorteo360.Events.Web.UserEndpoints;

/// <summary>
/// El panel de usuarios de una cuenta: listar, crear con contraseña temporal, activar o desactivar
/// y poner otra contraseña temporal. Cada operación se limita a los usuarios de la cuenta de quien
/// llama (atributo <c>account_id</c>); uno de otra cuenta responde como inexistente.
/// </summary>
public sealed class UserEndpoints : IEndpoint
{
    private const int MinPasswordLength = 10;
    private const int MaxNameLength = 100;

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddServiceClient<IAccountUserDirectory, KeycloakAccountUserDirectory>(configuration, "Keycloak");
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/users")
            .WithApiVersionSet(versionSet)
            .WithTags("Users")
            .RequireAuthorization(AuthorizationPolicies.UsersManage)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        group.MapGet("", ListUsers)
            .MapToApiVersion(1)
            .WithName("ListAccountUsers")
            .WithSummary("Lista los usuarios de la cuenta y los roles que quien llama puede asignar.")
            .Produces<AccountUsersResponse>(StatusCodes.Status200OK);

        group.MapPost("", CreateUser)
            .MapToApiVersion(1)
            .WithName("CreateAccountUser")
            .WithSummary("Crea un usuario de la cuenta con una contraseña temporal.")
            .Produces<AccountUserResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPut("{userId:guid}/enabled", SetEnabled)
            .MapToApiVersion(1)
            .WithName("SetAccountUserEnabled")
            .WithSummary("Activa o desactiva un usuario de la cuenta.")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("{userId:guid}/password", ResetPassword)
            .MapToApiVersion(1)
            .WithName("ResetAccountUserPassword")
            .WithSummary("Pone una contraseña temporal nueva a un usuario de la cuenta.")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<IResult> ListUsers(
        HttpContext httpContext,
        [FromServices] IAccountUserDirectory users,
        [FromServices] ICurrentAccount account,
        CancellationToken cancellationToken)
    {
        if (account.TryAccountId is not { } accountId)
            return AccountUserErrors.NotFound().ToProblem();

        var result = await users.ListAsync(accountId, cancellationToken);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(new AccountUsersResponse
            {
                Users = result.Value.Select(AccountUserResponse.From).ToList(),
                AssignableRoles = AccountUserRoles.AssignableBy(CallerHas(httpContext)),
            });
    }

    private static async Task<IResult> CreateUser(
        [FromBody] CreateAccountUserRequest request,
        HttpContext httpContext,
        [FromServices] IAccountUserDirectory users,
        [FromServices] ICurrentAccount account,
        CancellationToken cancellationToken)
    {
        if (account.TryAccountId is not { } accountId)
            return AccountUserErrors.NotFound().ToProblem();

        var errors = new Dictionary<string, string[]>();
        var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
        if (!MailAddress.TryCreate(email, out var parsed) || parsed.Address != email)
            errors["Email"] = ["Escriba un correo válido."];
        var firstName = request.FirstName?.Trim() ?? string.Empty;
        if (firstName.Length is 0 or > MaxNameLength)
            errors["FirstName"] = ["El nombre es obligatorio (hasta 100 caracteres)."];
        var lastName = request.LastName?.Trim() ?? string.Empty;
        if (lastName.Length > MaxNameLength)
            errors["LastName"] = ["El apellido admite hasta 100 caracteres."];
        if ((request.TemporaryPassword ?? string.Empty).Length < MinPasswordLength)
            errors["TemporaryPassword"] = [$"La contraseña temporal necesita al menos {MinPasswordLength} caracteres."];
        if (errors.Count > 0)
            return Results.ValidationProblem(errors);

        if (!AccountUserRoles.AssignableBy(CallerHas(httpContext)).Contains(request.Role ?? string.Empty))
            return AccountUserErrors.RoleNotAllowed().ToProblem();

        var created = await users.CreateAsync(
            accountId,
            new NewAccountUser(email, firstName, lastName, request.Role!, request.TemporaryPassword!),
            cancellationToken);
        if (created.IsFailure)
            return created.Error.ToProblem();

        var read = await users.GetAsync(accountId, created.Value, cancellationToken);
        return read.IsSuccess && read.Value.HasValue
            ? Results.Created($"{httpContext.Request.Path}/{created.Value:D}", AccountUserResponse.From(read.Value.Value))
            : Results.Created($"{httpContext.Request.Path}/{created.Value:D}", null);
    }

    private static async Task<IResult> SetEnabled(
        [FromRoute] Guid userId,
        [FromBody] SetAccountUserEnabledRequest request,
        HttpContext httpContext,
        [FromServices] IAccountUserDirectory users,
        [FromServices] ICurrentAccount account,
        [FromServices] ICurrentUser currentUser,
        CancellationToken cancellationToken)
    {
        var found = await FindAsync(users, account, userId, cancellationToken);
        if (found.IsFailure)
            return found.Error.ToProblem();
        if (!request.Enabled && userId == currentUser.Id)
            return AccountUserErrors.NotYourself().ToProblem();
        if (!AccountUserRoles.CanManage(CallerHas(httpContext), found.Value.Role))
            return AccountUserErrors.RoleNotAllowed().ToProblem();

        var result = await users.SetEnabledAsync(userId, request.Enabled, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> ResetPassword(
        [FromRoute] Guid userId,
        [FromBody] ResetAccountUserPasswordRequest request,
        HttpContext httpContext,
        [FromServices] IAccountUserDirectory users,
        [FromServices] ICurrentAccount account,
        CancellationToken cancellationToken)
    {
        if ((request.TemporaryPassword ?? string.Empty).Length < MinPasswordLength)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["TemporaryPassword"] = [$"La contraseña temporal necesita al menos {MinPasswordLength} caracteres."],
            });
        }

        var found = await FindAsync(users, account, userId, cancellationToken);
        if (found.IsFailure)
            return found.Error.ToProblem();
        if (!AccountUserRoles.CanManage(CallerHas(httpContext), found.Value.Role))
            return AccountUserErrors.RoleNotAllowed().ToProblem();

        var result = await users.ResetPasswordAsync(userId, request.TemporaryPassword!, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    /// <summary>Que el usuario exista y sea de la cuenta de quien llama.</summary>
    private static async Task<CSharpFunctionalExtensions.Result<AccountUser, BaseError>> FindAsync(
        IAccountUserDirectory users, ICurrentAccount account, Guid userId, CancellationToken cancellationToken)
    {
        if (account.TryAccountId is not { } accountId)
            return CSharpFunctionalExtensions.Result.Failure<AccountUser, BaseError>(AccountUserErrors.NotFound());

        var read = await users.GetAsync(accountId, userId, cancellationToken);
        if (read.IsFailure)
            return CSharpFunctionalExtensions.Result.Failure<AccountUser, BaseError>(read.Error);
        return read.Value.HasValue
            ? CSharpFunctionalExtensions.Result.Success<AccountUser, BaseError>(read.Value.Value)
            : CSharpFunctionalExtensions.Result.Failure<AccountUser, BaseError>(AccountUserErrors.NotFound());
    }

    /// <summary>
    /// Los roles de quien llama para decidir qué puestos da. Dentro de la cuenta de un cliente
    /// (<see cref="CurrentAccountAccessor.ActAsHeader"/>), <c>platform-admin</c> actúa como su
    /// administrador de cuenta: nunca da el general, que trae la administración de toda la plataforma.
    /// </summary>
    internal static Func<string, bool> CallerHas(HttpContext httpContext)
    {
        if (CurrentAccountAccessor.ActingAs(httpContext) is null)
            return httpContext.User.IsInRole;
        return role => role switch
        {
            AccountUserRoles.CentralAdmin => false,
            AccountUserRoles.AccountAdmin => true,
            _ => httpContext.User.IsInRole(role),
        };
    }
}

public sealed record CreateAccountUserRequest(
    string? Email,
    string? FirstName,
    string? LastName,
    string? Role,
    string? TemporaryPassword);

public sealed record SetAccountUserEnabledRequest(bool Enabled);

public sealed record ResetAccountUserPasswordRequest(string? TemporaryPassword);

public sealed record AccountUsersResponse
{
    public IReadOnlyList<AccountUserResponse> Users { get; init; } = [];

    /// <summary>Los puestos que quien llama puede dar, de mayor a menor.</summary>
    public IReadOnlyList<string> AssignableRoles { get; init; } = [];
}

public sealed record AccountUserResponse
{
    public Guid Id { get; init; }
    public string Username { get; init; } = string.Empty;
    public string? Email { get; init; }
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public bool Enabled { get; init; }
    public string? Role { get; init; }
    public DateTimeOffset? CreatedAt { get; init; }

    public static AccountUserResponse From(AccountUser u) => new()
    {
        Id = u.Id,
        Username = u.Username,
        Email = u.Email,
        FirstName = u.FirstName,
        LastName = u.LastName,
        Enabled = u.Enabled,
        Role = u.Role,
        CreatedAt = u.CreatedAt,
    };
}
