using System.Security.Cryptography;
using System.Text;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Accounts;

/// <summary>Alcances soportados en las llaves de API de cuenta (ADR-0038).</summary>
public static class ApiKeyScopes
{
    public const string AttendeesAll = "attendees:*";
    public const string CheckpointsAll = "checkpoints:*";
    public const string WebhooksAll = "webhooks:*";

    public static readonly IReadOnlyList<string> All = [AttendeesAll, CheckpointsAll, WebhooksAll];

    private static readonly HashSet<string> Allowed = new(All, StringComparer.OrdinalIgnoreCase);

    public static bool IsValid(string? scope) =>
        !string.IsNullOrWhiteSpace(scope) && Allowed.Contains(scope.Trim());

    /// <summary>
    /// Normaliza una lista de alcances (trim, minúsculas, sin duplicados).
    /// Devuelve null si no se especifican alcances (compatibilidad con llaves existentes).
    /// </summary>
    public static Result<IReadOnlyList<string>?, BaseError> Normalize(IEnumerable<string>? scopes)
    {
        if (scopes is null)
            return Result.Success<IReadOnlyList<string>?, BaseError>(null);

        var normalized = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var raw in scopes)
        {
            var trimmed = raw?.Trim().ToLowerInvariant() ?? string.Empty;
            if (!Allowed.Contains(trimmed))
            {
                return Result.Failure<IReadOnlyList<string>?, BaseError>(
                    new BaseError(
                        $"El alcance '{raw}' no es válido. Valores permitidos: {string.Join(", ", All)}.",
                        "INVALID_API_KEY_SCOPE",
                        ErrorKind.Invalid));
            }

            if (seen.Add(trimmed))
                normalized.Add(trimmed);
        }

        return Result.Success<IReadOnlyList<string>?, BaseError>(normalized.Count == 0 ? null : normalized);
    }

    /// <summary>
    /// Verifica si los alcances otorgados cubren el alcance requerido.
    /// Una lista nula o vacía conserva compatibilidad hacia atrás (acceso completo).
    /// </summary>
    public static bool HasScope(IReadOnlyList<string>? granted, string required)
    {
        if (granted is null || granted.Count == 0)
            return true;

        if (string.IsNullOrWhiteSpace(required))
            return false;

        var target = required.Trim().ToLowerInvariant();
        foreach (var scope in granted)
        {
            var current = scope.Trim().ToLowerInvariant();
            if (current == target)
                return true;

            if (current.EndsWith(":*", StringComparison.Ordinal))
            {
                var prefix = current[..^1]; // incluye ':'
                if (target.StartsWith(prefix, StringComparison.Ordinal))
                    return true;
            }
        }

        return false;
    }
}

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
    DateTimeOffset? RevokedAt = null,
    IReadOnlyList<string>? Scopes = null)
{
    public const int MaxNameLength = 100;
    private const string Marker = "s360_";
    private const int PrefixLength = 16;

    /// <summary>Indica si la clave autoriza el alcance requerido.</summary>
    public bool HasScope(string required) => ApiKeyScopes.HasScope(Scopes, required);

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
