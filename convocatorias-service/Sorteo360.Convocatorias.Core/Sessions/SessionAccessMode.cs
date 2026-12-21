namespace Sorteo360.Convocatorias.Core.Sessions;

/// <summary>
/// Modo de acceso configurable para reservar una sesión de un evento (Fase 2).
/// </summary>
public static class SessionAccessMode
{
    public const string Public = "public";
    public const string RegisteredOnly = "registered_only";
    public const string CheckedInOnly = "checked_in_only";

    public static bool IsValid(string? mode) => mode switch
    {
        Public or RegisteredOnly or CheckedInOnly => true,
        _ => false,
    };

    public static string Normalize(string? mode) =>
        string.IsNullOrWhiteSpace(mode) ? Public : mode.Trim().ToLowerInvariant();
}
