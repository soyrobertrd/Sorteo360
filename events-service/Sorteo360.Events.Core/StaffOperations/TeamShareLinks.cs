using System.Security.Cryptography;
using System.Text;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.StaffOperations;

public static class TeamShareLinkScope
{
    public const string DoorRead = "door_read";
    public const string DoorCheckin = "door_checkin";
    public const string ShiftTasks = "shift_tasks";

    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
        { DoorRead, DoorCheckin, ShiftTasks };

    public static bool IsValid(string? scope) =>
        scope is not null && All.Contains(scope);
}

public static class TeamShareLinkStatus
{
    public const string Active = "active";
    public const string Expired = "expired";
    public const string Revoked = "revoked";
}

public static class TeamShareLinkToken
{
    /// <summary>Genera 32 bytes aleatorios en Base64URL sin padding.</summary>
    public static string Generate()
    {
        var bytes = RandomNumberGenerator.GetBytes(32);
        return Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    /// <summary>SHA-256 hex en minúsculas (64 caracteres). Nunca se guarda el token en texto plano.</summary>
    public static string Hash(string token)
    {
        var bytes = Encoding.UTF8.GetBytes(token);
        var digest = SHA256.HashData(bytes);
        return Convert.ToHexStringLower(digest);
    }

    /// <summary>Comparación en tiempo constante de hashes hexadecimales.</summary>
    public static bool EqualsConstantTime(string expectedHexHash, string actualHexHash)
    {
        var a = Encoding.ASCII.GetBytes(expectedHexHash);
        var b = Encoding.ASCII.GetBytes(actualHexHash);
        return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
    }
}

public sealed record TeamShareLink(
    Guid Id,
    Guid AccountId,
    Guid EventId,
    Guid? DoorId,
    Guid? ShiftId,
    string Label,
    string Scope,
    string TokenHash,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? RevokedAt,
    Guid? RevokedById,
    DateTimeOffset? LastUsedAt,
    long UseCount,
    Guid CreatedById,
    DateTimeOffset CreatedAt)
{
    public string GetStatus(DateTimeOffset now)
    {
        if (RevokedAt.HasValue)
            return TeamShareLinkStatus.Revoked;
        if (ExpiresAt <= now)
            return TeamShareLinkStatus.Expired;
        return TeamShareLinkStatus.Active;
    }
}

public sealed record TeamShareLinkCreated(
    TeamShareLink Link,
    string Token,
    string SharePath);

public sealed record TeamShareLinkResolved(
    Guid LinkId,
    Guid AccountId,
    Guid EventId,
    Guid? DoorId,
    Guid? ShiftId,
    string Scope,
    string Label,
    DateTimeOffset ExpiresAt);

public sealed record CreateTeamShareLinkInput(
    Guid? DoorId,
    Guid? ShiftId,
    string Label,
    string Scope,
    DateTimeOffset? ExpiresAt);

public static class TeamShareLinkErrors
{
    public static BaseError TokenInQuery() =>
        new("No se permite enviar el token del enlace en la query string.", "TEAM_LINK_TOKEN_IN_QUERY", ErrorKind.Conflict);

    public static BaseError InvalidTarget() =>
        new("Debe indicar un destino válido (doorId o shiftId) acorde al scope.", "TEAM_LINK_INVALID_TARGET", ErrorKind.Conflict);

    public static BaseError InvalidExpiry() =>
        new("La fecha de expiración debe estar en el futuro y no superar 7 días.", "TEAM_LINK_INVALID_EXPIRY", ErrorKind.Conflict);

    public static BaseError NotFound() =>
        new("El enlace de equipo no existe.", "TEAM_LINK_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError Expired() =>
        new("El enlace de equipo ha expirado.", "TEAM_LINK_EXPIRED", ErrorKind.Conflict);

    public static BaseError Revoked() =>
        new("El enlace de equipo fue revocado.", "TEAM_LINK_REVOKED", ErrorKind.Conflict);

    public static BaseError ScopeDenied() =>
        new("El enlace de equipo no tiene permiso para esta operación.", "TEAM_LINK_SCOPE_DENIED", ErrorKind.Forbidden);

    public static BaseError InvalidInput(string message) =>
        new(message, "TEAM_LINK_INVALID_INPUT", ErrorKind.Conflict);
}

public interface ITeamShareLinkRepository
{
    Task<Result<IReadOnlyList<TeamShareLink>, BaseError>> ListAsync(
        Guid eventId,
        CancellationToken cancellationToken);

    Task<Result<Maybe<TeamShareLink>, BaseError>> GetByIdAsync(
        Guid eventId,
        Guid linkId,
        CancellationToken cancellationToken);

    Task<Result<Maybe<TeamShareLink>, BaseError>> GetByTokenHashPublicAsync(
        string tokenHash,
        CancellationToken cancellationToken);

    Task<Result<TeamShareLink, BaseError>> CreateAsync(
        TeamShareLink link,
        CancellationToken cancellationToken);

    Task<Result<TeamShareLink, BaseError>> RevokeAsync(
        Guid eventId,
        Guid linkId,
        Guid revokedById,
        DateTimeOffset revokedAt,
        CancellationToken cancellationToken);

    Task<Result<bool, BaseError>> RecordUsePublicAsync(
        Guid linkId,
        DateTimeOffset usedAt,
        CancellationToken cancellationToken);
}

public sealed class TeamShareLinkService
{
    public static readonly TimeSpan MaxLifetime = TimeSpan.FromDays(7);

