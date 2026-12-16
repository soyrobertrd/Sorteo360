using System.Globalization;
using System.Text;
using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Doors;

/// <summary>
/// Una puerta del evento: la entrada general (sin sesión) o la de una sesión. Varias puertas de la
/// entrada general funcionan a la vez; la primera entrada de cada persona es la que cuenta.
/// </summary>
public sealed record Door(
    Guid Id, Guid EventId, string Name, bool Active, Guid? SessionId, DateTimeOffset CreatedAt,
    string Audience = DoorAudience.All);

/// <summary>Quién entra por la puerta: todos, solo participantes o solo proveedores.</summary>
public static class DoorAudience
{
    public const string All = "all";
    public const string Participants = "participants";
    public const string Vendors = "vendors";

    public static bool IsValid(string? a) => a is All or Participants or Vendors;
}

/// <summary>Cómo se identificó a la persona en la puerta.</summary>
public static class CheckInMethod
{
    public const string Qr = "qr";
    public const string Barcode = "barcode";
    public const string TypedId = "typed_id";
    public const string Name = "name";
    public const string Manual = "manual";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
        { Qr, Barcode, TypedId, Name, Manual };
}

/// <summary>Una persona del padrón vista desde la puerta: sin correo, con su entrada si la tiene.</summary>
public sealed record DoorPerson(
    Guid Id,
    string Name,
    string? EmployeeCode,
    string? Detail,
    bool CheckedIn,
    DateTimeOffset? CheckedInAt,
    string? DoorName,
    string? CheckedInByName);

public static class DoorCheckInStatus
{
    public const string Entered = "entered";
    public const string Already = "already";
    public const string NotFound = "not_found";
    public const string Ambiguous = "ambiguous";

    /// <summary>La puerta es de una sesión que pide inscripción y la persona no está inscrita.</summary>
    public const string NotRegistered = "not_registered";
}

/// <summary>
/// Lo que la puerta muestra al leer un código: entró (verde), ya había entrado (ámbar, con puerta,
/// hora y quién), no está (rojo) o el código coincide con varias personas (elegir una).
/// </summary>
public sealed record DoorCheckInResult(
    string Status,
    DoorPerson? Person,
    Guid? CheckInId,
    IReadOnlyList<DoorPerson> Candidates,
    string? Detail = null);

public sealed record DoorSummaryRow(string Label, int Count);

public sealed record DoorSummary(
    int Registered,
    int CheckedIn,
    IReadOnlyList<DoorSummaryRow> ByDoor,
    IReadOnlyList<DoorSummaryRow> ByOperator);

/// <summary>Cómo se comparan los ID (cédula, carné, código) y los nombres en la puerta.</summary>
public static class PersonText
{
    /// <summary>
    /// "001-1234567-8", "00112345678" y " 1123 4567 8" son el mismo ID: solo letras y cifras, en
    /// mayúsculas y sin ceros de relleno a la izquierda. Nulo si no queda nada.
    /// </summary>
    public static string? NormalizeId(string? id)
    {
        if (string.IsNullOrWhiteSpace(id))
            return null;
        var sb = new StringBuilder(id.Length);
        foreach (var c in id)
        {
            if (char.IsLetterOrDigit(c))
                sb.Append(char.ToUpperInvariant(c));
        }
        var trimmed = sb.ToString().TrimStart('0');
        return trimmed.Length == 0 ? (sb.Length == 0 ? null : "0") : trimmed;
    }

