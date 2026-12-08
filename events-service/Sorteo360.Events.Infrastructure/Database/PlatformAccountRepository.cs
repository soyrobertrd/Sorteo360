using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Las cuentas vistas desde <c>platform-admin</c>: todas, sin el filtro de la cuenta actual.
/// </summary>
public sealed class PlatformAccountRepository : IPlatformAccountRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<PlatformAccountRepository> _logger;

    public PlatformAccountRepository(EventsDbContext context, ILogger<PlatformAccountRepository> logger)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(logger);
        _context = context;
        _logger = logger;
    }

    public Task<Result<IReadOnlyList<PlatformAccountListItem>, BaseError>> ListAsync(CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<PlatformAccountListItem>>(_logger, "listar las cuentas", async () =>
        {
            var accounts = await _context.Accounts.AsNoTracking()
                .Where(a => a.Status != AccountStatus.PendingActivation)
                .OrderBy(a => a.Name)
                .ToListAsync(cancellationToken);

            var counts = await _context.Events.IgnoreQueryFilters().AsNoTracking()
                .Where(e => e.DeletedAt == null)
                .GroupBy(e => e.AccountId)
                .Select(g => new { AccountId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.AccountId, x => x.Count, cancellationToken);

            return accounts
                .Select(a => new PlatformAccountListItem(MapToAccount(a), counts.GetValueOrDefault(a.Id)))
                .ToList();
        });

    public Task<Result<Account, BaseError>> CreatePendingAsync(
        string companyName,
        string plan,
        string ownerEmail,
        DateTimeOffset now,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "crear la cuenta de un cliente", async () =>
        {
            var data = new AccountData
            {
                Id = Guid.NewGuid(),
                Name = companyName,
                Plan = plan,
                Status = AccountStatus.PendingActivation,
                OwnerEmail = ownerEmail,
                PlanStartedAt = now,
                CreatedAt = now,
                UpdatedAt = now,
            };
            _context.Accounts.Add(data);
            await _context.SaveChangesAsync(cancellationToken);
            return MapToAccount(data);
        });

    public Task<Result<Account, BaseError>> SetStatusAsync(
        Guid accountId,
        string status,
        DateTimeOffset now,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "cambiar el estado de una cuenta", async () =>
        {
            var data = await _context.Accounts.FirstOrDefaultAsync(a => a.Id == accountId, cancellationToken);
            if (data is null)
                return Result.Failure<Account, BaseError>(PlanRequestErrors.AccountNotFound());

            data.Status = status;
            data.UpdatedAt = now;
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<Account, BaseError>(MapToAccount(data));
        });

    public async Task<UnitResult<BaseError>> DeletePendingAsync(Guid accountId, CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "borrar una cuenta pendiente", () =>
            _context.Accounts
                .Where(a => a.Id == accountId && a.Status == AccountStatus.PendingActivation)
                .ExecuteDeleteAsync(cancellationToken));
        return result.IsFailure ? UnitResult.Failure(result.Error) : UnitResult.Success<BaseError>();
    }

    private static Account MapToAccount(AccountData data) => new(
        data.Id,
        data.Name,
        data.Plan,
        data.Status,
        data.OwnerEmail,
        data.PlanStartedAt,
        data.PlanExpiresAt,
        data.ExpiryWarningSentAt,
        data.CreatedAt,
        data.UpdatedAt);
}
