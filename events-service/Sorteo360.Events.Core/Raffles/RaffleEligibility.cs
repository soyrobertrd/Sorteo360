namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// Quiénes participan en un sorteo de un evento con sesiones o puertas. Sin modo rige
/// <c>RequiresCheckIn</c>: todo el padrón, o solo quien entró al evento.
/// </summary>
public static class RaffleEligibility
{
    /// <summary>Volver a la regla del evento (borra el modo guardado).</summary>
    public const string Event = "event";

    /// <summary>Inscritos en alguna de las sesiones elegidas, hayan llegado o no.</summary>
    public const string SessionsRegistered = "sessions_registered";

    /// <summary>Quien entró por la puerta de alguna de las sesiones elegidas.</summary>
    public const string SessionsCheckedIn = "sessions_checked_in";

    /// <summary>Quien entró por alguna de las puertas elegidas.</summary>
    public const string Doors = "doors";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
        { Event, SessionsRegistered, SessionsCheckedIn, Doors };
}
