using System.Security.Claims;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.StaffOperations;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.EventEndpoints;

public sealed class StaffShiftEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<IStaffShiftRepository, StaffShiftRepository>();
        services.AddScoped<StaffShiftService>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/shifts")
            .WithApiVersionSet(versionSet)
            .WithTags("StaffShifts")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("", ListShifts)
            .MapToApiVersion(1)
            .WithName("ListStaffShifts")
            .WithSummary("Lista turnos de personal del evento.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.CheckInRead, AuthorizationPolicies.PlatformStaff))
            .Produces<IReadOnlyList<StaffShiftResponse>>();

        group.MapPost("", CreateShift)
            .MapToApiVersion(1)
            .WithName("CreateStaffShift")
            .WithSummary("Crea un turno de personal y opcionalmente sus tareas iniciales.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.EventsWrite, AuthorizationPolicies.UsersManage))
            .Produces<StaffShiftResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPatch("{shiftId:guid}", UpdateShift)
            .MapToApiVersion(1)
            .WithName("UpdateStaffShift")
            .WithSummary("Actualiza puesto, puerta, horario, operador, notas o estado de un turno.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.EventsWrite, AuthorizationPolicies.UsersManage))
            .Produces<StaffShiftResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("{shiftId:guid}", DeleteShift)
            .MapToApiVersion(1)
            .WithName("DeleteStaffShift")
            .WithSummary("Elimina un turno en estado scheduled.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.EventsWrite, AuthorizationPolicies.UsersManage))
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("{shiftId:guid}/tasks", AddTask)
            .MapToApiVersion(1)
            .WithName("AddStaffShiftTask")
            .WithSummary("Agrega una tarea operativa al turno.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.EventsWrite, AuthorizationPolicies.UsersManage))
            .Produces<StaffShiftTaskResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPatch("{shiftId:guid}/tasks/{taskId:guid}", UpdateTask)
            .MapToApiVersion(1)
            .WithName("UpdateStaffShiftTask")
            .WithSummary("Marca/desmarca una tarea o edita sus datos (admin).")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.EventsWrite, AuthorizationPolicies.UsersManage))
            .Produces<StaffShiftTaskResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapDelete("{shiftId:guid}/tasks/{taskId:guid}", DeleteTask)
            .MapToApiVersion(1)
            .WithName("DeleteStaffShiftTask")
            .WithSummary("Elimina una tarea del turno.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.EventsWrite, AuthorizationPolicies.UsersManage))
            .Produces(StatusCodes.Status204NoContent);
    }

    private static IResult ToErrorResult(BaseError error)
    {
        var status = error.Code switch
        {
            "SHIFT_INVALID_TIME_RANGE" or "SHIFT_INVALID_INPUT" or
            "TEAM_LINK_TOKEN_IN_QUERY" or "TEAM_LINK_INVALID_TARGET" or
            "TEAM_LINK_INVALID_EXPIRY" or "TEAM_LINK_INVALID_INPUT" => StatusCodes.Status400BadRequest,
            "TEAM_LINK_EXPIRED" or "TEAM_LINK_REVOKED" => StatusCodes.Status410Gone,
            _ => error.Kind switch
            {
                ErrorKind.Forbidden => StatusCodes.Status403Forbidden,
                ErrorKind.NotFound => StatusCodes.Status404NotFound,
                ErrorKind.Conflict => StatusCodes.Status409Conflict,
                _ => StatusCodes.Status500InternalServerError,
            },
        };
        return Results.Json(new { code = error.Code, message = error.Message }, statusCode: status);
    }

    private static bool HasTokenInQuery(HttpRequest request) =>
        request.Query.ContainsKey("token") || request.Query.ContainsKey("t");

    private static string? ExtractTeamLinkToken(HttpRequest request)
    {
        if (request.Headers.TryGetValue("X-Team-Link-Token", out var headerVal) &&
            !string.IsNullOrWhiteSpace(headerVal.ToString()))
            return headerVal.ToString().Trim();

        if (request.Headers.TryGetValue("Authorization", out var authVal))
        {
            var raw = authVal.ToString();
            const string prefix = "TeamLink ";
            if (raw.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                return raw[prefix.Length..].Trim();
        }

        return null;
    }

    private static Guid? TryGetUserId(ClaimsPrincipal user)
    {
        var sub = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(sub, out var id) ? id : null;
    }

    private static string GetActorName(ClaimsPrincipal user) =>
        user.FindFirstValue("name")
        ?? user.FindFirstValue(ClaimTypes.Name)
        ?? user.FindFirstValue("preferred_username")
        ?? "Operador";

    private static StaffShiftTaskResponse MapTask(StaffShiftTask t) =>
        new(t.Id, t.EventId, t.ShiftId, t.Title, t.Details, t.SortOrder, t.IsCompleted, t.CompletedAt, t.CompletedByName, t.CreatedAt, t.UpdatedAt);

    private static StaffShiftResponse MapShift(StaffShift s) =>
        new(s.Id, s.EventId, s.DoorId, s.RoleTitle, s.LocationLabel, s.AssigneeUserId, s.AssigneeName, s.AssigneeContact,
            s.StartsAt, s.EndsAt, s.Status, s.Notes, s.CreatedById, s.CreatedAt, s.UpdatedAt,
            s.Tasks.Select(MapTask).ToList());

    private static async Task<IResult> ListShifts(
        Guid eventId,
        [FromQuery] Guid? doorId,
        [FromQuery] string? status,
        [FromQuery] DateTimeOffset? activeAt,
        [FromQuery] bool? mine,
        ClaimsPrincipal user,
        StaffShiftService service,
        CancellationToken cancellationToken)
    {
        var filter = new StaffShiftFilter(
            DoorId: doorId,
            Status: status,
            ActiveAt: activeAt,
            AssigneeUserId: mine == true ? TryGetUserId(user) : null);

        var result = await service.ListAsync(eventId, filter, cancellationToken);
        return result.IsFailure
            ? ToErrorResult(result.Error)
            : Results.Ok(result.Value.Select(MapShift).ToList());
    }

    private static async Task<IResult> CreateShift(
        Guid eventId,
        [FromBody] CreateStaffShiftRequest request,
        ClaimsPrincipal user,
        ICurrentAccount currentAccount,
        StaffShiftService service,
        CancellationToken cancellationToken)
    {
        var userId = TryGetUserId(user) ?? Guid.Empty;
        var input = new CreateStaffShiftInput(
            request.DoorId,
            request.RoleTitle,
            request.LocationLabel,
            request.AssigneeUserId,
            request.AssigneeName,
            request.AssigneeContact,
            request.StartsAt,
            request.EndsAt,
            request.Notes,
            request.Tasks?.Select(t => new CreateStaffShiftTaskInput(t.Title, t.Details, t.SortOrder)).ToList());

        var result = await service.CreateAsync(currentAccount.AccountId, eventId, userId, input, cancellationToken);
        if (result.IsFailure)
            return ToErrorResult(result.Error);

        var response = MapShift(result.Value);
        return Results.Created($"/v1/events/{eventId}/shifts/{response.Id}", response);
    }

    private static async Task<IResult> UpdateShift(
        Guid eventId,
        Guid shiftId,
        [FromBody] UpdateStaffShiftRequest request,
        StaffShiftService service,
        CancellationToken cancellationToken)
    {
        var input = new UpdateStaffShiftInput(
            UpdateDoorId: request.UpdateDoorId,
            DoorId: request.DoorId,
            RoleTitle: request.RoleTitle,
            LocationLabel: request.LocationLabel,
            UpdateAssigneeUserId: request.UpdateAssigneeUserId,
            AssigneeUserId: request.AssigneeUserId,
            AssigneeName: request.AssigneeName,
            UpdateAssigneeContact: request.UpdateAssigneeContact,
            AssigneeContact: request.AssigneeContact,
            StartsAt: request.StartsAt,
            EndsAt: request.EndsAt,
            Status: request.Status,
            UpdateNotes: request.UpdateNotes,
            Notes: request.Notes);

        var result = await service.UpdateAsync(eventId, shiftId, input, cancellationToken);
        return result.IsFailure ? ToErrorResult(result.Error) : Results.Ok(MapShift(result.Value));
    }

    private static async Task<IResult> DeleteShift(
        Guid eventId,
        Guid shiftId,
        StaffShiftService service,
        CancellationToken cancellationToken)
    {
        var result = await service.DeleteAsync(eventId, shiftId, cancellationToken);
        return result.IsFailure ? ToErrorResult(result.Error) : Results.NoContent();
    }

    private static async Task<IResult> AddTask(
        Guid eventId,
        Guid shiftId,
        [FromBody] CreateStaffShiftTaskRequest request,
        StaffShiftService service,
        CancellationToken cancellationToken)
    {
        var result = await service.AddTaskAsync(
            eventId,
            shiftId,
            new CreateStaffShiftTaskInput(request.Title, request.Details, request.SortOrder),
            cancellationToken);
        if (result.IsFailure)
            return ToErrorResult(result.Error);

        var response = MapTask(result.Value);
        return Results.Created($"/v1/events/{eventId}/shifts/{shiftId}/tasks/{response.Id}", response);
    }

    private static async Task<IResult> UpdateTask(
        Guid eventId,
        Guid shiftId,
        Guid taskId,
        [FromBody] UpdateStaffShiftTaskRequest request,
        HttpContext httpContext,
        ClaimsPrincipal user,
        StaffShiftService shiftService,
        TeamShareLinkService linkService,
        CancellationToken cancellationToken)
    {
        if (HasTokenInQuery(httpContext.Request))
            return ToErrorResult(TeamShareLinkErrors.TokenInQuery());

        var isAuthenticated = user.Identity?.IsAuthenticated == true;
        var isAdmin = isAuthenticated && (user.IsInRole(AuthorizationPolicies.EventsWrite) || user.IsInRole(AuthorizationPolicies.UsersManage));
        var canCheckInWrite = isAuthenticated && user.IsInRole(AuthorizationPolicies.CheckInWrite);
        string actorName;

        if (canCheckInWrite || isAdmin)
        {
            actorName = GetActorName(user);
        }
        else
        {
            var token = ExtractTeamLinkToken(httpContext.Request);
            if (token is null)
                return Results.Json(new { code = "UNAUTHORIZED", message = "Se requiere autorización o enlace de equipo válido." }, statusCode: StatusCodes.Status401Unauthorized);

            var resolved = await linkService.ResolveAsync(token, recordUse: true, cancellationToken);
            if (resolved.IsFailure)
                return ToErrorResult(resolved.Error);

            var link = resolved.Value;
            if (link.EventId != eventId || link.ShiftId != shiftId || link.Scope != TeamShareLinkScope.ShiftTasks)
                return ToErrorResult(TeamShareLinkErrors.ScopeDenied());

            actorName = link.Label;
        }

        var input = new UpdateStaffShiftTaskInput(
            IsCompleted: request.IsCompleted,
            Title: request.Title,
            UpdateDetails: request.UpdateDetails,
            Details: request.Details,
            SortOrder: request.SortOrder);

        var result = await shiftService.UpdateTaskAsync(eventId, shiftId, taskId, input, actorName, isAdmin, cancellationToken);
        return result.IsFailure ? ToErrorResult(result.Error) : Results.Ok(MapTask(result.Value));
    }

    private static async Task<IResult> DeleteTask(
        Guid eventId,
        Guid shiftId,
        Guid taskId,
        StaffShiftService service,
        CancellationToken cancellationToken)
    {
        var result = await service.DeleteTaskAsync(eventId, shiftId, taskId, cancellationToken);
        return result.IsFailure ? ToErrorResult(result.Error) : Results.NoContent();
    }
}

public sealed record StaffShiftTaskResponse(
    Guid Id,
    Guid EventId,
    Guid ShiftId,
    string Title,
    string? Details,
    int SortOrder,
    bool IsCompleted,
    DateTimeOffset? CompletedAt,
    string? CompletedByName,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record StaffShiftResponse(
    Guid Id,
    Guid EventId,
    Guid? DoorId,
    string RoleTitle,
    string LocationLabel,
    Guid? AssigneeUserId,
    string AssigneeName,
    string? AssigneeContact,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string Status,
    string? Notes,
    Guid CreatedById,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<StaffShiftTaskResponse> Tasks);

public sealed record CreateStaffShiftTaskRequest(string Title, string? Details = null, int? SortOrder = null);

public sealed record CreateStaffShiftRequest(
    Guid? DoorId,
    string RoleTitle,
    string LocationLabel,
    Guid? AssigneeUserId,
    string AssigneeName,
    string? AssigneeContact,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string? Notes,
    IReadOnlyList<CreateStaffShiftTaskRequest>? Tasks = null);

public sealed record UpdateStaffShiftRequest(
    bool UpdateDoorId = false,
    Guid? DoorId = null,
    string? RoleTitle = null,
    string? LocationLabel = null,
    bool UpdateAssigneeUserId = false,
    Guid? AssigneeUserId = null,
    string? AssigneeName = null,
    bool UpdateAssigneeContact = false,
    string? AssigneeContact = null,
    DateTimeOffset? StartsAt = null,
    DateTimeOffset? EndsAt = null,
    string? Status = null,
    bool UpdateNotes = false,
    string? Notes = null);

public sealed record UpdateStaffShiftTaskRequest(
    bool? IsCompleted = null,
    string? Title = null,
    bool UpdateDetails = false,
    string? Details = null,
    int? SortOrder = null);
