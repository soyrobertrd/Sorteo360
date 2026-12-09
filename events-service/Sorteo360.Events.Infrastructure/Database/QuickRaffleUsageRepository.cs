using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.QuickRaffles;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>El último sorteo rápido de una conexión. Guarda un hash de la IP, nunca la IP.</summary>
internal sealed class QuickRaffleUsageData
{
    public string IpHash { get; set; } = string.Empty;
    public DateTimeOffset UsedAt { get; set; }
}

internal sealed class QuickRaffleUsageConfiguration : IEntityTypeConfiguration<QuickRaffleUsageData>
{
    public void Configure(EntityTypeBuilder<QuickRaffleUsageData> b)
    {
        b.ToTable("quick_raffle_usage", "events");
        b.HasKey(u => u.IpHash);
        b.Property(u => u.IpHash).HasColumnName("ip_hash").HasMaxLength(64);
        b.Property(u => u.UsedAt).HasColumnName("used_at");
    }
}

public sealed class QuickRaffleUsageRepository : IQuickRaffleUsageRepository
{
    private static readonly TimeSpan Retention = TimeSpan.FromDays(7);

    private readonly EventsDbContext _context;
    private readonly ILogger<QuickRaffleUsageRepository> _logger;

    public QuickRaffleUsageRepository(EventsDbContext context, ILogger<QuickRaffleUsageRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    public Task<Result<bool, BaseError>> TryClaimAsync(string ipHash, DateTimeOffset now, TimeSpan window, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "reservar el sorteo rápido de una conexión", async () =>
        {
            var purgeBefore = now - Retention;
            await _context.Database.ExecuteSqlInterpolatedAsync(
                $"DELETE FROM events.quick_raffle_usage WHERE used_at < {purgeBefore}", ct);
            // Un solo INSERT ... ON CONFLICT: dos peticiones a la vez no pueden pasar las dos.
            var cutoff = now - window;
            var rows = await _context.Database.ExecuteSqlInterpolatedAsync($@"
                INSERT INTO events.quick_raffle_usage (ip_hash, used_at) VALUES ({ipHash}, {now})
                ON CONFLICT (ip_hash) DO UPDATE SET used_at = EXCLUDED.used_at
                WHERE events.quick_raffle_usage.used_at <= {cutoff}", ct);
            return rows == 1;
        });

    public Task<Result<DateTimeOffset?, BaseError>> LastUseAsync(string ipHash, CancellationToken ct) =>
        DbResult.TryAsync<DateTimeOffset?>(_logger, "leer el último sorteo rápido de una conexión", async () =>
            (await _context.QuickRaffleUsages.AsNoTracking().FirstOrDefaultAsync(u => u.IpHash == ipHash, ct))?.UsedAt);
}
