using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Branding;
using Sorteo360.Events.Core.Files;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>La biblioteca de la cuenta actual: el filtro de cuenta del contexto la aísla.</summary>
public sealed class AccountAssetRepository : IAccountAssetRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<AccountAssetRepository> _logger;

    public AccountAssetRepository(EventsDbContext context, ILogger<AccountAssetRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    public Task<Result<IReadOnlyList<AccountAsset>, BaseError>> ListAsync(CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<AccountAsset>>(_logger, "listar la biblioteca de diseño", async () =>
            (await _context.AccountAssets.AsNoTracking()
                .OrderBy(a => a.Kind).ThenBy(a => a.Name)
                .ToListAsync(cancellationToken))
            .Select(a => new AccountAsset(a.Id, a.Kind, a.Name, a.StoredFileId, a.ContentType, a.CreatedAt))
            .ToList());

    public async Task<UnitResult<BaseError>> AddAsync(AccountAsset asset, StoredFile file, CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "agregar a la biblioteca de diseño", async () =>
        {
            _context.StoredFiles.Add(StoredFileMapper.ToData(file));
            _context.AccountAssets.Add(new AccountAssetData
            {
                Id = asset.Id,
                AccountId = _context.CurrentAccountId,
                Kind = asset.Kind,
                Name = asset.Name,
                StoredFileId = asset.StoredFileId,
                ContentType = asset.ContentType,
                CreatedAt = asset.CreatedAt,
            });
            return await _context.SaveChangesAsync(cancellationToken);
        });
        return result.IsFailure ? UnitResult.Failure(result.Error) : UnitResult.Success<BaseError>();
    }

    public Task<Result<bool, BaseError>> DeleteAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "quitar de la biblioteca de diseño", async () =>
            await _context.AccountAssets
                .Where(a => a.Id == id)
                .ExecuteUpdateAsync(s => s.SetProperty(a => a.DeletedAt, now), cancellationToken) > 0);
}
