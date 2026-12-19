using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class EventDoorConfiguration : IEntityTypeConfiguration<EventDoorData>
{
    public void Configure(EntityTypeBuilder<EventDoorData> builder)
    {
        builder.ToTable("event_door", "events", t =>
        {
            t.HasCheckConstraint("ck_event_door_audience", "audience IN ('all', 'participants', 'vendors')");
            t.HasCheckConstraint("ck_event_door_capacity", "capacity IS NULL OR capacity > 0");
            t.HasCheckConstraint("ck_event_door_window", "opens_at IS NULL OR closes_at IS NULL OR opens_at < closes_at");
        });
        builder.HasKey(d => d.Id);
        builder.Property(d => d.Id).HasColumnName("id");
        builder.Property(d => d.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(d => d.Name).HasColumnName("name").HasMaxLength(60).IsRequired();
        builder.Property(d => d.Active).HasColumnName("active").IsRequired();
        builder.Property(d => d.SessionId).HasColumnName("session_id");
        builder.Property(d => d.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(d => d.Audience).HasColumnName("audience").HasMaxLength(20).HasDefaultValue("all").IsRequired();
        builder.Property(d => d.Capacity).HasColumnName("capacity");
        builder.Property(d => d.OpensAt).HasColumnName("opens_at");
        builder.Property(d => d.ClosesAt).HasColumnName("closes_at");
        builder.Property(d => d.AllowedTypes).HasColumnName("allowed_types");
        builder.HasOne<EventData>().WithMany().HasForeignKey(d => d.EventId)
            .HasConstraintName("fk_event_door_event").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(d => new { d.EventId, d.Name }).IsUnique().HasDatabaseName("ux_event_door_event_name");
    }
}

internal sealed class CheckInConfiguration : IEntityTypeConfiguration<CheckInData>
{
    public void Configure(EntityTypeBuilder<CheckInData> builder)
    {
        builder.ToTable("check_in", "events", t =>
            t.HasCheckConstraint("ck_check_in_direction", "direction IN ('in', 'out')"));
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).HasColumnName("id");
        builder.Property(c => c.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(c => c.ParticipantId).HasColumnName("participant_id").IsRequired();
        builder.Property(c => c.DoorId).HasColumnName("door_id");
        builder.Property(c => c.SessionId).HasColumnName("session_id");
        builder.Property(c => c.Method).HasColumnName("method").HasMaxLength(20).IsRequired();
        builder.Property(c => c.Direction).HasColumnName("direction").HasMaxLength(8).HasDefaultValue("in").IsRequired();
        builder.Property(c => c.CheckedInById).HasColumnName("checked_in_by_id").IsRequired();
        builder.Property(c => c.CheckedInByName).HasColumnName("checked_in_by_name").HasMaxLength(200);
        builder.Property(c => c.At).HasColumnName("at").IsRequired();
        builder.Property(c => c.CheckedOutAt).HasColumnName("checked_out_at");
        builder.Property(c => c.UndoneAt).HasColumnName("undone_at");
        builder.Property(c => c.IdempotencyKey).HasColumnName("idempotency_key").HasMaxLength(64);
        builder.HasOne<EventData>().WithMany().HasForeignKey(c => c.EventId)
            .HasConstraintName("fk_check_in_event").OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<RaffleParticipantData>().WithMany().HasForeignKey(c => c.ParticipantId)
            .HasConstraintName("fk_check_in_participant").OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<EventDoorData>().WithMany().HasForeignKey(c => c.DoorId)
            .HasConstraintName("fk_check_in_door").OnDelete(DeleteBehavior.SetNull);
        builder.HasIndex(c => new { c.EventId, c.ParticipantId }).HasDatabaseName("ix_check_in_event_participant");
        builder.HasIndex(c => new { c.EventId, c.IdempotencyKey })
            .IsUnique()
            .HasFilter("idempotency_key IS NOT NULL")
            .HasDatabaseName("ux_check_in_event_idempotency");
    }
}

internal sealed class DoorAssignmentConfiguration : IEntityTypeConfiguration<DoorAssignmentData>
{
    public void Configure(EntityTypeBuilder<DoorAssignmentData> builder)
    {
        builder.ToTable("door_assignment", "events", t =>
            t.HasCheckConstraint("ck_door_assignment_role", "role IN ('write', 'read')"));
        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).HasColumnName("id");
        builder.Property(a => a.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(a => a.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(a => a.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(a => a.DoorId).HasColumnName("door_id");
        builder.Property(a => a.Role).HasColumnName("role").HasMaxLength(20).IsRequired();
        builder.Property(a => a.ExpiresAt).HasColumnName("expires_at").IsRequired();
        builder.Property(a => a.RevokedAt).HasColumnName("revoked_at");
        builder.Property(a => a.CreatedById).HasColumnName("created_by_id").IsRequired();
        builder.Property(a => a.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.HasOne<EventData>().WithMany().HasForeignKey(a => a.EventId)
            .HasConstraintName("fk_door_assignment_event").OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<EventDoorData>().WithMany().HasForeignKey(a => a.DoorId)
            .HasConstraintName("fk_door_assignment_door").OnDelete(DeleteBehavior.SetNull);
        builder.HasIndex(a => new { a.EventId, a.UserId, a.DoorId })
            .IsUnique()
            .HasFilter("revoked_at IS NULL")
            .HasDatabaseName("ux_door_assignment_active");
    }
}
