using System.Security.Cryptography;
using System.Text;

namespace Sorteo360.Events.Tests.Integration.Infrastructure;

/// <summary>Firma de webhooks para pruebas. El servidor rechaza una firma repetida, así que cada llamada usa un instante distinto.</summary>
internal static class WebhookSigning
{
    private static long _last;

    // shortcut: el instante firmado avanza 1 s por llamada aunque el reloj no, así nunca se repite; vale mientras una corrida firme menos de ~300 veces más rápido que el reloj (tolerancia de 5 min).
    public static string Header(string signingSecret, string body)
    {
        long time, previous;
        do
        {
            previous = Interlocked.Read(ref _last);
            time = Math.Max(DateTimeOffset.UtcNow.ToUnixTimeSeconds(), previous + 1);
        }
        while (Interlocked.CompareExchange(ref _last, time, previous) != previous);

        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(signingSecret), Encoding.UTF8.GetBytes($"{time}.{body}"));
        return $"t={time},v1={Convert.ToHexStringLower(hash)}";
    }
}
