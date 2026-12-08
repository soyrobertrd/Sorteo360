using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;

namespace Sorteo360.Events.Infrastructure.Connectors;

/// <summary>
/// Cifra los secretos de las conexiones con AES-GCM y la clave de <c>Connectors:SecretKey</c>
/// (32 bytes en base64, del entorno). Sin clave no se guarda ningún secreto.
/// </summary>
public sealed class SecretBox
{
    private readonly byte[]? _key;

    public SecretBox(IConfiguration configuration)
    {
        var raw = configuration["Connectors:SecretKey"];
        if (string.IsNullOrWhiteSpace(raw))
            return;
        var key = Convert.FromBase64String(raw);
        if (key.Length != 32)
            throw new InvalidOperationException("Connectors:SecretKey debe ser de 32 bytes en base64.");
        _key = key;
    }

    public bool Available => _key is not null;

    public string Encrypt(string plain)
    {
        var key = _key ?? throw new InvalidOperationException("Sin Connectors:SecretKey.");
        var nonce = RandomNumberGenerator.GetBytes(12);
        var data = Encoding.UTF8.GetBytes(plain);
        var cipher = new byte[data.Length];
        var tag = new byte[16];
        using var aes = new AesGcm(key, 16);
        aes.Encrypt(nonce, data, cipher, tag);
        return Convert.ToBase64String([.. nonce, .. tag, .. cipher]);
    }

    public string Decrypt(string encrypted)
    {
        var key = _key ?? throw new InvalidOperationException("Sin Connectors:SecretKey.");
        var all = Convert.FromBase64String(encrypted);
        var plain = new byte[all.Length - 28];
        using var aes = new AesGcm(key, 16);
        aes.Decrypt(all.AsSpan(0, 12), all.AsSpan(28), all.AsSpan(12, 16), plain);
        return Encoding.UTF8.GetString(plain);
    }
}
