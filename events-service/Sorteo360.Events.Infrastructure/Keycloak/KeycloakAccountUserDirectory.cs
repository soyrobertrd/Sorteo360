using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using CSharpFunctionalExtensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Sorteo360.Events.Core.Users;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Keycloak;

/// <summary>
/// Los usuarios de una cuenta en el realm, por la Admin API. El <c>HttpClient</c> lo arma el chasis
/// con la cuenta de servicio de events-service, que para esto necesita <c>manage-users</c> además de
/// <c>view-users</c> (<c>scripts/keycloak-endurecer.sh</c>). La cuenta es el atributo
/// <c>account_id</c> del usuario: todo lo que no lo lleva igual al de quien pide, no existe.
/// </summary>
public sealed class KeycloakAccountUserDirectory : IAccountUserDirectory
{
    private const string AccountAttribute = "account_id";

    private readonly HttpClient _httpClient;
    private readonly QuoteApproverSettings _settings;
    private readonly ILogger<KeycloakAccountUserDirectory> _logger;

    public KeycloakAccountUserDirectory(
        HttpClient httpClient,
        IOptions<QuoteApproverSettings> settings,
        ILogger<KeycloakAccountUserDirectory> logger)
    {
        ArgumentNullException.ThrowIfNull(httpClient);
        ArgumentNullException.ThrowIfNull(settings);
        ArgumentNullException.ThrowIfNull(logger);
        _httpClient = httpClient;
        _settings = settings.Value;
        _logger = logger;
    }

    private string Users => $"admin/realms/{Uri.EscapeDataString(_settings.Realm)}/users";

    public Task<Result<IReadOnlyList<AccountUser>, BaseError>> ListAsync(Guid accountId, CancellationToken cancellationToken) =>
        CallAsync<IReadOnlyList<AccountUser>>("listar los usuarios", async () =>
        {
            var query = Uri.EscapeDataString($"{AccountAttribute}:{accountId:D}");
            var raw = new List<UserRepresentation>();
            for (var first = 0; ; first += _settings.PageSize)
            {
                var page = await _httpClient.GetFromJsonAsync<List<UserRepresentation>>(
                    $"{Users}?q={query}&briefRepresentation=false&first={first}&max={_settings.PageSize}",
                    cancellationToken) ?? [];
                raw.AddRange(page);
                if (page.Count < _settings.PageSize)
                    break;
            }

            // La búsqueda por atributo del realm es por prefijo en algunas versiones: se confirma acá.
            var mine = raw.Where(u => BelongsTo(u, accountId)).ToList();
            var users = await Task.WhenAll(mine.Select(async u => ToAccountUser(u, await RoleOfAsync(u.Id, cancellationToken))));
            return users.OrderBy(u => u.FirstName, StringComparer.CurrentCultureIgnoreCase)
                .ThenBy(u => u.LastName, StringComparer.CurrentCultureIgnoreCase)
                .ToList();
        });

    public Task<Result<Maybe<AccountUser>, BaseError>> GetAsync(Guid accountId, Guid userId, CancellationToken cancellationToken) =>
        CallAsync("leer el usuario", async () =>
        {
            using var response = await _httpClient.GetAsync($"{Users}/{userId:D}", cancellationToken);
            if (response.StatusCode == HttpStatusCode.NotFound)
                return Maybe<AccountUser>.None;
            response.EnsureSuccessStatusCode();

            var user = await response.Content.ReadFromJsonAsync<UserRepresentation>(cancellationToken);
            if (user is null || !BelongsTo(user, accountId))
                return Maybe<AccountUser>.None;

            return Maybe.From(ToAccountUser(user, await RoleOfAsync(user.Id, cancellationToken)));
        });

    public async Task<Result<Guid, BaseError>> CreateAsync(Guid accountId, NewAccountUser user, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(user);

        var body = new
        {
            username = user.Email,
            email = user.Email,
            emailVerified = true,
            enabled = true,
            firstName = user.FirstName,
            lastName = user.LastName,
            attributes = new Dictionary<string, string[]> { [AccountAttribute] = [accountId.ToString("D")] },
            credentials = new[] { new { type = "password", value = user.TemporaryPassword, temporary = true } },
        };

        try
        {
            using var created = await _httpClient.PostAsJsonAsync(Users, body, cancellationToken);
            if (created.StatusCode == HttpStatusCode.Conflict)
                return Result.Failure<Guid, BaseError>(AccountUserErrors.EmailTaken());
            if (created.StatusCode == HttpStatusCode.BadRequest)
                return Result.Failure<Guid, BaseError>(AccountUserErrors.PasswordRejected(await ErrorMessageAsync(created, cancellationToken)));
            created.EnsureSuccessStatusCode();

            var segment = created.Headers.Location?.AbsolutePath.Split('/', StringSplitOptions.RemoveEmptyEntries).LastOrDefault();
            if (!Guid.TryParse(segment, out var userId))
            {
                var found = await _httpClient.GetFromJsonAsync<List<UserRepresentation>>(
                    $"{Users}?email={Uri.EscapeDataString(user.Email)}&exact=true", cancellationToken) ?? [];
                if (found.Count == 0 || !Guid.TryParse(found[0].Id, out userId))
                    return Result.Failure<Guid, BaseError>(AccountUserErrors.IdentityProviderUnavailable());
            }

            var role = await _httpClient.GetFromJsonAsync<RoleRepresentation>(
                $"admin/realms/{Uri.EscapeDataString(_settings.Realm)}/roles/{Uri.EscapeDataString(user.Role)}",
                cancellationToken);
            using var assigned = await _httpClient.PostAsJsonAsync(
                $"{Users}/{userId:D}/role-mappings/realm", new[] { role }, cancellationToken);
            assigned.EnsureSuccessStatusCode();

            return Result.Success<Guid, BaseError>(userId);
        }
        catch (HttpRequestException ex)
        {
            _logger.LogWarning(ex, "Keycloak no respondió al crear un usuario de la cuenta {AccountId}", accountId);
            return Result.Failure<Guid, BaseError>(AccountUserErrors.IdentityProviderUnavailable());
        }
    }

