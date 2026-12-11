using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Raffles;

/// <summary>Cuánto vale un boleto en un evento y cuántos se pueden dar.</summary>
public sealed record EntryRule(
    decimal? AmountPerTicket,
    int? PointsPerTicket,
    int? MaxTicketsPerEntry,
    int? MaxTicketsPerPerson);

public sealed record EntryPerson(string? FullName, string? Email = null, string? EmployeeCode = null, string? Phone = null);

/// <summary>Una factura o transacción del sistema del cliente. <c>Reference</c> la identifica en el evento.</summary>
public sealed record EntryInput(string? Reference, decimal? Amount = null, int? Points = null, EntryPerson? Participant = null);

/// <summary>Lo que pasó con una fila. <c>Code</c> solo viene en las rechazadas.</summary>
public sealed record EntryOutcome(
    int Index,
    string? Reference,
    string Status,
    int Tickets = 0,
    bool Capped = false,
    string? Code = null,
    IReadOnlyDictionary<string, string[]>? Errors = null)
{
    public const string Accepted = "accepted";
    public const string Duplicate = "duplicate";
    public const string Rejected = "rejected";
}

public sealed record EntryHistoryItem(
    string Reference,
    decimal? Amount,
    int? Points,
    int Tickets,
    bool Capped,
    string? FullName,
    DateTimeOffset CreatedAt,
    DateTimeOffset? VoidedAt,
    string? VoidReason);

public static class EntryErrors
{
    public const string Invalid = "ENTRY_INVALID";
    public const string ReferenceConflict = "ENTRY_REFERENCE_CONFLICT";
    public const string Voided = "ENTRY_VOIDED";
    public const string RuleMissing = "ENTRY_RULE_MISSING";
    public const string RaffleStarted = "ENTRY_RAFFLE_STARTED";
    public const string ParticipantLimit = "PLAN_PARTICIPANT_LIMIT";

    public static BaseError NotFound() => new("No hay una entrada con esa referencia.", "ENTRY_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError Started() => new("Todos los sorteos del evento ya iniciaron.", RaffleStarted, ErrorKind.Conflict);

    public static BaseError RosterHasEntries() => new(
        "El padrón tiene facturas registradas: no se puede reemplazar ni cambiar a mano los boletos de quien las tiene.",
        "ROSTER_HAS_ENTRIES",
        ErrorKind.Conflict);
}

/// <summary>Las cuentas de las entradas, sin base de datos.</summary>
public static class EntryMath
{
    public const int MaxReferenceLength = 100;
    public const int MaxBatch = 1_000;
    private const decimal MaxValue = 1_000_000_000m;

    public static Dictionary<string, string[]> Validate(EntryInput input)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        if (input.Reference?.Trim() is not { Length: > 0 and <= MaxReferenceLength })
            errors["reference"] = ["La referencia es obligatoria (hasta 100 caracteres)."];

        if (input.Amount is null == input.Points is null)
            errors["amount"] = ["Mande amount o points, uno de los dos."];
        else if (input.Amount is { } amount && (amount <= 0 || amount > MaxValue || decimal.Round(amount, 2) != amount))
            errors["amount"] = ["El monto debe ser mayor que cero, con dos decimales como máximo."];
        else if (input.Points is { } points && (points <= 0 || points > MaxValue))
            errors["points"] = ["Los puntos deben ser un entero mayor que cero."];

        var person = input.Participant;
        if (person?.FullName?.Trim() is not { Length: > 0 and <= 200 })
            errors["participant.fullName"] = ["El nombre es obligatorio (hasta 200 caracteres)."];
        var email = person?.Email?.Trim();
        if (!string.IsNullOrEmpty(email) && (email.Length > 320 || !email.Contains('@', StringComparison.Ordinal)))
            errors["participant.email"] = ["El correo no es válido."];
        if (person?.EmployeeCode?.Trim().Length > 100)
            errors["participant.employeeCode"] = ["El ID admite hasta 100 caracteres."];
        if (person?.Phone?.Trim().Length > 50)
            errors["participant.phone"] = ["El teléfono admite hasta 50 caracteres."];
        if (string.IsNullOrEmpty(email) && string.IsNullOrWhiteSpace(person?.EmployeeCode))
            errors["participant"] = ["Falta el correo o el ID de la persona."];

