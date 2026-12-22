using System.Security.Cryptography;
using System.Text;

namespace Sorteo360.Events.Tests.Integration.Infrastructure;

/// <summary>Firma de webhooks para pruebas. El servidor rechaza una firma repetida, así que cada llamada usa un instante distinto.</summary>
internal static class WebhookSigning
{
    private static long _calls;

    // shortcut: retrocede 1 s por llamada y da la vuelta a los 200, dentro de la tolerancia de 5 min; si una prueba firma más de 200 veces seguidas, usar un contador de milisegundos.
    public static string Header(string signingSecret, string body)
    {
        var time = DateTimeOffset.UtcNow.ToUnixTimeSeconds() - Interlocked.Increment(ref _calls) % 200;
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(signingSecret), Encoding.UTF8.GetBytes($"{time}.{body}"));
        return $"t={time},v1={Convert.ToHexStringLower(hash)}";
    }
}