    public async Task<UnitResult<BaseError>> SetEnabledAsync(Guid userId, bool enabled, CancellationToken cancellationToken)
    {
        var result = await CallAsync("cambiar el estado del usuario", async () =>
        {
            // PUT parcial: Keycloak toma solo los campos que viajan.
            using var response = await _httpClient.PutAsJsonAsync($"{Users}/{userId:D}", new { enabled }, cancellationToken);
            response.EnsureSuccessStatusCode();
            return true;
        });
        return result.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Error);
    }

    public async Task<UnitResult<BaseError>> ResetPasswordAsync(Guid userId, string temporaryPassword, CancellationToken cancellationToken)
    {
        try
        {
            using var response = await _httpClient.PutAsJsonAsync(
                $"{Users}/{userId:D}/reset-password",
                new { type = "password", value = temporaryPassword, temporary = true },
                cancellationToken);
            if (response.StatusCode == HttpStatusCode.BadRequest)
                return UnitResult.Failure(AccountUserErrors.PasswordRejected(await ErrorMessageAsync(response, cancellationToken)));
            response.EnsureSuccessStatusCode();
            return UnitResult.Success<BaseError>();
        }
        catch (HttpRequestException ex)
        {
            _logger.LogWarning(ex, "Keycloak no respondió al cambiar la contraseña del usuario {UserId}", userId);
            return UnitResult.Failure(AccountUserErrors.IdentityProviderUnavailable());
        }
    }

    /// <summary>El puesto del usuario: el primer compuesto conocido entre sus roles asignados directo.</summary>
    private async Task<string?> RoleOfAsync(string userId, CancellationToken cancellationToken)
    {
        var roles = await _httpClient.GetFromJsonAsync<List<RoleRepresentation>>(
            $"{Users}/{Uri.EscapeDataString(userId)}/role-mappings/realm", cancellationToken) ?? [];
        var names = roles.Select(r => r.Name).ToHashSet(StringComparer.Ordinal);
        return AccountUserRoles.All.FirstOrDefault(names.Contains);
    }

    private static bool BelongsTo(UserRepresentation user, Guid accountId) =>
        user.Attributes is not null
        && user.Attributes.TryGetValue(AccountAttribute, out var values)
        && values.Any(v => Guid.TryParse(v, out var id) && id == accountId);

    private static AccountUser ToAccountUser(UserRepresentation u, string? role) => new(
        Guid.Parse(u.Id),
        u.Username ?? string.Empty,
        u.Email,
        u.FirstName ?? string.Empty,
        u.LastName ?? string.Empty,
        u.Enabled,
        role,
        u.CreatedTimestamp is { } ms ? DateTimeOffset.FromUnixTimeMilliseconds(ms) : null);

    private async Task<Result<T, BaseError>> CallAsync<T>(string action, Func<Task<T>> call)
    {
        try
        {
            return Result.Success<T, BaseError>(await call());
        }
        catch (HttpRequestException ex)
        {
            _logger.LogWarning(ex, "Keycloak no respondió al {Action}", action);
            return Result.Failure<T, BaseError>(AccountUserErrors.IdentityProviderUnavailable());
        }
    }

    private static async Task<string?> ErrorMessageAsync(HttpResponseMessage response, CancellationToken cancellationToken)
    {
        try
        {
            using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(cancellationToken), cancellationToken: cancellationToken);
            return doc.RootElement.TryGetProperty("errorMessage", out var m) ? m.GetString() : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private sealed record UserRepresentation(
        [property: JsonPropertyName("id")] string Id,
        [property: JsonPropertyName("username")] string? Username,
        [property: JsonPropertyName("email")] string? Email,
        [property: JsonPropertyName("firstName")] string? FirstName,
        [property: JsonPropertyName("lastName")] string? LastName,
        [property: JsonPropertyName("enabled")] bool Enabled,
        [property: JsonPropertyName("createdTimestamp")] long? CreatedTimestamp,
        [property: JsonPropertyName("attributes")] Dictionary<string, string[]>? Attributes);

    private sealed record RoleRepresentation(
        [property: JsonPropertyName("id")] string Id,
        [property: JsonPropertyName("name")] string Name);
}
