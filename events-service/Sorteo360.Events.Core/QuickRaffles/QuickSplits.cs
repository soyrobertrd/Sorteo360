using System.Security.Cryptography;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.QuickRaffles;

/// <summary>
/// Los repartos de la web pública (amigo secreto, equipos, turnos y temas): sin cuenta, uno de cada
/// tipo cada 24 horas por IP, y el resultado se guarda esas mismas 24 horas.
/// </summary>
public static class QuickSplitModes
{
    public const string SecretFriend = "secret_friend";
    public const string Teams = "teams";
    public const string Turns = "turns";
    public const string Topics = "topics";
    public const int MaxLines = 200;

    public static bool IsKnown(string? mode) => mode is SecretFriend or Teams or Turns or Topics;
}

public sealed record QuickSplitInput(
    string? Mode, IReadOnlyList<string>? Participants, IReadOnlyList<string>? Topics, int? Teams, string? Website);

/// <summary><c>Name</c> es la persona del grupo; en equipos y turnos va nulo y la pantalla numera.</summary>
public sealed record QuickSplitGroup(string? Name, IReadOnlyList<string> Items);

/// <summary>
/// En amigo secreto, quien organiza no recibe las parejas: cada grupo trae el nombre de quien regala
/// y, en <c>Items</c>, el identificador de su enlace; no hay <c>ShareId</c> del conjunto.
/// </summary>
public sealed record QuickSplitView(string Mode, string? ShareId, IReadOnlyList<QuickSplitGroup> Groups, DateTimeOffset ExpiresAt);

/// <summary>Lo que se guarda tras un enlace.</summary>
public sealed record QuickSplitRecord(string Id, string Mode, IReadOnlyList<QuickSplitGroup> Groups, DateTimeOffset ExpiresAt);

public static class QuickSplitErrors
{
    public static BaseError Invalid(string message) => new(message, "QUICK_SPLIT_INVALID", ErrorKind.Invalid);

    public static BaseError NotFound() => new(
        "Este sorteo ya no existe: los resultados se borran a las 24 horas.",
        "QUICK_SPLIT_NOT_FOUND",
        ErrorKind.NotFound);
}

public interface IQuickSplitRepository
{
    /// <summary>
    /// Reserva el cupo y guarda los resultados en una sola transacción. <c>false</c> si el cupo ya
    /// estaba usado dentro de la ventana: no se guarda nada.
    /// </summary>
    Task<Result<bool, BaseError>> TrySaveAsync(
        string usageHash, DateTimeOffset now, TimeSpan window, IReadOnlyList<QuickSplitRecord> records, CancellationToken ct);

    /// <summary><c>null</c> si no existe o ya venció.</summary>
    Task<Result<QuickSplitRecord?, BaseError>> FindAsync(string id, DateTimeOffset now, CancellationToken ct);
}

public sealed class QuickSplitService
{
    private readonly IQuickSplitRepository _splits;
    private readonly TimeProvider _clock;

    public QuickSplitService(IQuickSplitRepository splits, TimeProvider clock)
    {
        _splits = splits;
        _clock = clock;
    }

