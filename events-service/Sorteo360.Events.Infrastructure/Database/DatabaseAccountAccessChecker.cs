using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using Sorteo360.Events.Core.Accounts;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class DatabaseAccountAccessChecker : IAccountAccessChecker
{
    private static readonly DistributedCacheEntryOptions CacheOptions = new()
    {
        AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(30),
    };

    private readonly EventsDbContext _context;
    private readonly IDistributedCache? _cache;

    public DatabaseAccountAccessChecker(EventsDbContext context, IDistributedCache? cache = null)
    {
        ArgumentNullException.ThrowIfNull(context);
        _context = context;
        _cache = cache;
    }

    public async Task<bool> IsActiveAccountAsync(Guid accountId, CancellationToken cancellationToken)
    {
        if (accountId == Guid.Empty)
            return false;

        var cacheKey = $"account:active:{accountId:N}";
        if (_cache is not null)
        {
            var cached = await _cache.GetAsync(cacheKey, cancellationToken);
            if (cached is { Length: 1 })
                return cached[0] == 1;
        }

        var isActive = await _context.Accounts
            .AsNoTracking()
            .AnyAsync(a => a.Id == accountId && a.Status == AccountStatus.Active, cancellationToken);

        if (_cache is not null)
        {
            await _cache.SetAsync(
                cacheKey,
                [isActive ? (byte)1 : (byte)0],
                CacheOptions,
                cancellationToken);
        }

        return isActive;
    }
}

