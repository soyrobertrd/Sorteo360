using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class InvoicePromoConfiguration : IEntityTypeConfiguration<InvoicePromoData>
{
    public void Configure(EntityTypeBuilder<InvoicePromoData> builder)
    {
        builder.ToTable("invoice_promo", "events");
        builder.HasKey(p => p.EventId);
        builder.Property(p => p.EventId).HasColumnName("event_id");
        builder.Property(p => p.StartsAt).HasColumnName("starts_at");
        builder.Property(p => p.EndsAt).HasColumnName("ends_at");
        builder.Property(p => p.TermsText).HasColumnName("terms_text").HasMaxLength(10_000).IsRequired();
        builder.Property(p => p.DailyFlagThreshold).HasColumnName("daily_flag_threshold");
        builder.Property(p => p.HighAmountFlag).HasColumnName("high_amount_flag").HasPrecision(14, 2);
        builder.Property(p => p.UpdatedAt).HasColumnName("updated_at");
        builder.Property(p => p.UpdatedById).HasColumnName("updated_by_id");

        builder.HasOne<EventData>()
            .WithOne()
            .HasForeignKey<InvoicePromoData>(p => p.EventId)
            .HasConstraintName("fk_invoice_promo_event")
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class InvoiceSubmissionConfiguration : IEntityTypeConfiguration<InvoiceSubmissionData>
{
    public void Configure(EntityTypeBuilder<InvoiceSubmissionData> builder)
    {
        builder.ToTable("invoice_submission", "events");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).HasColumnName("id");
        builder.Property(s => s.EventId).HasColumnName("event_id");
        builder.Property(s => s.TrackingCode).HasColumnName("tracking_code").HasMaxLength(20).IsRequired();
        builder.Property(s => s.Ncf).HasColumnName("ncf").HasMaxLength(20).IsRequired();
        builder.Property(s => s.Amount).HasColumnName("amount").HasPrecision(14, 2);
        builder.Property(s => s.FullName).HasColumnName("full_name").HasMaxLength(200).IsRequired();
        builder.Property(s => s.Cedula).HasColumnName("cedula").HasMaxLength(11).IsRequired();
        builder.Property(s => s.Phone).HasColumnName("phone").HasMaxLength(10).IsRequired();
        builder.Property(s => s.Email).HasColumnName("email").HasMaxLength(200).IsRequired();
        builder.Property(s => s.Status).HasColumnName("status").HasMaxLength(10).IsRequired();
        builder.Property(s => s.RejectReason).HasColumnName("reject_reason").HasMaxLength(200);
        builder.Property(s => s.Tickets).HasColumnName("tickets");
        builder.Property(s => s.FileId).HasColumnName("file_id");
        builder.Property(s => s.CreatedAt).HasColumnName("created_at");
        builder.Property(s => s.ReviewedAt).HasColumnName("reviewed_at");
        builder.Property(s => s.ReviewedById).HasColumnName("reviewed_by_id");

        builder.HasOne<EventData>()
            .WithMany()
            .HasForeignKey(s => s.EventId)
            .HasConstraintName("fk_invoice_submission_event")
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<StoredFileData>()
            .WithMany()
            .HasForeignKey(s => s.FileId)
            .HasConstraintName("fk_invoice_submission_file")
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(s => s.TrackingCode).IsUnique().HasDatabaseName("ux_invoice_submission_code");
        // Una factura rechazada (foto ilegible) puede volver a enviarse.
        builder.HasIndex(s => new { s.EventId, s.Ncf }).IsUnique()
            .HasFilter("status <> 'rejected'").HasDatabaseName("ux_invoice_submission_ncf");
        builder.HasIndex(s => new { s.EventId, s.Cedula, s.CreatedAt }).HasDatabaseName("ix_invoice_submission_person");
        builder.HasIndex(s => new { s.EventId, s.Status, s.CreatedAt }).HasDatabaseName("ix_invoice_submission_status");
        builder.HasIndex(s => s.FileId).HasDatabaseName("ix_invoice_submission_file");
    }
}