        return errors;
    }

    public static Dictionary<string, string[]> Validate(EntryRule rule)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        if (rule.AmountPerTicket is null && rule.PointsPerTicket is null)
            errors["amountPerTicket"] = ["Indique el monto o los puntos que valen un boleto."];
        else if (rule.AmountPerTicket is { } unit && (unit <= 0 || unit > MaxValue || decimal.Round(unit, 2) != unit))
            errors["amountPerTicket"] = ["El monto por boleto debe ser mayor que cero, con dos decimales como máximo."];
        if (rule.PointsPerTicket is <= 0)
            errors["pointsPerTicket"] = ["Los puntos por boleto deben ser al menos 1."];
        if (rule.MaxTicketsPerEntry is < 1 or > RaffleParticipant.MaxTickets)
            errors["maxTicketsPerEntry"] = ["El tope va de 1 a 10,000."];
        if (rule.MaxTicketsPerPerson is < 1 or > RaffleParticipant.MaxTickets)
            errors["maxTicketsPerPerson"] = ["El tope va de 1 a 10,000."];
        return errors;
    }

    /// <summary>Boletos que valen, redondeando hacia abajo por factura. Nulo si la regla no cubre ese dato.</summary>
    public static long? Requested(EntryRule rule, decimal? amount, int? points)
    {
        if (amount is { } money)
            return rule.AmountPerTicket is { } unit ? (long)Math.Floor(money / unit) : null;
        return rule.PointsPerTicket is { } perTicket && points is { } value ? value / perTicket : null;
    }

    /// <summary>Aplica los topes por factura y por persona (este, sobre el total que ya tiene).</summary>
    public static (int Tickets, bool Capped) Grant(EntryRule rule, long requested, int currentTickets)
    {
        var personCap = rule.MaxTicketsPerPerson ?? RaffleParticipant.MaxTickets;
        var room = Math.Max(0, personCap - currentTickets);
        var granted = (int)Math.Min(Math.Min(requested, rule.MaxTicketsPerEntry ?? RaffleParticipant.MaxTickets), room);
        return (granted, granted < requested);
    }
}

public interface IRaffleEntryRepository
{
    /// <summary>
    /// El evento dueño del padrón. Con <paramref name="apiAccountId"/> (llamada con clave) exige que
    /// el evento sea de esa cuenta; sin él, filtra por la cuenta de la sesión.
    /// </summary>
    Task<Result<Maybe<Guid>, BaseError>> ResolveRosterAsync(Guid eventId, Guid? apiAccountId, CancellationToken cancellationToken);

    Task<Result<Maybe<EntryRule>, BaseError>> GetRuleAsync(Guid rosterId, CancellationToken cancellationToken);

    Task<Result<EntryRule, BaseError>> SaveRuleAsync(
        Guid rosterId, EntryRule rule, Guid userId, DateTimeOffset now, CancellationToken cancellationToken);

    /// <summary>Todo el lote en una transacción; una fila rechazada no escribe nada.</summary>
    Task<Result<IReadOnlyList<EntryOutcome>, BaseError>> ApplyAsync(
        Guid rosterId,
        Guid apiKeyId,
        string apiKeyName,
        IReadOnlyList<EntryInput> entries,
        int? maxParticipants,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    /// <summary>Anula una factura y resta sus boletos. Devuelve cuántos restó; repetirlo no resta más.</summary>
    Task<Result<int, BaseError>> VoidAsync(
        Guid rosterId, string apiKeyName, string reference, string? reason, DateTimeOffset now, CancellationToken cancellationToken);

    /// <summary>Las últimas 200, la más nueva primero.</summary>
    Task<Result<IReadOnlyList<EntryHistoryItem>, BaseError>> ListEntriesAsync(Guid rosterId, CancellationToken cancellationToken);
}
