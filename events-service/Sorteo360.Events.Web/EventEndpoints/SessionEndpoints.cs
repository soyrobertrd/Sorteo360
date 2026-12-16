using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Sessions;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.EventEndpoints;

/// <summary>
/// Las sesiones del evento (conferencias, salas, zonas) y las inscripciones, más el formulario
/// público de inscripción. El formulario va por <c>/v1/event-registration</c>, anónimo y con límite
/// de peticiones por IP; solo ve las sesiones abiertas a inscripción.
/// </summary>
public sealed class SessionEndpoints : IEndpoint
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

        var sessions = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/sessions")
            .WithApiVersionSet(versionSet)
            .WithTags("Sessions")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        sessions.MapGet("", List)
            .MapToApiVersion(1)
            .WithName("ListEventSessions")
            .WithSummary("Lista las sesiones del evento con sus inscritos y entradas.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.CheckInRead, AuthorizationPolicies.PlatformStaff))
            .Produces<IReadOnlyList<SessionResponse>>();

        sessions.MapPost("", Create)
            .MapToApiVersion(1)
            .WithName("CreateEventSession")
            .WithSummary("Crea una sesión con horario, cupo opcional y si pide inscripción.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<SessionResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        sessions.MapPut("{sessionId:guid}", Update)
            .MapToApiVersion(1)
            .WithName("UpdateEventSession")
            .WithSummary("Edita una sesión.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<SessionResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest);

        sessions.MapDelete("{sessionId:guid}", Cancel)
            .MapToApiVersion(1)
            .WithName("CancelEventSession")
            .WithSummary("Cancela una sesión; sus inscritos quedan en el historial.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status204NoContent);

        sessions.MapPost("registrations", Register)
            .MapToApiVersion(1)
            .WithName("RegisterInEventSessions")
            .WithSummary("Inscribe a una persona del padrón (por correo o ID) en una o varias sesiones.")
            .WithDescription("Respeta el cupo (SESSION_FULL) y no admite sesiones a la misma hora (SESSION_TIME_CONFLICT). La puerta también inscribe («Inscribir aquí»).")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.CheckInWrite, AuthorizationPolicies.RafflesWrite))
            .Produces<IReadOnlyList<SessionResponse>>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        sessions.MapDelete("{sessionId:guid}/registrations/{participantId:guid}", Unregister)
            .MapToApiVersion(1)
            .WithName("UnregisterFromEventSession")
            .WithSummary("Cancela la inscripción de una persona en una sesión.")
            .RequireAuthorization(p => p.RequireRole(AuthorizationPolicies.CheckInWrite, AuthorizationPolicies.RafflesWrite))
            .Produces(StatusCodes.Status204NoContent);

        var publicGroup = app.MapGroup("v{version:apiVersion}/event-registration/{eventId:guid}")
            .WithApiVersionSet(versionSet)
            .WithTags("Sessions")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        publicGroup.MapGet("sessions", PublicList)
            .MapToApiVersion(1)
            .WithName("ListPublicEventSessions")
            .WithSummary("Las sesiones abiertas a inscripción del evento, con el cupo que queda.")
            .Produces<IReadOnlyList<SessionResponse>>();

        publicGroup.MapPost("", PublicRegister)
            .MapToApiVersion(1)
            .WithName("PublicRegisterInEventSessions")
            .WithSummary("El formulario público: la persona se identifica con su correo o ID y elige sesiones.")
            .WithDescription("Sin sesiones (registro por QR) pide nombre y solo funciona con walk_ins; si no, SESSION_REGISTRATION_CLOSED.")
            .Produces<IReadOnlyList<SessionResponse>>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> List([FromRoute] Guid eventId, [FromServices] SessionService service, CancellationToken ct)
    {
        var result = await service.ListAsync(eventId, anonymous: false, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value.Select(SessionResponse.From).ToList());
    }

    private static async Task<IResult> PublicList([FromRoute] Guid eventId, [FromServices] SessionService service, CancellationToken ct)
    {
        var result = await service.ListAsync(eventId, anonymous: true, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value.Select(SessionResponse.From).ToList());
    }

    private static SessionInput ToInput(SessionRequest r) => new(
        r.Name, r.StartsAt, r.EndsAt, r.Location, r.Capacity,
        r.RequiresRegistration ?? true, r.AllowsOverlap ?? false, r.PublicRegistration ?? false);

    private static async Task<IResult> Create(
        [FromRoute] Guid eventId, [FromBody] SessionRequest request, [FromServices] SessionService service, CancellationToken ct)
    {
        var result = await service.CreateAsync(eventId, ToInput(request), ct);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Created($"/v1/events/{eventId}/sessions/{result.Value.Id}", SessionResponse.From(new EventSessionWithCounts(result.Value, 0, 0)));
    }

    private static async Task<IResult> Update(
        [FromRoute] Guid eventId, [FromRoute] Guid sessionId, [FromBody] SessionRequest request,
        [FromServices] SessionService service, CancellationToken ct)
    {
        var result = await service.UpdateAsync(eventId, sessionId, ToInput(request), ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(SessionResponse.From(new EventSessionWithCounts(result.Value, 0, 0)));
    }

    private static async Task<IResult> Cancel(
        [FromRoute] Guid eventId, [FromRoute] Guid sessionId, [FromServices] SessionService service, CancellationToken ct)
    {
        var result = await service.CancelAsync(eventId, sessionId, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> Register(
        [FromRoute] Guid eventId, [FromBody] SessionRegistrationRequest request,
        [FromServices] SessionService service, CancellationToken ct)
    {
        var result = await service.RegisterAsync(
            eventId, request.IdOrEmail, null, request.SessionIds ?? [], "manual", anonymous: false, ct);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(result.Value.Select(s => SessionResponse.From(new EventSessionWithCounts(s, 0, 0))).ToList());
    }

    private static async Task<IResult> PublicRegister(
        [FromRoute] Guid eventId, [FromBody] SessionRegistrationRequest request,
        [FromServices] SessionService service, CancellationToken ct)
    {
        var result = await service.RegisterAsync(
            eventId, request.IdOrEmail, request.FullName, request.SessionIds ?? [], "public_form", anonymous: true, ct);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(result.Value.Select(s => SessionResponse.From(new EventSessionWithCounts(s, 0, 0))).ToList());
    }

    private static async Task<IResult> Unregister(
        [FromRoute] Guid eventId, [FromRoute] Guid sessionId, [FromRoute] Guid participantId,
        [FromServices] SessionService service, CancellationToken ct)
    {
        var result = await service.UnregisterAsync(eventId, sessionId, participantId, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }
}

public sealed record SessionRequest(
    string? Name,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string? Location,
    int? Capacity,
    bool? RequiresRegistration,
    bool? AllowsOverlap,
    bool? PublicRegistration);

public sealed record SessionRegistrationRequest(string? IdOrEmail, string? FullName, IReadOnlyList<Guid>? SessionIds);

public sealed record SessionResponse(
    Guid Id,
    string Name,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string? Location,
    int? Capacity,
    bool RequiresRegistration,
    bool AllowsOverlap,
    bool PublicRegistration,
    bool Cancelled,
    int Registered,
    int CheckedIn,
    int? SeatsLeft)
{
    public static SessionResponse From(EventSessionWithCounts c) => new(
        c.Session.Id, c.Session.Name, c.Session.StartsAt, c.Session.EndsAt, c.Session.Location,
        c.Session.Capacity, c.Session.RequiresRegistration, c.Session.AllowsOverlap,
        c.Session.PublicRegistration, c.Session.CancelledAt is not null, c.Registered, c.CheckedIn,
        c.Session.Capacity is { } cap ? Math.Max(0, cap - c.Registered) : null);
}
