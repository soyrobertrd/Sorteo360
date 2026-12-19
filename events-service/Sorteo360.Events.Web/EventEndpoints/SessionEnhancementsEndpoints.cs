using System.Text;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Core.Sessions;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Events.Web.RaffleEndpoints;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.EventEndpoints;

public sealed class SessionEnhancementsEndpoints : IEndpoint
{
    public sealed record JoinWaitlistRequest(string FullName, string Email, bool AcceptedTerms);
    public sealed record CancelWithReasonRequest(string IdOrEmail, string Reason);

    private static readonly PersistentModality<SessionWaitlistQueue, List<WaitlistEntry>> Waitlists =
        new("session_waitlist", q => q.Snapshot(), SessionWaitlistQueue.Restore);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/sessions/room-overlaps", HandleRoomOverlapsAsync)
            .WithSummary("Sesiones que chocan en el mismo salón.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.EventsWrite)
            .WithTags("Sessions");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/sessions/{sessionId:guid}/waitlist", HandleJoinWaitlist)
            .WithSummary("Anota a una persona en la lista de espera de una sesión llena.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Sessions");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/sessions/{sessionId:guid}/cancel-registration", HandleCancelWithReasonAsync)
            .WithSummary("Cancela la inscripción a una sesión con su motivo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Sessions");

        app.MapGet("v{version:apiVersion}/public/events/{eventId:guid}/calendar.ics", HandleCalendarIcsAsync)
            .WithSummary("Descarga el evento público como archivo de calendario (.ics).")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Events");
    }

    private static async Task<IResult> HandleRoomOverlapsAsync(
        Guid eventId,
        SessionService sessionService,
        CancellationToken cancellationToken)
    {
        var list = await sessionService.ListAsync(eventId, anonymous: false, cancellationToken);
        if (list.IsFailure)
            return list.Error.ToProblem();

        var overlaps = SessionRoomOverlapDetector.Detect(list.Value.Select(x => x.Session).ToList());
        return Results.Ok(overlaps);
    }

    private static async Task<IResult> HandleJoinWaitlist(
        Guid eventId,
        Guid sessionId,
        [FromBody] JoinWaitlistRequest request,
        SessionService sessionService,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        // Solo una sesión abierta al público de ese evento y que de verdad esté llena: si no, la
        // lista crecería con ids inventados y quien pueda inscribirse debe hacerlo directo.
        var list = await sessionService.ListAsync(eventId, anonymous: true, cancellationToken);
        if (list.IsFailure)
            return list.Error.ToProblem();
        var session = list.Value.FirstOrDefault(x => x.Session.Id == sessionId);
        if (session is null)
            return new BaseError("La sesión no existe.", "SESSION_NOT_FOUND", ErrorKind.NotFound).ToProblem();
        if (session.Session.Capacity is not { } cap || session.Registered < cap)
        {
            return new BaseError(
                "La sesión todavía tiene lugares: inscríbete directamente.",
                "WAITLIST_SESSION_NOT_FULL",
                ErrorKind.Conflict).ToProblem();
        }

        var now = clock.GetUtcNow();
        var waitlist = await Waitlists.GetOrCreateAsync(store, eventId.ToString(), () => new SessionWaitlistQueue(), now, cancellationToken);
        WaitlistEntry entry;
        int position;
        lock (waitlist)
        {
            var res = waitlist.Enqueue(sessionId, request.FullName, request.Email, request.AcceptedTerms, now);
            if (res.IsFailure)
                return res.Error.ToProblem();
            entry = res.Value;
            position = waitlist.ListForSession(sessionId).ToList().FindIndex(e => e.Id == entry.Id) + 1;
        }

        await Waitlists.SaveAsync(store, eventId.ToString(), waitlist, now, cancellationToken);
        return Results.Ok(new
        {
            EventId = eventId,
            entry.SessionId,
            WaitlistEntryId = entry.Id,
            Position = position,
        });
    }

