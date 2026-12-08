using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class EventDoorConfiguration : IEntityTypeConfiguration<EventDoorData>
{
    public void Configure(EntityTypeBuilder<EventDoorData> builder)
    {
        builder.ToTable("event_door", "events", t =>
            t.HasCheckConstraint("ck_event_door_audience", "audience IN ('all', 'participants', 'vendors')"));
        builder.HasKey(d => d.Id);
        builder.Property(d => d.Id).HasColumnName("id");
        builder.Property(d => d.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(d => d.Name).HasColumnName("name").HasMaxLength(60).IsRequired();
        builder.Property(d => d.Active).HasColumnName("active").IsRequired();
        builder.Property(d => d.SessionId).HasColumnName("session_id");
        builder.Property(d => d.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(d => d.Audience).HasColumnName("audience").HasMaxLength(20).HasDefaultValue("all").IsRequired();
        builder.HasOne<EventData>().WithMany().HasForeignKey(d => d.EventId)
            .HasConstraintName("fk_event_door_event").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(d => new { d.EventId, d.Name }).IsUnique().HasDatabaseName("ux_event_door_event_name");
    }
}

internal sealed class CheckInConfiguration : IEntityTypeConfiguration<CheckInData>
{
    public void Configure(EntityTypeBuilder<CheckInData> builder)
    {
        builder.ToTable("check_in", "events");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).HasColumnName("id");
        builder.Property(c => c.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(c => c.ParticipantId).HasColumnName("participant_id").IsRequired();
        builder.Property(c => c.DoorId).HasColumnName("door_id");
        builder.Property(c => c.SessionId).HasColumnName("session_id");
        builder.Property(c => c.Method).HasColumnName("method").HasMaxLength(20).IsRequired();
        builder.Property(c => c.CheckedInById).HasColumnName("checked_in_by_id").IsRequired();
        builder.Property(c => c.CheckedInByName).HasColumnName("checked_in_by_name").HasMaxLength(200);
        builder.Property(c => c.At).HasColumnName("at").IsRequired();
        builder.Property(c => c.UndoneAt).HasColumnName("undone_at");
        builder.HasOne<EventData>().WithMany().HasForeignKey(c => c.EventId)
            .HasConstraintName("fk_check_in_event").OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<RaffleParticipantData>().WithMany().HasForeignKey(c => c.ParticipantId)
            .HasConstraintName("fk_check_in_participant").OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<EventDoorData>().WithMany().HasForeignKey(c => c.DoorId)
            .HasConstraintName("fk_check_in_door").OnDelete(DeleteBehavior.SetNull);
        builder.HasIndex(c => new { c.EventId, c.ParticipantId }).HasDatabaseName("ix_check_in_event_participant");
    }
}
