namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// El código del pase es la credencial de la puerta y de los mensajes. Los que genera el servidor son
/// aleatorios; uno que trae el cliente puede ser corto o correlativo y por eso adivinable.
/// </summary>
public static class QrCodeStrength
{
    public const int MinLength = 8;

    public static bool IsWeak(string code)
    {
        ArgumentNullException.ThrowIfNull(code);

        if (code.Length < MinLength)
            return true;
        if (code.Distinct().Count() <= 2)
            return true;

        // Solo dígitos y de 12 o menos (un correlativo, un teléfono, una cédula): poco espacio que barrer.
        return code.All(char.IsAsciiDigit) && code.Length <= 12;
    }
}
