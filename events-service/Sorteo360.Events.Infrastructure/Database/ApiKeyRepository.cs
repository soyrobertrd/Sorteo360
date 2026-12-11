using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class ApiKeyRepository : IApiKeyRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<ApiKeyRepository> _logger;

    public ApiKeyRepository(EventsDbContext context, ILogger<ApiKeyRepository> logger)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(logger);
        _context = context;
        _logger = logger;
    }

    public Task<Result<IReadOnlyList<ApiKey>, BaseError>> ListAsync(CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<ApiKey>>(_logger, "listar las claves de API", async () =>
        {
            var rows = await _context.ApiKeys.AsNoTracking()
                .OrderByDescending(k => k.CreatedAt)
                .ToListAsync(cancellationToken);
            return rows.Select(ToDomain).ToList();
        });

    public Task<Result<ApiKey, BaseError>> AddAsync(ApiKey key, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "crear la clave de API", async () =>
        {
            _context.ApiKeys.Add(new ApiKeyData
            {
                Id = key.Id,
                AccountId = key.AccountId,
                Name = key.Name,
                Prefix = key.Prefix,
                KeyHash = key.KeyHash,
                EncryptedSigningSecret = key.EncryptedSigningSecret,
                CreatedAt = key.CreatedAt,
                CreatedById = key.CreatedById,
            });
            await _context.SaveChangesAsync(cancellationToken);
            return key;
        });

    public Task<Result<bool, BaseError>> RevokeAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "revocar la clave de API", async () =>
        {
            var row = await _context.ApiKeys.FirstOrDefaultAsync(k => k.Id == id, cancellationToken);
            if (row is null)
                return false;
            row.RevokedAt ??= now;
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        });

    public Task<Result<Maybe<ApiKey>, BaseError>> FindByPrefixAsync(string prefix, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<ApiKey>>(_logger, "buscar la clave de API", async () =>
        {
            var row = await _context.ApiKeys.IgnoreQueryFilters().AsNoTracking()
                .FirstOrDefaultAsync(k => k.Prefix == prefix, cancellationToken);
            return row is null ? Maybe<ApiKey>.None : Maybe.From(ToDomain(row));
        });

    public async Task<UnitResult<BaseError>> TouchAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "anotar el uso de la clave de API", async () =>
            await _context.ApiKeys.IgnoreQueryFilters()
                .Where(k => k.Id == id)
                .ExecuteUpdateAsync(s => s.SetProperty(k => k.LastUsedAt, now), cancellationToken));
        return result.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Error);
    }

    private static ApiKey ToDomain(ApiKeyData k) => new(
        k.Id, k.AccountId, k.Name, k.Prefix, k.KeyHash, k.EncryptedSigningSecret,
        k.CreatedAt, k.CreatedById, k.LastUsedAt, k.RevokedAt);
}