    /// <summary>En minúsculas y sin tildes: "Núñez" se encuentra escribiendo "nunez".</summary>
    public static string Fold(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return string.Empty;
        var decomposed = text.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        foreach (var c in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    /// <summary>El texto en el que busca la lista de la puerta: nombre, ID y área.</summary>
    public static string SearchText(string fullName, string? employeeCode, string? department, string? location) =>
        string.Join(' ', new[] { Fold(fullName), NormalizeId(employeeCode)?.ToLowerInvariant(), Fold(department), Fold(location) }
            .Where(s => !string.IsNullOrEmpty(s)));
}

public static class DoorErrors
{
    public static BaseError Invalid(string message) => new(message, "DOOR_INVALID", ErrorKind.Invalid);
    public static BaseError NotFound() => new("La puerta no existe.", "DOOR_NOT_FOUND", ErrorKind.NotFound);
    public static BaseError NameTaken() => new("Ya hay una puerta con ese nombre.", "DOOR_NAME_TAKEN", ErrorKind.Conflict);
    public static BaseError Inactive() => new("La puerta está desactivada.", "DOOR_INACTIVE", ErrorKind.Conflict);
    public static BaseError WalkInsClosed() => new(
        "La lista de este evento es cerrada: en la puerta no se registra a quien no está en ella.",
        "DOOR_WALK_INS_CLOSED", ErrorKind.Conflict);
    public static BaseError CapacityReached(int limit) => new(
        $"Se alcanzó el tope de {limit} participantes. Quien administra el evento puede autorizar la entrada desde su cuenta.",
        "DOOR_CAPACITY_REACHED", ErrorKind.Conflict);
    public static BaseError VendorsOnly() => new(
        "Esta puerta es solo para proveedores: los participantes entran por otra.", "DOOR_VENDORS_ONLY", ErrorKind.Conflict);
    public static BaseError CheckInNotFound() => new("Esa entrada no existe o ya se deshizo.", "CHECK_IN_NOT_FOUND", ErrorKind.NotFound);
}

public interface IDoorRepository
{
    /// <summary>El evento dueño del padrón (el padre si es un sorteo de un evento); nulo si no existe.</summary>
    Task<Result<Maybe<Guid>, BaseError>> RosterOfAsync(Guid eventId, CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<Door>, BaseError>> ListAsync(Guid rosterId, CancellationToken cancellationToken);
    Task<Result<Door, BaseError>> AddAsync(Door door, CancellationToken cancellationToken);
    Task<Result<Maybe<Door>, BaseError>> UpdateAsync(
        Guid rosterId, Guid doorId, string name, bool active, CancellationToken cancellationToken, string? audience = null);

    /// <summary>Borra una puerta sin entradas; con entradas solo se desactiva. Devuelve si existía.</summary>
    Task<Result<bool, BaseError>> DeleteAsync(Guid rosterId, Guid doorId, CancellationToken cancellationToken);

    /// <summary>Quienes coinciden con el código: id, QR, boleto, correo o ID normalizado.</summary>
    Task<Result<IReadOnlyList<DoorPerson>, BaseError>> FindByCodeAsync(Guid rosterId, string code, CancellationToken cancellationToken);

    Task<Result<(IReadOnlyList<DoorPerson> Items, int Total), BaseError>> SearchAsync(
        Guid rosterId, string? query, bool? checkedIn, int page, int pageSize, CancellationToken cancellationToken);

    /// <summary>
    /// La entrada, atómica: la primera lectura gana aunque dos puertas lean a la misma persona en el
    /// mismo segundo. Devuelve el id de la entrada nueva, o nulo si ya había entrado.
    /// </summary>
    Task<Result<Guid?, BaseError>> CheckInAsync(
        Guid rosterId, Guid participantId, Door? door, string method, Guid byId, string? byName, DateTimeOffset now,
        CancellationToken cancellationToken);

    /// <summary>
    /// Si la persona puede entrar a la sesión de la puerta: nulo si sí; si no, por qué (no inscrita,
    /// con la sesión a la misma hora en la que sí lo está, si la hay).
    /// </summary>
    Task<Result<string?, BaseError>> SessionGateAsync(Guid rosterId, Guid sessionId, Guid participantId, CancellationToken cancellationToken);

    Task<Result<bool, BaseError>> UndoAsync(Guid rosterId, Guid checkInId, DateTimeOffset now, CancellationToken cancellationToken);

    Task<Result<DoorSummary, BaseError>> SummaryAsync(Guid rosterId, CancellationToken cancellationToken);

    /// <summary>Los módulos del evento dueño del padrón; nulo en los eventos de antes.</summary>
    Task<Result<IReadOnlyList<string>?, BaseError>> ModulesOfAsync(Guid rosterId, CancellationToken cancellationToken);
}

/// <summary>Las puertas del evento y la entrada de cada persona.</summary>
/// <summary>
/// Pregunta al sistema del cliente por un código que no está en la lista y, si lo conoce, lo agrega.
/// <c>true</c>: se agregó; <c>false</c>: no hay consulta o no lo conoce; error: no contestó.
/// </summary>
public interface IDoorLookup
{
    Task<Result<bool, BaseError>> ImportByCodeAsync(
        Guid rosterId, string code, CancellationToken cancellationToken, bool allowOverPlanLimit = false);
}

public sealed class DoorService
{
    public const int MaxNameLength = 60;

    private readonly IDoorRepository _repository;
    private readonly TimeProvider _clock;
    private readonly IDoorLookup? _lookup;
    private readonly IRaffleParticipantRepository? _participants;

    private readonly IPlanLimitGuard? _planLimits;

    public DoorService(
        IDoorRepository repository, TimeProvider clock, IDoorLookup? lookup = null,
        IRaffleParticipantRepository? participants = null, IPlanLimitGuard? planLimits = null)
    {
        _planLimits = planLimits;
        _repository = repository;
        _clock = clock;
        _lookup = lookup;
        _participants = participants;
    }

    /// <summary>
    /// Registra en la puerta a quien no está en la lista, si el evento lo permite (módulo
    /// <c>walk_ins</c>): lo agrega con su nombre y su ID (origen <c>door</c>) y registra su entrada.
    /// Si el ID ya está en la lista, solo registra la entrada.
    /// </summary>
    public async Task<Result<DoorCheckInResult, BaseError>> WalkInAsync(
        Guid eventId, string? fullName, string? idNumber, string? email, Guid? doorId,
        Guid byId, string? byName, CancellationToken cancellationToken, bool authorizeOverLimit = false)
    {
        var name = fullName?.Trim() ?? string.Empty;
        var id = idNumber?.Trim() ?? string.Empty;
        if (name.Length is 0 or > 120 || id.Length is 0 or > 30)
            return Result.Failure<DoorCheckInResult, BaseError>(DoorErrors.Invalid("Hacen falta el nombre y el ID (cédula o pasaporte)."));
        var roster = await RosterAsync(eventId, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<DoorCheckInResult, BaseError>(roster.Error);
        var modules = await _repository.ModulesOfAsync(roster.Value, cancellationToken);
        if (modules.IsFailure)
            return Result.Failure<DoorCheckInResult, BaseError>(modules.Error);
        if (modules.Value?.Contains(Events.EventModule.WalkIns) != true || _participants is null)
            return Result.Failure<DoorCheckInResult, BaseError>(DoorErrors.WalkInsClosed());

        var found = await _repository.FindByCodeAsync(roster.Value, id, cancellationToken);
        if (found.IsFailure)
            return Result.Failure<DoorCheckInResult, BaseError>(found.Error);
        if (found.Value.Count == 0)
        {
            if (!authorizeOverLimit)
            {
                var room = await RoomForOneMoreAsync(roster.Value, cancellationToken);
                if (room.IsFailure)
                    return Result.Failure<DoorCheckInResult, BaseError>(room.Error);
            }
            var mail = string.IsNullOrWhiteSpace(email) ? null : email.Trim();
            var added = await _participants.ImportAsync(
                roster.Value, [new RaffleParticipantInput(name, Email: mail, EmployeeCode: id)],
                replaceExisting: false, markCheckedIn: false, source: "door", now: _clock.GetUtcNow(),
                cancellationToken: cancellationToken, allowOverPlanLimit: authorizeOverLimit);
            if (added.IsFailure)
                return Result.Failure<DoorCheckInResult, BaseError>(added.Error);
            found = await _repository.FindByCodeAsync(roster.Value, id, cancellationToken);
            if (found.IsFailure)
                return Result.Failure<DoorCheckInResult, BaseError>(found.Error);
        }
        if (found.Value.Count != 1)
            return new DoorCheckInResult(DoorCheckInStatus.Ambiguous, null, null, found.Value);
        return await CheckInAsync(
            eventId, null, found.Value[0].Id, doorId, CheckInMethod.Manual, byId, byName, cancellationToken);
    }

    // Aviso temprano con el código de la puerta; el tope firme lo cuida ImportAsync bajo candado.
    private async Task<UnitResult<BaseError>> RoomForOneMoreAsync(Guid rosterId, CancellationToken cancellationToken)
    {
        if (_planLimits is null)
            return UnitResult.Success<BaseError>();
        var summary = await _repository.SummaryAsync(rosterId, cancellationToken);
        if (summary.IsFailure)
            return UnitResult.Failure(summary.Error);
        var registered = summary.Value.Registered;
        var check = await _planLimits.CheckParticipantLimitAsync(rosterId, registered + 1, registered, cancellationToken);
        if (check.IsFailure)
            return UnitResult.Failure(check.Error);
        return !check.Value.Allowed && check.Value.Limit is { } limit
            ? UnitResult.Failure(DoorErrors.CapacityReached(limit))
            : UnitResult.Success<BaseError>();
    }

    private async Task<Result<Guid, BaseError>> RosterAsync(Guid eventId, CancellationToken cancellationToken)
    {
        var roster = await _repository.RosterOfAsync(eventId, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<Guid, BaseError>(roster.Error);
        return roster.Value.HasValue
            ? Result.Success<Guid, BaseError>(roster.Value.Value)
            : Result.Failure<Guid, BaseError>(new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound));
    }

    public async Task<Result<IReadOnlyList<Door>, BaseError>> ListAsync(Guid eventId, CancellationToken cancellationToken)
    {
        var roster = await RosterAsync(eventId, cancellationToken);
        return roster.IsFailure
            ? Result.Failure<IReadOnlyList<Door>, BaseError>(roster.Error)
            : await _repository.ListAsync(roster.Value, cancellationToken);
    }

    public async Task<Result<Door, BaseError>> CreateAsync(
        Guid eventId, string? name, Guid? sessionId, CancellationToken cancellationToken, string? audience = null)
    {
        if (audience is not null && !DoorAudience.IsValid(audience))
            return Result.Failure<Door, BaseError>(DoorErrors.Invalid("La puerta es para todos, solo participantes o solo proveedores."));
        var trimmed = name?.Trim() ?? string.Empty;
        if (trimmed.Length is 0 or > MaxNameLength)
            return Result.Failure<Door, BaseError>(DoorErrors.Invalid($"El nombre de la puerta debe tener entre 1 y {MaxNameLength} caracteres."));
        var roster = await RosterAsync(eventId, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<Door, BaseError>(roster.Error);
        return await _repository.AddAsync(
            new Door(Guid.NewGuid(), roster.Value, trimmed, true, sessionId, _clock.GetUtcNow(), audience ?? DoorAudience.All),
            cancellationToken);
    }

    public async Task<Result<Door, BaseError>> UpdateAsync(
        Guid eventId, Guid doorId, string? name, bool active, CancellationToken cancellationToken, string? audience = null)
    {
        if (audience is not null && !DoorAudience.IsValid(audience))
            return Result.Failure<Door, BaseError>(DoorErrors.Invalid("La puerta es para todos, solo participantes o solo proveedores."));
        var trimmed = name?.Trim() ?? string.Empty;
        if (trimmed.Length is 0 or > MaxNameLength)
            return Result.Failure<Door, BaseError>(DoorErrors.Invalid($"El nombre de la puerta debe tener entre 1 y {MaxNameLength} caracteres."));
        var roster = await RosterAsync(eventId, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<Door, BaseError>(roster.Error);
        var updated = await _repository.UpdateAsync(roster.Value, doorId, trimmed, active, cancellationToken, audience);
        if (updated.IsFailure)
            return Result.Failure<Door, BaseError>(updated.Error);
        return updated.Value.HasValue
            ? Result.Success<Door, BaseError>(updated.Value.Value)
            : Result.Failure<Door, BaseError>(DoorErrors.NotFound());
    }

    public async Task<UnitResult<BaseError>> DeleteAsync(Guid eventId, Guid doorId, CancellationToken cancellationToken)
    {
        var roster = await RosterAsync(eventId, cancellationToken);
        if (roster.IsFailure)
            return UnitResult.Failure(roster.Error);
        var deleted = await _repository.DeleteAsync(roster.Value, doorId, cancellationToken);
        if (deleted.IsFailure)
            return UnitResult.Failure(deleted.Error);
        return deleted.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(DoorErrors.NotFound());
    }

    /// <summary>
    /// Lee un código (QR, código de barras, ID tecleado) o una persona elegida de la lista y registra
    /// su entrada. Un código que coincide con varias personas no registra a ninguna: devuelve la lista.
    /// </summary>
    public async Task<Result<DoorCheckInResult, BaseError>> CheckInAsync(
        Guid eventId,
        string? code,
        Guid? participantId,
        Guid? doorId,
        string? method,
        Guid byId,
        string? byName,
        CancellationToken cancellationToken,
        bool authorizeOverLimit = false)
    {
        var how = method is not null && CheckInMethod.All.Contains(method) ? method : CheckInMethod.Manual;
        if (participantId is null && string.IsNullOrWhiteSpace(code))
            return Result.Failure<DoorCheckInResult, BaseError>(DoorErrors.Invalid("Falta el código o la persona."));

        var roster = await RosterAsync(eventId, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<DoorCheckInResult, BaseError>(roster.Error);

        Door? door = null;
        if (doorId is { } id)
        {
            var doors = await _repository.ListAsync(roster.Value, cancellationToken);
            if (doors.IsFailure)
                return Result.Failure<DoorCheckInResult, BaseError>(doors.Error);
            door = doors.Value.FirstOrDefault(d => d.Id == id);
            if (door is null)
                return Result.Failure<DoorCheckInResult, BaseError>(DoorErrors.NotFound());
            if (!door.Active)
                return Result.Failure<DoorCheckInResult, BaseError>(DoorErrors.Inactive());
            if (door.Audience == DoorAudience.Vendors)
                return Result.Failure<DoorCheckInResult, BaseError>(DoorErrors.VendorsOnly());
        }

        var found = await _repository.FindByCodeAsync(roster.Value, participantId?.ToString() ?? code!.Trim(), cancellationToken);
        if (found.IsFailure)
            return Result.Failure<DoorCheckInResult, BaseError>(found.Error);
        var people = found.Value;
        if (people.Count == 0 && participantId is null && _lookup is not null)
        {
            // El sistema del cliente también agrega personas: respeta el mismo tope.
            if (!authorizeOverLimit)
            {
                var room = await RoomForOneMoreAsync(roster.Value, cancellationToken);
                if (room.IsFailure)
                    return Result.Failure<DoorCheckInResult, BaseError>(room.Error);
            }
            var imported = await _lookup.ImportByCodeAsync(
                roster.Value, code!.Trim(), cancellationToken, allowOverPlanLimit: authorizeOverLimit);
            if (imported.IsFailure)
                return new DoorCheckInResult(DoorCheckInStatus.NotFound, null, null, [], "No se pudo verificar en el sistema del cliente.");
            if (imported.Value)
            {
                var again = await _repository.FindByCodeAsync(roster.Value, code!.Trim(), cancellationToken);
                if (again.IsFailure)
                    return Result.Failure<DoorCheckInResult, BaseError>(again.Error);
                people = again.Value;
            }
        }
        if (people.Count == 0)
            return new DoorCheckInResult(DoorCheckInStatus.NotFound, null, null, []);
        if (people.Count > 1)
            return new DoorCheckInResult(DoorCheckInStatus.Ambiguous, null, null, people);

        var person = people[0];
        if (door?.SessionId is { } sessionId)
        {
            var gate = await _repository.SessionGateAsync(roster.Value, sessionId, person.Id, cancellationToken);
            if (gate.IsFailure)
                return Result.Failure<DoorCheckInResult, BaseError>(gate.Error);
            if (gate.Value is { } reason)
                return new DoorCheckInResult(DoorCheckInStatus.NotRegistered, person, null, [], reason);
        }

        var checkedIn = await _repository.CheckInAsync(
            roster.Value, person.Id, door, how, byId, byName, _clock.GetUtcNow(), cancellationToken);
        if (checkedIn.IsFailure)
            return Result.Failure<DoorCheckInResult, BaseError>(checkedIn.Error);

        // Releída: con la hora, la puerta y quién de la primera entrada.
        var after = await _repository.FindByCodeAsync(roster.Value, person.Id.ToString(), cancellationToken);
        var current = after.IsSuccess && after.Value.Count == 1 ? after.Value[0] : person;
        return checkedIn.Value is { } newId
            ? new DoorCheckInResult(DoorCheckInStatus.Entered, current, newId, [])
            : new DoorCheckInResult(DoorCheckInStatus.Already, current, null, []);
    }

    public async Task<UnitResult<BaseError>> UndoAsync(Guid eventId, Guid checkInId, CancellationToken cancellationToken)
    {
        var roster = await RosterAsync(eventId, cancellationToken);
        if (roster.IsFailure)
            return UnitResult.Failure(roster.Error);
        var undone = await _repository.UndoAsync(roster.Value, checkInId, _clock.GetUtcNow(), cancellationToken);
        if (undone.IsFailure)
            return UnitResult.Failure(undone.Error);
        return undone.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(DoorErrors.CheckInNotFound());
    }

    public async Task<Result<(IReadOnlyList<DoorPerson> Items, int Total), BaseError>> SearchAsync(
        Guid eventId, string? query, bool? checkedIn, int page, int pageSize, CancellationToken cancellationToken)
    {
        var roster = await RosterAsync(eventId, cancellationToken);
        if (roster.IsFailure)
            return Result.Failure<(IReadOnlyList<DoorPerson>, int), BaseError>(roster.Error);
        return await _repository.SearchAsync(
            roster.Value, query, checkedIn, Math.Max(1, page), Math.Clamp(pageSize, 1, 100), cancellationToken);
    }

    public async Task<Result<DoorSummary, BaseError>> SummaryAsync(Guid eventId, CancellationToken cancellationToken)
    {
        var roster = await RosterAsync(eventId, cancellationToken);
        return roster.IsFailure
            ? Result.Failure<DoorSummary, BaseError>(roster.Error)
            : await _repository.SummaryAsync(roster.Value, cancellationToken);
    }
}
