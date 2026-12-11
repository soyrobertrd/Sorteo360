using System.Security.Cryptography;
using System.Text;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Accounts;

/// <summary>Clave de API de una cuenta, para que su sistema (POS, ERP) llame sin iniciar sesión.</summary>
public sealed record ApiKey(
    Guid Id,
    Guid AccountId,
    string Name,
    string Prefix,
    string KeyHash,
    string EncryptedSigningSecret,
    DateTimeOffset CreatedAt,
    Guid? CreatedById,
    DateTimeOffset? LastUsedAt = null,
    DateTimeOffset? RevokedAt = null)
{
    public const int MaxNameLength = 100;
    private const string Marker = "s360_";
    private const int PrefixLength = 16;

    /// <summary>Genera la clave completa y su prefijo visible. La clave solo existe aquí: se guarda su hash.</summary>
    public static (string Key, string Prefix) Generate()
    {
        var prefix = RandomHex(PrefixLength / 2);
        return ($"{Marker}{prefix}_{RandomHex(32)}", prefix);
    }

    public static string GenerateSigningSecret() => $"s360sig_{RandomHex(32)}";

    /// <summary>El prefijo de una clave presentada, o nulo si no tiene la forma de una clave de cuenta.</summary>
    public static string? PrefixOf(string? presented) =>
        presented is not null
        && presented.StartsWith(Marker, StringComparison.Ordinal)
        && presented.Length > Marker.Length + PrefixLength
        && presented[Marker.Length + PrefixLength] == '_'
            ? presented.Substring(Marker.Length, PrefixLength)
            : null;

    public static string Hash(string key) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(key)));

    public bool Matches(string presented) =>
        RevokedAt is null
        && CryptographicOperations.FixedTimeEquals(
            Encoding.ASCII.GetBytes(KeyHash), Encoding.ASCII.GetBytes(Hash(presented)));

    private static string RandomHex(int bytes) => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(bytes));
}

public interface IApiKeyRepository
{
    /// <summary>Las claves de la cuenta actual, las revocadas incluidas.</summary>
    Task<Result<IReadOnlyList<ApiKey>, BaseError>> ListAsync(CancellationToken cancellationToken);

    Task<Result<ApiKey, BaseError>> AddAsync(ApiKey key, CancellationToken cancellationToken);

    /// <summary>Falso si la clave no existe en la cuenta actual. Revocar dos veces no cambia la fecha.</summary>
    Task<Result<bool, BaseError>> RevokeAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken);

    /// <summary>Sin filtro de cuenta: quien llama con una clave todavía no tiene cuenta.</summary>
    Task<Result<Maybe<ApiKey>, BaseError>> FindByPrefixAsync(string prefix, CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> TouchAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken);
}