    public async Task<Result<QuickSplitView, BaseError>> DrawAsync(QuickSplitInput input, string usageHash, CancellationToken ct)
    {
        var mode = input.Mode;
        var people = Clean(input.Participants);
        var topics = mode == QuickSplitModes.Topics ? Clean(input.Topics) : [];
        if (!QuickSplitModes.IsKnown(mode))
            return Fail("Tipo de sorteo desconocido.");
        var min = mode == QuickSplitModes.SecretFriend ? 3 : mode == QuickSplitModes.Topics ? 1 : 2;
        if (people.Count < min || people.Count > QuickSplitModes.MaxLines)
            return Fail($"Escribe entre {min} y {QuickSplitModes.MaxLines} participantes.");
        if (mode == QuickSplitModes.Topics && topics.Count is < 1 or > QuickSplitModes.MaxLines)
            return Fail($"Escribe entre 1 y {QuickSplitModes.MaxLines} temas.");
        if (people.Concat(topics).Any(t => t.Length > QuickRaffleLimits.MaxTextLength))
            return Fail($"Cada línea admite hasta {QuickRaffleLimits.MaxTextLength} caracteres.");
        if (people.Distinct(StringComparer.OrdinalIgnoreCase).Count() != people.Count)
            return Fail("Hay nombres repetidos: agrega un apellido o una inicial para distinguirlos.");
        var teams = input.Teams ?? 0;
        if (mode == QuickSplitModes.Teams && (teams < 2 || teams > people.Count))
            return Fail("La cantidad de equipos va de 2 a la cantidad de participantes.");

        var groups = mode switch
        {
            QuickSplitModes.SecretFriend => SecretFriend(people),
            QuickSplitModes.Teams => Teams(people, teams),
            QuickSplitModes.Turns => Shuffled(people).Select(p => new QuickSplitGroup(null, [p])).ToList(),
            _ => Topics(people, topics),
        };

        var now = _clock.GetUtcNow();
        var expires = now + QuickRaffleLimits.Window;
        List<QuickSplitRecord> records;
        QuickSplitView view;
        if (mode == QuickSplitModes.SecretFriend)
        {
            records = groups.Select(g => new QuickSplitRecord(NewId(), mode, [g], expires)).ToList();
            view = new(mode, null, records.Select(r => new QuickSplitGroup(r.Groups[0].Name, [r.Id])).ToList(), expires);
        }
        else
        {
            var id = NewId();
            records = [new(id, mode!, groups, expires)];
            view = new(mode!, id, groups, expires);
        }

        // Un bot que llena la trampa recibe un sorteo creíble que no gasta cupo ni se guarda.
        if (!string.IsNullOrWhiteSpace(input.Website))
            return view;

        var saved = await _splits.TrySaveAsync(usageHash, now, QuickRaffleLimits.Window, records, ct);
        if (saved.IsFailure)
            return Result.Failure<QuickSplitView, BaseError>(saved.Error);
        return saved.Value ? view : Result.Failure<QuickSplitView, BaseError>(QuickRaffleErrors.Locked());
    }

    public async Task<Result<QuickSplitView, BaseError>> GetAsync(string id, CancellationToken ct)
    {
        var found = await _splits.FindAsync(id, _clock.GetUtcNow(), ct);
        if (found.IsFailure)
            return Result.Failure<QuickSplitView, BaseError>(found.Error);
        return found.Value is { } r
            ? new QuickSplitView(r.Mode, r.Id, r.Groups, r.ExpiresAt)
            : Result.Failure<QuickSplitView, BaseError>(QuickSplitErrors.NotFound());
    }

    /// <summary>Cada quien regala a otra persona y recibe de una sola.</summary>
    private static List<QuickSplitGroup> SecretFriend(List<string> people)
    {
        List<string> to;
        do to = Shuffled(people);
        while (to.Where((t, i) => t == people[i]).Any());
        return people.Select((p, i) => new QuickSplitGroup(p, [to[i]])).ToList();
    }

    private static List<QuickSplitGroup> Teams(List<string> people, int teams)
    {
        var mixed = Shuffled(people);
        return Enumerable.Range(0, teams)
            .Select(t => new QuickSplitGroup(null, mixed.Where((_, i) => i % teams == t).ToList()))
            .ToList();
    }

    /// <summary>Todos reciben tema y todos los temas se asignan: se reparten varios o se comparten.</summary>
    private static List<QuickSplitGroup> Topics(List<string> people, List<string> topics)
    {
        var who = Shuffled(people);
        var what = Shuffled(topics);
        var got = people.ToDictionary(p => p, _ => new List<string>());
        for (var i = 0; i < Math.Max(who.Count, what.Count); i++)
            got[who[i % who.Count]].Add(what[i % what.Count]);
        return people.Select(p => new QuickSplitGroup(p, got[p])).ToList();
    }

    private static List<string> Shuffled(List<string> items)
    {
        var copy = items.ToArray();
        RandomNumberGenerator.Shuffle(copy.AsSpan());
        return [.. copy];
    }

    /// <summary>128 bits al azar: el enlace es la única credencial.</summary>
    private static string NewId() => Convert.ToHexString(RandomNumberGenerator.GetBytes(16));

    private static Result<QuickSplitView, BaseError> Fail(string message) =>
        Result.Failure<QuickSplitView, BaseError>(QuickSplitErrors.Invalid(message));

    private static List<string> Clean(IReadOnlyList<string>? items) =>
        (items ?? []).Select(s => s?.Trim() ?? string.Empty).Where(s => s.Length > 0).ToList();
}
