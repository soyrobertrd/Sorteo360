using System.Text.Json;
using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.QuickRaffles;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Un resultado guardado tras su enlace, hasta que vence.</summary>
internal sealed class QuickSplitData
{
    public string Id { get; set; } = string.Empty;
    public string Mode { get; set; } = string.Empty;
    public string Groups { get; set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; set; }
}

internal sealed class QuickSplitConfiguration : IEntityTypeConfiguration<QuickSplitData>
{
    public void Configure(EntityTypeBuilder<QuickSplitData> b)
    {
        b.ToTable("quick_split", "events");
        b.HasKey(s => s.Id);
        b.Property(s => s.Id).HasColumnName("id").HasMaxLength(32);
        b.Property(s => s.Mode).HasColumnName("mode").HasMaxLength(16);
        b.Property(s => s.Groups).HasColumnName("groups").HasColumnType("jsonb");
        b.Property(s => s.ExpiresAt).HasColumnName("expires_at");
        b.HasIndex(s => s.ExpiresAt);
    }
}

public sealed class QuickSplitRepository : IQuickSplitRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<QuickSplitRepository> _logger;

    public QuickSplitRepository(EventsDbContext context, ILogger<QuickSplitRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    public Task<Result<bool, BaseError>> TrySaveAsync(
        string usageHash, DateTimeOffset now, TimeSpan window, IReadOnlyList<QuickSplitRecord> records, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "guardar un reparto rápido", () =>
            _context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                _context.ChangeTracker.Clear();
                await PurgeAsync(now, ct);
                await using var tx = await _context.Database.BeginTransactionAsync(ct);
                var cutoff = now - window;
                var rows = await _context.Database.ExecuteSqlInterpolatedAsync($@"
                    INSERT INTO events.quick_raffle_usage (ip_hash, used_at) VALUES ({usageHash}, {now})
                    ON CONFLICT (ip_hash) DO UPDATE SET used_at = EXCLUDED.used_at
                    WHERE events.quick_raffle_usage.used_at <= {cutoff}", ct);
                if (rows != 1)
                    return false;
                _context.QuickSplits.AddRange(records.Select(r => new QuickSplitData
                {
                    Id = r.Id, Mode = r.Mode, Groups = JsonSerializer.Serialize(r.Groups), ExpiresAt = r.ExpiresAt,
                }));
                await _context.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
                return true;
            }));

    public Task<Result<QuickSplitRecord?, BaseError>> FindAsync(string id, DateTimeOffset now, CancellationToken ct) =>
        DbResult.TryAsync<QuickSplitRecord?>(_logger, "leer un reparto rápido", async () =>
        {
            await PurgeAsync(now, ct);
            var d = await _context.QuickSplits.AsNoTracking().FirstOrDefaultAsync(s => s.Id == id, ct);
            return d is null
                ? null
                : new(d.Id, d.Mode, JsonSerializer.Deserialize<List<QuickSplitGroup>>(d.Groups)!, d.ExpiresAt);
        });

    // shortcut: lo vencido se borra al usar la herramienta; si debe borrarse sin tráfico, un worker.
    private Task<int> PurgeAsync(DateTimeOffset now, CancellationToken ct) =>
        _context.QuickSplits.Where(s => s.ExpiresAt <= now).ExecuteDeleteAsync(ct);
}
