using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class VendorConfiguration : IEntityTypeConfiguration<VendorData>
{
    public void Configure(EntityTypeBuilder<VendorData> b)
    {
        b.ToTable("event_vendor", "events", t =>
            t.HasCheckConstraint("ck_event_vendor_status", "status IN ('invited', 'submitted', 'approved', 'rejected')"));
        b.HasKey(v => v.Id);
        b.Property(v => v.Id).HasColumnName("id");
        b.Property(v => v.EventId).HasColumnName("event_id");
        b.Property(v => v.Name).HasColumnName("name").HasMaxLength(120).IsRequired();
        b.Property(v => v.TaxId).HasColumnName("tax_id").HasMaxLength(30);
        b.Property(v => v.ServiceType).HasColumnName("service_type").HasMaxLength(60);
        b.Property(v => v.ContactName).HasColumnName("contact_name").HasMaxLength(120);
        b.Property(v => v.ContactPhone).HasColumnName("contact_phone").HasMaxLength(30);
        b.Property(v => v.ContactEmail).HasColumnName("contact_email").HasMaxLength(200);
        b.Property(v => v.Notes).HasColumnName("notes").HasMaxLength(500);
        b.Property(v => v.Status).HasColumnName("status").HasMaxLength(20).IsRequired();
        b.Property(v => v.MaxStaff).HasColumnName("max_staff");
        b.Property(v => v.RegistrationDeadline).HasColumnName("registration_deadline");
        b.Property(v => v.PortalTokenHash).HasColumnName("portal_token_hash").HasMaxLength(64).IsRequired();
        b.Property(v => v.PortalTokenExpiresAt).HasColumnName("portal_token_expires_at");
        b.Property(v => v.WindowIds).HasColumnName("window_ids").HasDefaultValueSql("'{}'::uuid[]").IsRequired();
        b.Property(v => v.CreatedAt).HasColumnName("created_at");
        b.HasOne<EventData>().WithMany().HasForeignKey(v => v.EventId)
            .HasConstraintName("fk_event_vendor_event").OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(v => v.EventId).HasDatabaseName("ix_event_vendor_event");
        b.HasIndex(v => v.PortalTokenHash).IsUnique().HasDatabaseName("ux_event_vendor_token");
    }
}

internal sealed class VendorStaffConfiguration : IEntityTypeConfiguration<VendorStaffData>
{
    public void Configure(EntityTypeBuilder<VendorStaffData> b)
    {
        b.ToTable("vendor_staff", "events", t =>
            t.HasCheckConstraint("ck_vendor_staff_status", "status IN ('pending', 'approved', 'rejected', 'revoked')"));
        b.HasKey(s => s.Id);
        b.Property(s => s.Id).HasColumnName("id");
        b.Property(s => s.VendorId).HasColumnName("vendor_id");
        b.Property(s => s.EventId).HasColumnName("event_id");
        b.Property(s => s.FullName).HasColumnName("full_name").HasMaxLength(120).IsRequired();
        b.Property(s => s.IdNumber).HasColumnName("id_number").HasMaxLength(30);
        b.Property(s => s.IdNormalized).HasColumnName("id_normalized").HasMaxLength(30);
        b.Property(s => s.Position).HasColumnName("position").HasMaxLength(60);
        b.Property(s => s.Phone).HasColumnName("phone").HasMaxLength(30);
        b.Property(s => s.Plate).HasColumnName("plate").HasMaxLength(15);
        b.Property(s => s.Status).HasColumnName("status").HasMaxLength(20).IsRequired();
        b.Property(s => s.CredentialCode).HasColumnName("credential_code").HasMaxLength(20).IsRequired();
        b.Property(s => s.WindowIds).HasColumnName("window_ids");
        b.Property(s => s.Note).HasColumnName("note").HasMaxLength(300);
        b.Property(s => s.PhotoFileId).HasColumnName("photo_file_id");
        b.HasOne<StoredFileData>().WithMany().HasForeignKey(s => s.PhotoFileId)
            .HasConstraintName("fk_vendor_staff_photo").OnDelete(DeleteBehavior.Restrict);
        b.Property(s => s.CreatedAt).HasColumnName("created_at");
        b.Property(s => s.PurgedAt).HasColumnName("purged_at");
        b.HasOne<VendorData>().WithMany().HasForeignKey(s => s.VendorId)
            .HasConstraintName("fk_vendor_staff_vendor").OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(s => s.CredentialCode).IsUnique().HasDatabaseName("ux_vendor_staff_credential");
        b.HasIndex(s => new { s.EventId, s.IdNormalized }).HasDatabaseName("ix_vendor_staff_event_id");
        b.HasIndex(s => s.VendorId).HasDatabaseName("ix_vendor_staff_vendor");
    }
}

