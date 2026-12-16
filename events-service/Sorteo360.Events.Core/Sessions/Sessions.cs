using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Sessions;

/// <summary>
/// Una sesión del evento: una conferencia, una sala o una zona, con horario y cupo opcional. Quien
/// se inscribe en una no puede estar en otra que se solape (salvo que alguna lo permita).
/// </summary>
public sealed record EventSession(
    Guid Id,
    Guid EventId,
    string Name,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string? Location,
    int? Capacity,
    bool RequiresRegistration,
    bool AllowsOverlap,
    bool PublicRegistration,
    DateTimeOffset? CancelledAt)
{
    /// <summary>Se solapan si una empieza antes de que la otra termine (terminar a las 11 y empezar a las 11 no choca).</summary>
    public bool Overlaps(EventSession other) => StartsAt < other.EndsAt && other.StartsAt < EndsAt;
}

/// <summary>Una sesión con sus inscritos y sus entradas.</summary>
public sealed record EventSessionWithCounts(EventSession Session, int Registered, int CheckedIn);

public sealed record SessionInput(
    string? Name,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string? Location,
    int? Capacity,
    bool RequiresRegistration,
    bool AllowsOverlap,
    bool PublicRegistration);

public static class SessionErrors
{
    public static BaseError Invalid(string message) => new(message, "SESSION_INVALID", ErrorKind.Invalid);
    public static BaseError NotFound() => new("La sesión no existe.", "SESSION_NOT_FOUND", ErrorKind.NotFound);
    public static BaseError RegistrationClosed() => new("Este evento no tiene registro abierto.", "SESSION_REGISTRATION_CLOSED", ErrorKind.Invalid);
    public static BaseError PersonNotFound() => new("La persona no está en la lista del evento.", "SESSION_PERSON_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError Full(string session) => new(
        $"La sesión «{session}» no tiene cupo.", "SESSION_FULL", ErrorKind.Conflict);

    public static BaseError TimeConflict(string session, string other) => new(
        $"«{session}» es a la misma hora que «{other}», en la que ya está inscrita la persona.",
        "SESSION_TIME_CONFLICT",
        ErrorKind.Conflict);
}

public interface ISessionRepository
{
    /// <summary>
    /// El evento dueño del padrón y las sesiones. Con <paramref name="anonymous"/> no aplica el filtro
    /// de cuenta (el formulario público llega sin sesión y con el id del evento).
    /// </summary>
    Task<Result<Maybe<Guid>, BaseError>> RosterOfAsync(Guid eventId, bool anonymous, CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<EventSessionWithCounts>, BaseError>> ListAsync(Guid rosterId, CancellationToken cancellationToken);
    Task<UnitResult<BaseError>> AddAsync(EventSession session, CancellationToken cancellationToken);
    Task<Result<Maybe<EventSession>, BaseError>> UpdateAsync(EventSession session, CancellationToken cancellationToken);
    Task<Result<bool, BaseError>> CancelAsync(Guid rosterId, Guid sessionId, DateTimeOffset now, CancellationToken cancellationToken);

    /// <summary>La persona por correo o ID normalizado; nula si no está.</summary>
    Task<Result<Maybe<Guid>, BaseError>> FindPersonAsync(Guid rosterId, string idOrEmail, CancellationToken cancellationToken);

    /// <summary>Los módulos del evento dueño del padrón; nulo en un evento sin lista de módulos.</summary>
    Task<Result<IReadOnlyList<string>?, BaseError>> ModulesOfAsync(Guid rosterId, CancellationToken cancellationToken);

    Task<Result<Guid, BaseError>> AddPersonAsync(Guid rosterId, string fullName, string? email, string? employeeCode, DateTimeOffset now, CancellationToken cancellationToken);

    /// <summary>Las sesiones vivas en las que la persona está inscrita.</summary>
    Task<Result<IReadOnlyList<EventSession>, BaseError>> RegisteredSessionsAsync(Guid rosterId, Guid participantId, CancellationToken cancellationToken);

    /// <summary>
    /// Inscribe bajo bloqueo de la sesión: vuelve a contar el cupo antes de escribir, así dos
    /// inscripciones a la vez no pasan del cupo. Falso si no había lugar.
    /// </summary>
    Task<Result<bool, BaseError>> RegisterAsync(EventSession session, Guid participantId, string source, DateTimeOffset now, CancellationToken cancellationToken);

    Task<Result<bool, BaseError>> UnregisterAsync(Guid rosterId, Guid sessionId, Guid participantId, DateTimeOffset now, CancellationToken cancellationToken);
}

/// <summary>Las sesiones del evento y las inscripciones, con el cupo y el choque de horario.</summary>
public sealed class SessionService
{
    public const int MaxNameLength = 120;

    private readonly ISessionRepository _repository;
    private readonly TimeProvider _clock;

    public SessionService(ISessionRepository repository, TimeProvider clock)
    {
        _repository = repository;
        _clock = clock;
    }

