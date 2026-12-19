using System.Text.RegularExpressions;

namespace Sorteo360.Events.Core.FeatureSwitches;

/// <summary>
/// Estado persistido de un interruptor de módulo o función (<c>events.feature_switch</c>).
/// Las claves ausentes en la tabla se interpretan como habilitadas por omisión.
/// </summary>
public sealed record FeatureSwitchSetting(
    string Key,
    bool Enabled,
    Guid? ChangedById,
    string? ChangedByName,
    DateTimeOffset? ChangedAt)
{
    public const int KeyMaxLength = 120;

    /// <summary>El sorteo ponderado por boletos nace apagado: solo una fila en <c>true</c> lo enciende.</summary>
    public const string WeightedTicketsKey = "sorteo.weighted-tickets";

    /// <summary>La API de facturas y puntos nace apagada, igual que el ponderado.</summary>
    public const string ApiEntriesKey = "api.entries";

    /// <summary>La ruleta de premios en stand nace apagada: solo una fila en <c>true</c> la enciende.</summary>
    public const string PrizeWheelKey = "sorteo.prize-wheel";

    /// <summary>El portal público de facturas (S4) nace apagado.</summary>
    public const string InvoicePortalKey = "sorteo.invoices";

    /// <summary>La regla de puntualidad (S6) nace apagada.</summary>
    public const string EarlyBirdKey = "sorteo.early-bird";

    /// <summary>Las dinámicas (bingo, jackpot, talonario…) nacen encendidas: solo una fila en <c>false</c> (global o de la cuenta) las apaga.</summary>
    public const string DinamicasKey = "sorteo.dinamicas";

    /// <summary>Los mensajes entre compañeros nacen apagados.</summary>
    public const string PeerMessagesKey = "evento.peer-messages";

    private static readonly Regex ValidKeyPattern = new(
        @"^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)?$",
        RegexOptions.CultureInvariant | RegexOptions.Compiled);

    /// <summary>Comprueba que la clave siga la forma <c>modulo</c> o <c>modulo.funcion</c>.</summary>
    public static bool IsValidKey(string? key) =>
        !string.IsNullOrWhiteSpace(key)
        && key.Length <= KeyMaxLength
        && ValidKeyPattern.IsMatch(key);
}

