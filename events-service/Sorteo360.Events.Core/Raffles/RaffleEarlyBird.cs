namespace Sorteo360.Events.Core.Raffles;

/// <summary>Puntualidad: qué le pasa a quien hizo check-in hasta la hora de corte.</summary>
public static class RaffleEarlyBird
{
    /// <summary>Quitar la regla (borra la hora guardada).</summary>
    public const string Off = "off";

    /// <summary>Al bombo entran solo los puntuales.</summary>
    public const string Only = "only";

    /// <summary>Entran todos los que entraban, y los puntuales con el doble de boletos.</summary>
    public const string Double = "double";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
        { Off, Only, Double };
}
