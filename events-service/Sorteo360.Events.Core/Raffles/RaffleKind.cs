namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// Los tipos de sorteo. Cada uno trae su configuración por omisión y su forma en la pantalla de
/// configuración; las reglas de fondo (quién entra al bombo, un premio por persona) son las mismas.
/// </summary>
public static class RaffleKind
{
    /// <summary>Entre quienes registraron su entrada en la puerta.</summary>
    public const string Attendees = "attendees";

    /// <summary>Entre toda la lista, haya venido o no (inscritos, empleados, clientes).</summary>
    public const string Registered = "registered";

    /// <summary>Un solo premio grande al final, con suspenso y confirmación de presencia.</summary>
    public const string GrandPrize = "grand_prize";

    /// <summary>Muchos premios en rondas a lo largo del evento.</summary>
    public const string Rounds = "rounds";

    /// <summary>Entre los inscritos a una o varias sesiones.</summary>
    public const string Session = "session";

    /// <summary>Premios rápidos durante el evento (redes, trivia, dinámica).</summary>
    public const string Quick = "quick";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
        { Attendees, Registered, GrandPrize, Rounds, Session, Quick };
}
