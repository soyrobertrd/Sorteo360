namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// El pipeline que convierte la lista de la puerta en el bombo (spec 01 §2, §6). Es puro: no lee
/// nada ni mira la hora, así que da lo mismo en la lectura del borrador que al arrancar.
/// </summary>
public static class Qualification
{
    /// <summary>Clasifica a cada asistente, en el mismo orden en que llegaron.</summary>
    /// <param name="attendees">La lista de la puerta.</param>
    /// <param name="overrides">Las decisiones manuales del sorteo, por clave de persona.</param>
    public static QualificationResult Classify(
        IReadOnlyList<Attendee> attendees,
        IReadOnlyCollection<AttendeeOverride> overrides)
    {
        ArgumentNullException.ThrowIfNull(attendees);
        ArgumentNullException.ThrowIfNull(overrides);

        var byKey = overrides.ToDictionary(o => o.IdentityKey, StringComparer.Ordinal);

        return new QualificationResult(attendees
            .Select(a =>
            {
                var manual = byKey.GetValueOrDefault(a.IdentityKey);
                var reason = manual?.Decision == AttendeeOverrideDecision.Excluded
                    ? ExclusionReason.ManuallyExcluded
                    : null;
                return new QualifiedAttendee(a, reason, manual, OverruledReason: null);
            })
            .ToList());
    }
}

/// <summary>
/// Un asistente con su clasificación: calificado, o el único motivo por el que no.
/// <para>
/// <paramref name="Override"/> es la decisión manual que lo nombra, haya ganado o no.
/// <paramref name="OverruledReason"/> es lo que esa decisión venció —o lo que la venció a ella—, y
/// es nulo sin decisión, en una exclusión, y en una inclusión sobre alguien que calificaba igual.
/// </para>
/// </summary>
public sealed record QualifiedAttendee(
    Attendee Attendee,
    string? ExclusionReason,
    AttendeeOverride? Override,
    string? OverruledReason)
{
    public bool Qualified => ExclusionReason is null;
}

/// <summary>
/// La lista de la puerta clasificada. Las cuentas salen de la misma lista, así que
/// <see cref="CheckedIn"/> siempre es <see cref="Qualified"/> más <see cref="NotQualified"/>.
/// </summary>
public sealed record QualificationResult(IReadOnlyList<QualifiedAttendee> Attendees)
{
    public int CheckedIn => Attendees.Count;
    public int Qualified => Attendees.Count(a => a.Qualified);
    public int NotQualified => CheckedIn - Qualified;
}
