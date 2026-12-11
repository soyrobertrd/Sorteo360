using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Infrastructure.Connectors;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>Lo común a las rutas que se llaman con una clave de cuenta y firma (ADR-0038).</summary>
internal static class AccountKeyAuth
{
    /// <summary>La clave viva que coincide con la presentada, o nada.</summary>
    public static async Task<Result<Maybe<ApiKey>, BaseError>> FindAsync(
        IApiKeyRepository keys, string presented, CancellationToken cancellationToken)
    {
        if (ApiKey.PrefixOf(presented) is not { } prefix)
            return Result.Success<Maybe<ApiKey>, BaseError>(Maybe<ApiKey>.None);

        var found = await keys.FindByPrefixAsync(prefix, cancellationToken);
        if (found.IsFailure)
            return found;

        return Result.Success<Maybe<ApiKey>, BaseError>(
            found.Value.HasValue && found.Value.Value.Matches(presented) ? found.Value : Maybe<ApiKey>.None);
    }

    public static bool SignatureOk(
        ApiKey key, SecretBox secrets, IHeaderDictionary headers, byte[] body, DateTimeOffset now) =>
        RaffleWebhookSignature.SignatureMatches(
            secrets.Decrypt(key.EncryptedSigningSecret),
            RaffleWebhookSignature.ReadPresentedSignature(headers),
            body,
            now);

    /// <summary>Nulo si el cuerpo pasa de <see cref="RaffleWebhookSignature.MaxBodyBytes"/>.</summary>
    public static async Task<byte[]?> ReadBodyAsync(Stream body, CancellationToken cancellationToken)
    {
        var buffer = new byte[RaffleWebhookSignature.MaxBodyBytes + 1];
        var read = 0;

        while (read < buffer.Length)
        {
            var chunk = await body.ReadAsync(buffer.AsMemory(read), cancellationToken);
            if (chunk == 0)
                return buffer[..read];
            read += chunk;
        }

        return null;
    }
}