    private static async Task<IResult> HandleCancelWithReasonAsync(
        Guid eventId,
        Guid sessionId,
        [FromBody] CancelWithReasonRequest request,
        ISessionRepository sessions,
        IRaffleParticipantRepository participants,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var reason = SessionWaitlistQueue.ValidateReason(request.Reason);
        if (reason.IsFailure)
            return reason.Error.ToProblem();

        var notFound = new BaseError(
            "No hay una inscripción con ese código QR en la sesión.", "REGISTRATION_NOT_FOUND", ErrorKind.NotFound);
        if (string.IsNullOrWhiteSpace(request.IdOrEmail))
            return notFound.ToProblem();

        var roster = await sessions.RosterOfAsync(eventId, anonymous: true, cancellationToken);
        if (roster.IsFailure || !roster.Value.HasValue)
            return notFound.ToProblem();
        // Ruta anónima: solo el código QR de la persona la identifica, y solo en sesiones de inscripción pública.
        var code = request.IdOrEmail.Trim();
        var person = await participants.FindByLookupAsync(roster.Value.Value, code, cancellationToken, bypassAccountFilter: true);
        if (person.IsFailure || !person.Value.HasValue
            || !string.Equals(person.Value.Value.QrCode, code, StringComparison.OrdinalIgnoreCase))
            return notFound.ToProblem();
        var all = await sessions.ListAsync(roster.Value.Value, cancellationToken);
        if (all.IsFailure || !all.Value.Any(s => s.Session.Id == sessionId && s.Session.PublicRegistration))
            return notFound.ToProblem();

        var now = clock.GetUtcNow();
        // Se saca primero a la persona; la lista de espera solo avanza si de verdad se liberó un lugar.
        var removed = await sessions.UnregisterAsync(
            roster.Value.Value, sessionId, person.Value.Value.Id, now, cancellationToken);
        if (removed.IsFailure)
            return removed.Error.ToProblem();
        if (!removed.Value)
            return notFound.ToProblem();

        WaitlistEntry? promoted = null;
        var waitlist = await Waitlists.GetAsync(store, eventId.ToString(), cancellationToken);
        if (waitlist is not null)
        {
            lock (waitlist)
            {
                var promResult = waitlist.CancelAndPromoteNext(sessionId, reason.Value, now);
                promoted = promResult.IsSuccess ? promResult.Value : null;
            }
            if (promoted is not null)
                await Waitlists.SaveAsync(store, eventId.ToString(), waitlist, now, cancellationToken);
        }

        // No se devuelve el correo de quien sube: la ruta es anónima y sería una fuga de datos personales.
        return Results.Ok(new { Cancelled = true, Reason = reason.Value, PromotedFromWaitlist = promoted is not null });
    }

    private static async Task<IResult> HandleCalendarIcsAsync(
        Guid eventId,
        IEventRepository events,
        EventReadScope readScope,
        CancellationToken cancellationToken)
    {
        // Sin sesión el filtro de cuenta cae en la cuenta por omisión y el evento de cualquier otra
        // cuenta saldría como inexistente. Se abre la lectura a todas las cuentas solo para esta
        // consulta, y abajo se responde únicamente por un evento público y vigente.
        readScope.AllAccounts = true;
        var ev = await events.GetByIdAsync(eventId, cancellationToken);
        if (ev.IsFailure || ev.Value.HasNoValue)
        {
            return new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem();
        }

        var item = ev.Value.Value.Event;
        // Ruta anónima: solo eventos públicos y vigentes; un privado responde igual que uno que no existe.
        if (!string.Equals(item.Visibility, EventVisibility.Public, StringComparison.OrdinalIgnoreCase)
            || string.Equals(item.Status, EventStatus.Cancelled, StringComparison.OrdinalIgnoreCase))
        {
            return new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem();
        }

        var start = new DateTimeOffset(item.StartDate.ToDateTime(item.StartTime ?? new TimeOnly(9, 0)), TimeSpan.FromHours(-4));
        var end = new DateTimeOffset(item.EndDate.ToDateTime(item.EndTime ?? new TimeOnly(18, 0)), TimeSpan.FromHours(-4));
        if (end <= start)
            end = start.AddHours(2);

        var ics = CalendarIcsGenerator.Build(
            uid: item.Id.ToString("N"),
            title: item.Name,
            description: item.Description,
            location: null,
            startsAt: start,
            endsAt: end);

        return Results.File(Encoding.UTF8.GetBytes(ics), "text/calendar; charset=utf-8", $"evento-{item.Id:N}.ics");
    }
}
