using CSharpFunctionalExtensions;

namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// El dato del padrón por el que se agrupa a los participantes: para limitar el bombo de una ronda a
/// un segmento (<see cref="RaffleRound.SegmentField"/>) o para sortear un premio entre grupos
/// (<see cref="Prize.GroupField"/>). Dos valores son el mismo grupo con las reglas de
/// <see cref="CompanyKey"/>: sin espacios de más, sin tildes y sin distinguir mayúsculas.
/// </summary>
public static class RaffleGroupField
{
    public const string Department = "department";
    public const string Location = "location";
    public const string Company = "company";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        Department, Location, Company,
    };

    /// <summary>El valor del campo en el asistente, tal como vino del padrón.</summary>
    public static string? ValueOf(RaffleAttendee attendee, string field) => field switch
    {
        Department => attendee.Department,
        Location => attendee.Location,
        Company => attendee.Company,
        _ => null,
    };

    /// <summary>La clave del grupo del asistente, o ninguna si el campo viene vacío.</summary>
    public static Maybe<string> KeyOf(RaffleAttendee attendee, string field) =>
        CompanyKey.Normalize(ValueOf(attendee, field));
}

/// <summary>El segmento al que una ronda limita su bombo: solo quienes tienen ese valor en ese campo.</summary>
public sealed record PoolSegment(string Field, string Value)
{
    /// <summary>El segmento de la ronda, o ninguno si no tiene uno completo.</summary>
    public static PoolSegment? Of(RaffleRound? round) =>
        round?.SegmentField is { } field && !string.IsNullOrWhiteSpace(round.SegmentValue)
            ? new PoolSegment(field, round.SegmentValue)
            : null;

    public bool Includes(RaffleAttendee attendee)
    {
        var key = RaffleGroupField.KeyOf(attendee, Field);
        return key.HasValue && key.Value == CompanyKey.Normalize(Value).GetValueOrDefault();
    }
}
