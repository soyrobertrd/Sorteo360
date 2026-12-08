using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.AccountEndpoints;

/// <summary>
/// Clientes de la plataforma (<c>platform-admin</c>): listar las cuentas, dar de alta una con su
/// primer administrador y contraseña temporal, y suspenderla o reactivarla. Para trabajar dentro de
/// una cuenta, <c>platform-admin</c> manda la cabecera <c>X-Account-Id</c> (ver
/// <see cref="CurrentAccountAccessor"/>).
/// </summary>
public sealed class PlatformAccountEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/admin/accounts")
            .WithApiVersionSet(versionSet)
            .WithTags("Platform Admin Accounts")
            .RequireAuthorization(AuthorizationPolicies.PlatformAdmin)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapGet("", ListAccounts)
            .MapToApiVersion(1)
            .WithName("ListPlatformAccounts")
            .WithSummary("Lista las cuentas cliente con su plan, estado y cantidad de eventos.")
            .Produces<IReadOnlyList<PlatformAccountResponse>>(StatusCodes.Status200OK);

        group.MapPost("", CreateAccount)
            .MapToApiVersion(1)
            .WithName("CreatePlatformAccount")
            .WithSummary("Da de alta un cliente con su primer administrador y una contraseña temporal que se muestra una sola vez.")
            .Produces<CreatedPlatformAccountResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        group.MapPost("{id:guid}/status", SetAccountStatus)
            .MapToApiVersion(1)
            .WithName("SetPlatformAccountStatus")
            .WithSummary("Suspende o reactiva una cuenta cliente.")
            .Produces<PlatformAccountResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> ListAccounts(
        [FromServices] IPlatformAccountService service,
        CancellationToken cancellationToken)
    {
        var result = await service.ListAsync(cancellationToken);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(result.Value.Select(i => PlatformAccountResponse.From(i.Account, i.EventsCount)).ToList());
    }

    private static async Task<IResult> CreateAccount(
        [FromBody] CreatePlatformAccountRequest request,
        [FromServices] IPlatformAccountService service,
        CancellationToken cancellationToken)
    {
        var result = await service.CreateAsync(
            new CreateClientAccountInput(request.CompanyName, request.Plan, request.AdminFullName, request.AdminEmail),
            cancellationToken);
        if (result.IsFailure)
            return result.Error.ToProblem();

        var created = result.Value;
        return Results.Created(
            $"/v1/admin/accounts/{created.Account.Id}",
            new CreatedPlatformAccountResponse(
                PlatformAccountResponse.From(created.Account, 0),
                created.AdminEmail,
                created.TemporaryPassword));
    }

    private static async Task<IResult> SetAccountStatus(
        [FromRoute] Guid id,
        [FromBody] SetPlatformAccountStatusRequest request,
        [FromServices] IPlatformAccountService service,
        CancellationToken cancellationToken)
    {
        var result = await service.SetEnabledAsync(id, request.Enabled, cancellationToken);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(PlatformAccountResponse.From(result.Value, null));
    }
}

public sealed record CreatePlatformAccountRequest(
    string CompanyName,
    string Plan,
    string AdminFullName,
    string AdminEmail);

public sealed record SetPlatformAccountStatusRequest(bool Enabled);

public sealed record PlatformAccountResponse(
    Guid Id,
    string Name,
    string Plan,
    string Status,
    string? OwnerEmail,
    DateTimeOffset CreatedAt,
    int? EventsCount)
{
    public static PlatformAccountResponse From(Account account, int? eventsCount) => new(
        account.Id,
        account.Name,
        account.Plan,
        account.Status,
        account.OwnerEmail,
        account.CreatedAt,
        eventsCount);
}

/// <summary>La contraseña temporal viaja solo en esta respuesta; no se puede volver a pedir.</summary>
public sealed record CreatedPlatformAccountResponse(
    PlatformAccountResponse Account,
    string AdminEmail,
    string TemporaryPassword);