    private readonly ITeamShareLinkRepository _repository;
    private readonly TimeProvider _clock;

    public TeamShareLinkService(ITeamShareLinkRepository repository, TimeProvider clock)
    {
        _repository = repository;
        _clock = clock;
    }

    public Task<Result<IReadOnlyList<TeamShareLink>, BaseError>> ListAsync(
        Guid eventId,
        CancellationToken cancellationToken) =>
        _repository.ListAsync(eventId, cancellationToken);

    public async Task<Result<TeamShareLinkCreated, BaseError>> CreateAsync(
        Guid accountId,
        Guid eventId,
        Guid createdById,
        CreateTeamShareLinkInput input,
        CancellationToken cancellationToken)
    {
        var label = (input.Label ?? string.Empty).Trim();
        if (string.IsNullOrEmpty(label) || label.Length > 120)
            return Result.Failure<TeamShareLinkCreated, BaseError>(
                TeamShareLinkErrors.InvalidInput("label es obligatorio (máx. 120 caracteres)."));

        if (!TeamShareLinkScope.IsValid(input.Scope))
            return Result.Failure<TeamShareLinkCreated, BaseError>(TeamShareLinkErrors.InvalidTarget());

        if (input.DoorId is null && input.ShiftId is null)
            return Result.Failure<TeamShareLinkCreated, BaseError>(TeamShareLinkErrors.InvalidTarget());

        if (input.Scope is TeamShareLinkScope.DoorRead or TeamShareLinkScope.DoorCheckin && input.DoorId is null)
            return Result.Failure<TeamShareLinkCreated, BaseError>(TeamShareLinkErrors.InvalidTarget());

        if (input.Scope == TeamShareLinkScope.ShiftTasks && input.ShiftId is null)
            return Result.Failure<TeamShareLinkCreated, BaseError>(TeamShareLinkErrors.InvalidTarget());

        var now = _clock.GetUtcNow();
        var expiresAt = (input.ExpiresAt ?? now.AddHours(24)).ToUniversalTime();
        if (expiresAt <= now || expiresAt - now > MaxLifetime)
            return Result.Failure<TeamShareLinkCreated, BaseError>(TeamShareLinkErrors.InvalidExpiry());

        var plainToken = TeamShareLinkToken.Generate();
        var tokenHash = TeamShareLinkToken.Hash(plainToken);

        var link = new TeamShareLink(
            Id: Guid.NewGuid(),
            AccountId: accountId,
            EventId: eventId,
            DoorId: input.DoorId,
            ShiftId: input.ShiftId,
            Label: label,
            Scope: input.Scope,
            TokenHash: tokenHash,
            ExpiresAt: expiresAt,
            RevokedAt: null,
            RevokedById: null,
            LastUsedAt: null,
            UseCount: 0,
            CreatedById: createdById,
            CreatedAt: now);

        var createResult = await _repository.CreateAsync(link, cancellationToken);
        if (createResult.IsFailure)
            return Result.Failure<TeamShareLinkCreated, BaseError>(createResult.Error);

        return Result.Success<TeamShareLinkCreated, BaseError>(new TeamShareLinkCreated(
            createResult.Value,
            plainToken,
            $"/puerta-equipo#t={plainToken}"));
    }

    public Task<Result<TeamShareLink, BaseError>> RevokeAsync(
        Guid eventId,
        Guid linkId,
        Guid revokedById,
        CancellationToken cancellationToken) =>
        _repository.RevokeAsync(eventId, linkId, revokedById, _clock.GetUtcNow(), cancellationToken);

    public async Task<Result<TeamShareLinkResolved, BaseError>> ResolveAsync(
        string? plainToken,
        bool recordUse,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(plainToken))
            return Result.Failure<TeamShareLinkResolved, BaseError>(TeamShareLinkErrors.NotFound());

        var incomingHash = TeamShareLinkToken.Hash(plainToken.Trim());
        var found = await _repository.GetByTokenHashPublicAsync(incomingHash, cancellationToken);
        if (found.IsFailure)
            return Result.Failure<TeamShareLinkResolved, BaseError>(found.Error);
        if (found.Value.HasNoValue)
            return Result.Failure<TeamShareLinkResolved, BaseError>(TeamShareLinkErrors.NotFound());

        var link = found.Value.Value;
        if (!TeamShareLinkToken.EqualsConstantTime(link.TokenHash, incomingHash))
            return Result.Failure<TeamShareLinkResolved, BaseError>(TeamShareLinkErrors.NotFound());

        var now = _clock.GetUtcNow();
        if (link.RevokedAt.HasValue)
            return Result.Failure<TeamShareLinkResolved, BaseError>(TeamShareLinkErrors.Revoked());
        if (link.ExpiresAt <= now)
            return Result.Failure<TeamShareLinkResolved, BaseError>(TeamShareLinkErrors.Expired());

        if (recordUse)
            await _repository.RecordUsePublicAsync(link.Id, now, cancellationToken);

        return Result.Success<TeamShareLinkResolved, BaseError>(new TeamShareLinkResolved(
            LinkId: link.Id,
            AccountId: link.AccountId,
            EventId: link.EventId,
            DoorId: link.DoorId,
            ShiftId: link.ShiftId,
            Scope: link.Scope,
            Label: link.Label,
            ExpiresAt: link.ExpiresAt));
    }
}
