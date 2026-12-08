using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.DemoRequests;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Una solicitud de demo del landing. Es de la plataforma: no lleva cuenta.</summary>
internal sealed class DemoRequestData
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? EventType { get; set; }
    public DateOnly? EventDate { get; set; }
    public int? Attendees { get; set; }
    public string? Message { get; set; }
    public string Status { get; set; } = DemoRequestStatus.New;
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class DemoRequestConfiguration : IEntityTypeConfiguration<DemoRequestData>
{
    public void Configure(EntityTypeBuilder<DemoRequestData> b)
    {
        b.ToTable("demo_request", "events", t =>
            t.HasCheckConstraint("ck_demo_request_status", "status IN ('new', 'contacted', 'closed')"));
        b.HasKey(d => d.Id);
        b.Property(d => d.Id).HasColumnName("id");
        b.Property(d => d.FullName).HasColumnName("full_name").HasMaxLength(120).IsRequired();
        b.Property(d => d.Company).HasColumnName("company").HasMaxLength(120).IsRequired();
        b.Property(d => d.Email).HasColumnName("email").HasMaxLength(200).IsRequired();
        b.Property(d => d.Phone).HasColumnName("phone").HasMaxLength(30);
        b.Property(d => d.EventType).HasColumnName("event_type").HasMaxLength(60);
        b.Property(d => d.EventDate).HasColumnName("event_date");
        b.Property(d => d.Attendees).HasColumnName("attendees");
        b.Property(d => d.Message).HasColumnName("message").HasMaxLength(2000);
        b.Property(d => d.Status).HasColumnName("status").HasMaxLength(20).IsRequired();
        b.Property(d => d.CreatedAt).HasColumnName("created_at");
        b.HasIndex(d => d.CreatedAt).HasDatabaseName("ix_demo_request_created_at");
    }
}

public sealed class DemoRequestRepository : IDemoRequestRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<DemoRequestRepository> _logger;

    public DemoRequestRepository(EventsDbContext context, ILogger<DemoRequestRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    private static DemoRequest Map(DemoRequestData d) => new(
        d.Id, d.FullName, d.Company, d.Email, d.Phone, d.EventType, d.EventDate, d.Attendees, d.Message, d.Status, d.CreatedAt);

    public async Task<UnitResult<BaseError>> AddAsync(DemoRequest r, CancellationToken ct)
    {
        var saved = await DbResult.TryAsync(_logger, "guardar una solicitud de demo", async () =>
        {
            _context.DemoRequests.Add(new DemoRequestData
            {
                Id = r.Id,
                FullName = r.FullName,
                Company = r.Company,
                Email = r.Email,
                Phone = r.Phone,
                EventType = r.EventType,
                EventDate = r.EventDate,
                Attendees = r.Attendees,
                Message = r.Message,
                Status = r.Status,
                CreatedAt = r.CreatedAt,
            });
            return await _context.SaveChangesAsync(ct);
        });
        return saved.IsFailure ? UnitResult.Failure(saved.Error) : UnitResult.Success<BaseError>();
    }

    public Task<Result<IReadOnlyList<DemoRequest>, BaseError>> ListAsync(string? status, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<DemoRequest>>(_logger, "listar las solicitudes de demo", async () =>
            (await _context.DemoRequests.AsNoTracking()
                .Where(d => status == null || d.Status == status)
                .OrderByDescending(d => d.CreatedAt)
                .Take(1000)
                .ToListAsync(ct))
            .Select(Map).ToList());

    public Task<Result<Maybe<DemoRequest>, BaseError>> SetStatusAsync(Guid id, string status, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<DemoRequest>>(_logger, "cambiar el estado de una solicitud de demo", async () =>
        {
            var d = await _context.DemoRequests.FirstOrDefaultAsync(x => x.Id == id, ct);
            if (d is null)
                return Maybe<DemoRequest>.None;
            d.Status = status;
            await _context.SaveChangesAsync(ct);
            return Maybe.From(Map(d));
        });
}