internal sealed class VendorDocumentConfiguration : IEntityTypeConfiguration<VendorDocumentData>
{
    public void Configure(EntityTypeBuilder<VendorDocumentData> b)
    {
        b.ToTable("vendor_document", "events");
        b.HasKey(d => d.Id);
        b.Property(d => d.Id).HasColumnName("id");
        b.Property(d => d.VendorId).HasColumnName("vendor_id");
        b.Property(d => d.Name).HasColumnName("name").HasMaxLength(120).IsRequired();
        b.Property(d => d.ExpiresOn).HasColumnName("expires_on");
        b.Property(d => d.StoredFileId).HasColumnName("stored_file_id");
        b.Property(d => d.CreatedAt).HasColumnName("created_at");
        b.HasOne<VendorData>().WithMany().HasForeignKey(d => d.VendorId)
            .HasConstraintName("fk_vendor_document_vendor").OnDelete(DeleteBehavior.Cascade);
        b.HasOne<StoredFileData>().WithMany().HasForeignKey(d => d.StoredFileId)
            .HasConstraintName("fk_vendor_document_stored_file").OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(d => d.VendorId).HasDatabaseName("ix_vendor_document_vendor");
    }
}

internal sealed class VendorWindowConfiguration : IEntityTypeConfiguration<VendorWindowData>
{
    public void Configure(EntityTypeBuilder<VendorWindowData> b)
    {
        b.ToTable("vendor_access_window", "events");
        b.HasKey(w => w.Id);
        b.Property(w => w.Id).HasColumnName("id");
        b.Property(w => w.EventId).HasColumnName("event_id");
        b.Property(w => w.Name).HasColumnName("name").HasMaxLength(60).IsRequired();
        b.Property(w => w.StartsAt).HasColumnName("starts_at");
        b.Property(w => w.EndsAt).HasColumnName("ends_at");
        b.Property(w => w.DoorIds).HasColumnName("door_ids").HasDefaultValueSql("'{}'::uuid[]").IsRequired();
        b.HasOne<EventData>().WithMany().HasForeignKey(w => w.EventId)
            .HasConstraintName("fk_vendor_access_window_event").OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(w => w.EventId).HasDatabaseName("ix_vendor_access_window_event");
    }
}

internal sealed class VendorAccessLogConfiguration : IEntityTypeConfiguration<VendorAccessLogData>
{
    public void Configure(EntityTypeBuilder<VendorAccessLogData> b)
    {
        b.ToTable("vendor_access_log", "events", t =>
        {
            t.HasCheckConstraint("ck_vendor_access_log_direction", "direction IN ('in', 'out')");
            t.HasCheckConstraint("ck_vendor_access_log_result",
                "result IN ('allowed', 'denied_window', 'denied_door', 'denied_status', 'override')");
        });
        b.HasKey(l => l.Id);
        b.Property(l => l.Id).HasColumnName("id");
        b.Property(l => l.EventId).HasColumnName("event_id");
        b.Property(l => l.StaffId).HasColumnName("staff_id");
        b.Property(l => l.VendorId).HasColumnName("vendor_id");
        b.Property(l => l.DoorId).HasColumnName("door_id");
        b.Property(l => l.DoorName).HasColumnName("door_name").HasMaxLength(60);
        b.Property(l => l.Direction).HasColumnName("direction").HasMaxLength(3).IsRequired();
        b.Property(l => l.At).HasColumnName("at");
        b.Property(l => l.ById).HasColumnName("by_id");
        b.Property(l => l.ByName).HasColumnName("by_name").HasMaxLength(200);
        b.Property(l => l.Result).HasColumnName("result").HasMaxLength(20).IsRequired();
        b.Property(l => l.Note).HasColumnName("note").HasMaxLength(300);
        b.HasOne<VendorStaffData>().WithMany().HasForeignKey(l => l.StaffId)
            .HasConstraintName("fk_vendor_access_log_staff").OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(l => new { l.EventId, l.At }).HasDatabaseName("ix_vendor_access_log_event_at");
        b.HasIndex(l => new { l.StaffId, l.At }).HasDatabaseName("ix_vendor_access_log_staff_at");
    }
}
