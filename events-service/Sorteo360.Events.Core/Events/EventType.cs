namespace Sorteo360.Events.Core.Events;

public static class EventType
{
    public const string Corporate  = "Corporate";
    public const string Christmas  = "Christmas";
    public const string Wedding    = "Wedding";
    public const string Birthday   = "Birthday";
    public const string Concert    = "Concert";
    public const string Graduation = "Graduation";
    public const string Conference = "Conference";
    public const string Other      = "Other";

    // Los tipos de la plataforma para cualquier evento; la pantalla decide qué trae cada uno.
    public const string Webinar     = "Webinar";
    public const string Seminar     = "Seminar";
    public const string Workshop    = "Workshop";
    public const string Anniversary = "Anniversary";
    public const string Expo        = "Expo";
    public const string Launch      = "Launch";
    public const string Gala        = "Gala";
    public const string Sports      = "Sports";

    // Alias legados conservados para compatibilidad binaria/fuente con pruebas existentes;
    // todos mapean a los nuevos tipos genéricos de Sorteo360.
    public const string Roadshow  = Corporate;
    public const string Feria     = Corporate;
    public const string Tradeshow = Corporate;

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        Corporate, Christmas, Wedding, Birthday, Concert, Graduation, Conference, Other,
        Webinar, Seminar, Workshop, Anniversary, Expo, Launch, Gala, Sports
    };
}

/// <summary>
/// Lo que el evento usa, además de su lista de participantes. Sin lista (eventos de antes) se
/// entiende que usa todo.
/// </summary>
public static class EventModule
{
    public const string Raffles = "raffles";
    public const string Sessions = "sessions";
    public const string Access = "access";
    public const string Vendors = "vendors";
    public const string Connectors = "connectors";

    /// <summary>
    /// La puerta puede registrar a quien no está en la lista (nombre e ID). Sin él, la lista es
    /// cerrada. A diferencia del resto, un evento sin lista de módulos NO lo tiene.
    /// </summary>
    public const string WalkIns = "walk_ins";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
        { Raffles, Sessions, Access, Vendors, Connectors, WalkIns };
}
