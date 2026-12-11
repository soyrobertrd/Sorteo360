using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class EntryRuleConfiguration : IEntityTypeConfiguration<EntryRuleData>
{
    public void Configure(EntityTypeBuilder<EntryRuleData> builder)
    {
        builder.ToTable("entry_rule", "events");
        builder.HasKey(r => r.EventId);
        builder.Property(r => r.EventId).HasColumnName("event_id");
        builder.Property(r => r.AmountPerTicket).HasColumnName("amount_per_ticket").HasPrecision(14, 2);
        builder.Property(r => r.PointsPerTicket).HasColumnName("points_per_ticket");
        builder.Property(r => r.MaxTicketsPerEntry).HasColumnName("max_tickets_per_entry");
        builder.Property(r => r.MaxTicketsPerPerson).HasColumnName("max_tickets_per_person");
        builder.Property(r => r.UpdatedAt).HasColumnName("updated_at");
        builder.Property(r => r.UpdatedById).HasColumnName("updated_by_id");

        builder.HasOne<EventData>()
            .WithOne()
            .HasForeignKey<EntryRuleData>(r => r.EventId)
            .HasConstraintName("fk_entry_rule_event")
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class RaffleEntryConfiguration : IEntityTypeConfiguration<RaffleEntryData>
{
    public void Configure(EntityTypeBuilder<RaffleEntryData> builder)
    {
        builder.ToTable("raffle_entry", "events");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasColumnName("id");
        builder.Property(e => e.EventId).HasColumnName("event_id");
        builder.Property(e => e.ParticipantId).HasColumnName("participant_id");
        builder.Property(e => e.Reference).HasColumnName("reference").HasMaxLength(100).IsRequired();
        builder.Property(e => e.IdentityKey).HasColumnName("identity_key").HasMaxLength(330).IsRequired();
        builder.Property(e => e.Amount).HasColumnName("amount").HasPrecision(14, 2);
        builder.Property(e => e.Points).HasColumnName("points");
        builder.Property(e => e.Tickets).HasColumnName("tickets");
        builder.Property(e => e.Capped).HasColumnName("capped");
        builder.Property(e => e.ApiKeyId).HasColumnName("api_key_id");
        builder.Property(e => e.CreatedAt).HasColumnName("created_at");
        builder.Property(e => e.VoidedAt).HasColumnName("voided_at");
        builder.Property(e => e.VoidReason).HasColumnName("void_reason").HasMaxLength(200);

        builder.HasOne<EventData>()
            .WithMany()
            .HasForeignKey(e => e.EventId)
            .HasConstraintName("fk_raffle_entry_event")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(e => new { e.EventId, e.Reference }).IsUnique().HasDatabaseName("ux_raffle_entry_event_reference");
        builder.HasIndex(e => new { e.EventId, e.CreatedAt }).HasDatabaseName("ix_raffle_entry_event_created_at");
        builder.HasIndex(e => e.ParticipantId).HasDatabaseName("ix_raffle_entry_participant");
    }
}
