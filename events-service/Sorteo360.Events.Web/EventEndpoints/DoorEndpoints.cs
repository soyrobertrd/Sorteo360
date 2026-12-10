using System.Security.Claims;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.EventEndpoints;

/// <summary>
/// Las puertas del evento y la entrada por ellas. Con el id de un sorteo de un evento, todo se
/// resuelve al evento: sus sorteos comparten padrón, puertas y entradas.
/// </summary>
public sealed class DoorEndpoints : IEndpoint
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

        var doors = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/doors")
            .WithApiVersionSet(versionSet)
            .WithTags("Doors")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        // La puerta las lista para elegir la suya; el personal de la plataforma, para administrarlas.
        doors.MapGet("", ListDoors)
            .MapToApiVersion(1)
            .WithName("ListEventDoors")
            .WithSummary("Lista las puertas del evento.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.CheckInRead, AuthorizationPolicies.PlatformStaff))
            .Produces<IReadOnlyList<DoorResponse>>();

        doors.MapPost("", CreateDoor)
            .MapToApiVersion(1)
            .WithName("CreateEventDoor")
            .WithSummary("Crea una puerta con nombre (de la entrada general o de una sesión).")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<DoorResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        doors.MapPut("{doorId:guid}", UpdateDoor)
            .MapToApiVersion(1)
            .WithName("UpdateEventDoor")
            .WithSummary("Renombra, activa o desactiva una puerta.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<DoorResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        doors.MapDelete("{doorId:guid}", DeleteDoor)
            .MapToApiVersion(1)
            .WithName("DeleteEventDoor")
            .WithSummary("Borra una puerta sin entradas; con entradas, solo la desactiva.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status204NoContent);

        var door = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/door")
            .WithApiVersionSet(versionSet)
            .WithTags("Doors")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        door.MapPost("check-in", CheckIn)
            .MapToApiVersion(1)
            .WithName("DoorCheckIn")
            .WithSummary("Registra la entrada de una persona por un código (QR, barras, ID) o elegida de la lista.")
            .WithDescription("Responde entered, already (con puerta, hora y quién), not_found o ambiguous (con los candidatos, sin registrar a nadie). La primera entrada gana aunque dos puertas lean a la misma persona a la vez.")
            .RequireAuthorization(AuthorizationPolicies.CheckInWrite)
            .Produces<DoorCheckInResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        door.MapPost("walk-in", WalkIn)
            .MapToApiVersion(1)
            .WithName("DoorWalkIn")
            .WithSummary("Registra en la puerta a quien no está en la lista, si el evento lo permite.")
            .WithDescription("Agrega a la persona con su nombre y su ID (origen door) y registra su entrada. Con la lista cerrada responde 409 DOOR_WALK_INS_CLOSED.")
            .RequireAuthorization(AuthorizationPolicies.CheckInWrite)
            .Produces<DoorCheckInResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        door.MapPost("check-in/{checkInId:guid}/undo", UndoCheckIn)
            .MapToApiVersion(1)
            .WithName("UndoDoorCheckIn")
            .WithSummary("Deshace una entrada recién registrada.")
            .RequireAuthorization(AuthorizationPolicies.CheckInWrite)
            .Produces(StatusCodes.Status204NoContent);

        door.MapGet("people", SearchPeople)
            .MapToApiVersion(1)
            .WithName("SearchDoorPeople")
            .WithSummary("Busca en el padrón por nombre o ID (sin tildes, palabra por palabra), paginado.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.CheckInRead, AuthorizationPolicies.PlatformStaff))
            .Produces<DoorPeopleResponse>();

        door.MapGet("summary", Summary)
            .MapToApiVersion(1)
            .WithName("DoorSummary")
            .WithSummary("Entradas por puerta y por operador.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.CheckInRead, AuthorizationPolicies.PlatformStaff))
            .Produces<DoorSummary>();
    }

    private static async Task<IResult> ListDoors([FromRoute] Guid eventId, [FromServices] DoorService service, CancellationToken ct)
    {
        var result = await service.ListAsync(eventId, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value.Select(DoorResponse.From).ToList());
    }

    private static async Task<IResult> CreateDoor(
        [FromRoute] Guid eventId, [FromBody] DoorRequest request, [FromServices] DoorService service, CancellationToken ct)
    {
        var result = await service.CreateAsync(eventId, request.Name, request.SessionId, ct, request.Audience);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Created($"/v1/events/{eventId}/doors/{result.Value.Id}", DoorResponse.From(result.Value));
    }

    private static async Task<IResult> UpdateDoor(
        [FromRoute] Guid eventId, [FromRoute] Guid doorId, [FromBody] DoorRequest request,
        [FromServices] DoorService service, CancellationToken ct)
    {
        var result = await service.UpdateAsync(eventId, doorId, request.Name, request.Active ?? true, ct, request.Audience);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(DoorResponse.From(result.Value));
    }

    private static async Task<IResult> DeleteDoor(
        [FromRoute] Guid eventId, [FromRoute] Guid doorId, [FromServices] DoorService service, CancellationToken ct)
    {
        var result = await service.DeleteAsync(eventId, doorId, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> CheckIn(
        [FromRoute] Guid eventId,
        [FromBody] DoorCheckInRequest request,
        HttpContext httpContext,
        [FromServices] DoorService service,
        [FromServices] ICurrentUser currentUser,
        [FromServices] IAuthorizationService authorization,
        CancellationToken ct)
    {
        if (request.AuthorizeOverLimit && !await CanAuthorizeAsync(authorization, httpContext.User))
            return Results.Forbid();
        var result = await service.CheckInAsync(
            eventId, request.Code, request.ParticipantId, request.DoorId, request.Method,
            currentUser.Id, OperatorName(httpContext.User), ct, request.AuthorizeOverLimit);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(DoorCheckInResponse.From(result.Value));
    }

    private static async Task<IResult> WalkIn(
        [FromRoute] Guid eventId,
        [FromBody] DoorWalkInRequest request,
        HttpContext httpContext,
        [FromServices] DoorService service,
        [FromServices] ICurrentUser currentUser,
        [FromServices] IAuthorizationService authorization,
        CancellationToken ct)
    {
        if (request.AuthorizeOverLimit && !await CanAuthorizeAsync(authorization, httpContext.User))
            return Results.Forbid();
        var result = await service.WalkInAsync(
            eventId, request.FullName, request.IdNumber, request.Email, request.DoorId,
            currentUser.Id, OperatorName(httpContext.User), ct, request.AuthorizeOverLimit);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(DoorCheckInResponse.From(result.Value));
    }

    private static async Task<IResult> UndoCheckIn(
        [FromRoute] Guid eventId, [FromRoute] Guid checkInId, [FromServices] DoorService service, CancellationToken ct)
    {
        var result = await service.UndoAsync(eventId, checkInId, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> SearchPeople(
        [FromRoute] Guid eventId,
        [FromQuery] string? q,
        [FromQuery] bool? checkedIn,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        [FromServices] DoorService service,
        CancellationToken ct)
    {
        var result = await service.SearchAsync(eventId, q, checkedIn, page ?? 1, pageSize ?? 25, ct);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(new DoorPeopleResponse(result.Value.Items.Select(DoorPersonResponse.From).ToList(), result.Value.Total));
    }

    private static async Task<IResult> Summary([FromRoute] Guid eventId, [FromServices] DoorService service, CancellationToken ct)
    {
        var result = await service.SummaryAsync(eventId, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<bool> CanAuthorizeAsync(IAuthorizationService authorization, ClaimsPrincipal user) =>
        (await authorization.AuthorizeAsync(user, AuthorizationPolicies.RafflesWrite)).Succeeded;

    /// <summary>El nombre de quien está en la puerta, del token (el de Keycloak o su usuario).</summary>
    internal static string? OperatorName(ClaimsPrincipal user) =>
        user.FindFirstValue("name") ?? user.FindFirstValue("preferred_username");
}

public sealed record DoorRequest(string? Name, bool? Active = null, Guid? SessionId = null, string? Audience = null);

public sealed record DoorResponse(Guid Id, string Name, bool Active, Guid? SessionId, string Audience)
{
    public static DoorResponse From(Door d) => new(d.Id, d.Name, d.Active, d.SessionId, d.Audience);
}

/// <summary><c>AuthorizeOverLimit</c> deja pasar sobre el tope de participantes; exige <c>raffles:write</c>.</summary>
public sealed record DoorWalkInRequest(string? FullName, string? IdNumber, string? Email, Guid? DoorId, bool AuthorizeOverLimit = false);

public sealed record DoorCheckInRequest(string? Code, Guid? ParticipantId, Guid? DoorId, string? Method, bool AuthorizeOverLimit = false);

public sealed record DoorPersonResponse(
    Guid Id, string Name, string? EmployeeCode, string? Detail, bool CheckedIn,
    DateTimeOffset? CheckedInAt, string? DoorName, string? CheckedInByName)
{
    public static DoorPersonResponse From(DoorPerson p) =>
        new(p.Id, p.Name, p.EmployeeCode, p.Detail, p.CheckedIn, p.CheckedInAt, p.DoorName, p.CheckedInByName);
}

public sealed record DoorCheckInResponse(
    string Status,
    DoorPersonResponse? Person,
    Guid? CheckInId,
    IReadOnlyList<DoorPersonResponse> Candidates,
    string? Detail)
{
    public static DoorCheckInResponse From(DoorCheckInResult r) => new(
        r.Status,
        r.Person is null ? null : DoorPersonResponse.From(r.Person),
        r.CheckInId,
        r.Candidates.Select(DoorPersonResponse.From).ToList(),
        r.Detail);
}

public sealed record DoorPeopleResponse(IReadOnlyList<DoorPersonResponse> Items, int Total);
