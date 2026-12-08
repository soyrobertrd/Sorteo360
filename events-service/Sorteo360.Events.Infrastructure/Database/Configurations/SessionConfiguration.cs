using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class SessionConfiguration : IEntityTypeConfiguration<SessionData>
{
    public void Configure(EntityTypeBuilder<SessionData> builder)
    {
        builder.ToTable("event_session", "events", t =>
            t.HasCheckConstraint("ck_event_session_times", "ends_at > starts_at"));
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).HasColumnName("id");
        builder.Property(s => s.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(s => s.Name).HasColumnName("name").HasMaxLength(120).IsRequired();
        builder.Property(s => s.StartsAt).HasColumnName("starts_at").IsRequired();
        builder.Property(s => s.EndsAt).HasColumnName("ends_at").IsRequired();
        builder.Property(s => s.Location).HasColumnName("location").HasMaxLength(120);
        builder.Property(s => s.Capacity).HasColumnName("capacity");
        builder.Property(s => s.RequiresRegistration).HasColumnName("requires_registration").IsRequired();
        builder.Property(s => s.AllowsOverlap).HasColumnName("allows_overlap").IsRequired();
        builder.Property(s => s.PublicRegistration).HasColumnName("public_registration").IsRequired();
        builder.Property(s => s.CancelledAt).HasColumnName("cancelled_at");
        builder.Property(s => s.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.HasOne<EventData>().WithMany().HasForeignKey(s => s.EventId)
            .HasConstraintName("fk_event_session_event").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(s => s.EventId).HasDatabaseName("ix_event_session_event_id");
    }
}

internal sealed class SessionRegistrationConfiguration : IEntityTypeConfiguration<SessionRegistrationData>
{
    public void Configure(EntityTypeBuilder<SessionRegistrationData> builder)
    {
        builder.ToTable("session_registration", "events");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).HasColumnName("id");
        builder.Property(r => r.SessionId).HasColumnName("session_id").IsRequired();
        builder.Property(r => r.ParticipantId).HasColumnName("participant_id").IsRequired();
        builder.Property(r => r.Source).HasColumnName("source").HasMaxLength(20).IsRequired();
        builder.Property(r => r.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(r => r.CancelledAt).HasColumnName("cancelled_at");
        builder.HasOne<SessionData>().WithMany().HasForeignKey(r => r.SessionId)
            .HasConstraintName("fk_session_registration_session").OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<RaffleParticipantData>().WithMany().HasForeignKey(r => r.ParticipantId)
            .HasConstraintName("fk_session_registration_participant").OnDelete(DeleteBehavior.Cascade);
        // Una inscripción viva por persona y sesión.
        builder.HasIndex(r => new { r.SessionId, r.ParticipantId })
            .IsUnique()
            .HasFilter("cancelled_at IS NULL")
            .HasDatabaseName("ux_session_registration_live");
    }
}