    private async Task<Result<Guid, BaseError>> RosterAsync(Guid eventId, bool anonymous, CancellationToken cancellationToken)
    {
        var roster = await _repository.RosterOfAsync(eventId, anonymous, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<Guid, BaseError>(roster.Error);
        return roster.Value.HasValue
            ? Result.Success<Guid, BaseError>(roster.Value.Value)
            : Result.Failure<Guid, BaseError>(new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound));
    }

    private static UnitResult<BaseError> Validate(SessionInput input)
    {
        var name = input.Name?.Trim() ?? string.Empty;
        if (name.Length is 0 or > MaxNameLength)
            return UnitResult.Failure(SessionErrors.Invalid($"El nombre debe tener entre 1 y {MaxNameLength} caracteres."));
        if (input.EndsAt <= input.StartsAt)
            return UnitResult.Failure(SessionErrors.Invalid("La sesión debe terminar después de empezar."));
        if (input.Capacity is < 1)
            return UnitResult.Failure(SessionErrors.Invalid("El cupo, si lo hay, es de al menos 1."));
        return UnitResult.Success<BaseError>();
    }

    public async Task<Result<IReadOnlyList<EventSessionWithCounts>, BaseError>> ListAsync(
        Guid eventId, bool anonymous, CancellationToken cancellationToken)
    {
        var roster = await RosterAsync(eventId, anonymous, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<IReadOnlyList<EventSessionWithCounts>, BaseError>(roster.Error);
        var list = await _repository.ListAsync(roster.Value, cancellationToken);
        if (list.IsFailure || !anonymous)
            return list;
        // El formulario público ve solo las sesiones abiertas a inscripción.
        return Result.Success<IReadOnlyList<EventSessionWithCounts>, BaseError>(
            list.Value.Where(s => s.Session.PublicRegistration && s.Session.CancelledAt is null).ToList());
    }

    public async Task<Result<EventSession, BaseError>> CreateAsync(Guid eventId, SessionInput input, CancellationToken cancellationToken)
    {
        var valid = Validate(input);
        if (valid.IsFailure)
            return Result.Failure<EventSession, BaseError>(valid.Error);
        var roster = await RosterAsync(eventId, false, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<EventSession, BaseError>(roster.Error);
        var session = new EventSession(
            Guid.NewGuid(), roster.Value, input.Name!.Trim(), input.StartsAt, input.EndsAt,
            string.IsNullOrWhiteSpace(input.Location) ? null : input.Location.Trim(),
            input.Capacity, input.RequiresRegistration, input.AllowsOverlap, input.PublicRegistration, null);
        var added = await _repository.AddAsync(session, cancellationToken);
        return added.IsFailure ? Result.Failure<EventSession, BaseError>(added.Error) : session;
    }

    public async Task<Result<EventSession, BaseError>> UpdateAsync(
        Guid eventId, Guid sessionId, SessionInput input, CancellationToken cancellationToken)
    {
        var valid = Validate(input);
        if (valid.IsFailure)
            return Result.Failure<EventSession, BaseError>(valid.Error);
        var roster = await RosterAsync(eventId, false, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<EventSession, BaseError>(roster.Error);
        var updated = await _repository.UpdateAsync(
            new EventSession(sessionId, roster.Value, input.Name!.Trim(), input.StartsAt, input.EndsAt,
                string.IsNullOrWhiteSpace(input.Location) ? null : input.Location.Trim(),
                input.Capacity, input.RequiresRegistration, input.AllowsOverlap, input.PublicRegistration, null),
            cancellationToken);
        if (updated.IsFailure)
            return Result.Failure<EventSession, BaseError>(updated.Error);
        return updated.Value.HasValue
            ? Result.Success<EventSession, BaseError>(updated.Value.Value)
            : Result.Failure<EventSession, BaseError>(SessionErrors.NotFound());
    }

    public async Task<UnitResult<BaseError>> CancelAsync(Guid eventId, Guid sessionId, CancellationToken cancellationToken)
    {
        var roster = await RosterAsync(eventId, false, cancellationToken);
        if (roster.IsFailure)
            return UnitResult.Failure(roster.Error);
        var cancelled = await _repository.CancelAsync(roster.Value, sessionId, _clock.GetUtcNow(), cancellationToken);
        if (cancelled.IsFailure)
            return UnitResult.Failure(cancelled.Error);
        return cancelled.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(SessionErrors.NotFound());
    }

    /// <summary>
    /// Inscribe a una persona del padrón (por correo o ID) en una o varias sesiones. Cada una pasa
    /// por el cupo y el choque de horario con las que ya tiene y con las otras pedidas; la primera que
    /// no pasa corta todo y no se inscribe en ninguna. Con <paramref name="anonymous"/> (formulario
    /// público) solo valen sesiones abiertas a inscripción. La lista es cerrada, igual que en la
    /// puerta: quien no está solo se agrega si el evento tiene <c>walk_ins</c> y trae nombre.
    /// El formulario público admite además cero sesiones (registro por QR): solo con <c>walk_ins</c>.
    /// </summary>
    public async Task<Result<IReadOnlyList<EventSession>, BaseError>> RegisterAsync(
        Guid eventId,
        string? idOrEmail,
        string? fullName,
        IReadOnlyList<Guid> sessionIds,
        string source,
        bool anonymous,
        CancellationToken cancellationToken)
    {
        var onlyRoster = anonymous && sessionIds.Count == 0;
        // Sin sesiones el nombre es obligatorio para todos: la respuesta no revela quién está en la lista.
        if (string.IsNullOrWhiteSpace(idOrEmail) || sessionIds.Count > 20
            || (sessionIds.Count == 0 && (!onlyRoster || string.IsNullOrWhiteSpace(fullName))))
            return Result.Failure<IReadOnlyList<EventSession>, BaseError>(
                SessionErrors.Invalid(onlyRoster
                    ? "Indica tu nombre y tu correo o ID."
                    : "Indica tu correo o ID y entre 1 y 20 sesiones."));

        var roster = await RosterAsync(eventId, anonymous, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<IReadOnlyList<EventSession>, BaseError>(roster.Error);

        var all = await _repository.ListAsync(roster.Value, cancellationToken);
        if (all.IsFailure)
            return Result.Failure<IReadOnlyList<EventSession>, BaseError>(all.Error);
        var byId = all.Value.ToDictionary(s => s.Session.Id);
        var wanted = new List<EventSessionWithCounts>();
        foreach (var id in sessionIds.Distinct())
        {
            if (!byId.TryGetValue(id, out var s) || s.Session.CancelledAt is not null
                || (anonymous && !s.Session.PublicRegistration))
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(SessionErrors.NotFound());
            wanted.Add(s);
        }

        var now = _clock.GetUtcNow();
        var person = await _repository.FindPersonAsync(roster.Value, idOrEmail.Trim(), cancellationToken);
        if (person.IsFailure)
            return Result.Failure<IReadOnlyList<EventSession>, BaseError>(person.Error);
        var known = person.Value.HasValue;
        if (!known && (!anonymous || string.IsNullOrWhiteSpace(fullName)))
            return Result.Failure<IReadOnlyList<EventSession>, BaseError>(SessionErrors.PersonNotFound());
        if (!known || onlyRoster)
        {
            var modules = await _repository.ModulesOfAsync(roster.Value, cancellationToken);
            if (modules.IsFailure)
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(modules.Error);
            if (modules.Value?.Contains(Events.EventModule.WalkIns) != true)
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(onlyRoster
                    ? SessionErrors.RegistrationClosed()
                    : SessionErrors.PersonNotFound());
        }

        IReadOnlyList<EventSession> current = [];
        if (known)
        {
            var mine = await _repository.RegisteredSessionsAsync(roster.Value, person.Value.Value, cancellationToken);
            if (mine.IsFailure)
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(mine.Error);
            current = mine.Value;
        }

        var taken = current.ToList();
        foreach (var w in wanted)
        {
            if (taken.Any(t => t.Id == w.Session.Id))
                continue;
            var clash = taken.FirstOrDefault(t => !t.AllowsOverlap && !w.Session.AllowsOverlap && t.Overlaps(w.Session));
            if (clash is not null)
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(SessionErrors.TimeConflict(w.Session.Name, clash.Name));
            if (w.Session.Capacity is { } cap && w.Registered >= cap)
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(SessionErrors.Full(w.Session.Name));
            taken.Add(w.Session);
        }

        // Quien no estaba en la lista entra recién cuando todo pasó: un rechazo no puede dejarlo en el
        // padrón, que es la tómbola y la lista de la puerta.
        Guid participantId;
        if (known)
            participantId = person.Value.Value;
        else
        {
            var key = idOrEmail.Trim();
            var added = await _repository.AddPersonAsync(
                roster.Value, fullName!.Trim(), key.Contains('@') ? key : null, key.Contains('@') ? null : key, now, cancellationToken);
            if (added.IsFailure)
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(added.Error);
            participantId = added.Value;
        }

        var registered = new List<EventSession>();
        foreach (var w in wanted)
        {
            if (current.Any(t => t.Id == w.Session.Id))
            {
                registered.Add(w.Session);
                continue;
            }
            var ok = await _repository.RegisterAsync(w.Session, participantId, source, now, cancellationToken);
            if (ok.IsFailure)
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(ok.Error);
            if (!ok.Value)
                return Result.Failure<IReadOnlyList<EventSession>, BaseError>(SessionErrors.Full(w.Session.Name));
            registered.Add(w.Session);
        }
        return registered;
    }

    public async Task<UnitResult<BaseError>> UnregisterAsync(
        Guid eventId, Guid sessionId, Guid participantId, CancellationToken cancellationToken)
    {
        var roster = await RosterAsync(eventId, false, cancellationToken);
        if (roster.IsFailure)
            return UnitResult.Failure(roster.Error);
        var done = await _repository.UnregisterAsync(roster.Value, sessionId, participantId, _clock.GetUtcNow(), cancellationToken);
        if (done.IsFailure)
            return UnitResult.Failure(done.Error);
        return done.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(SessionErrors.NotFound());
    }
}
