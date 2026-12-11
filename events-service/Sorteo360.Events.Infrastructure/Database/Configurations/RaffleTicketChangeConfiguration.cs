using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class RaffleTicketChangeConfiguration : IEntityTypeConfiguration<RaffleTicketChangeData>
{
    public void Configure(EntityTypeBuilder<RaffleTicketChangeData> builder)
    {
        builder.ToTable("raffle_ticket_change", "events");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).HasColumnName("id");
        builder.Property(c => c.EventId).HasColumnName("event_id");
        builder.Property(c => c.IdentityKey).HasColumnName("identity_key").HasMaxLength(330).IsRequired();
        builder.Property(c => c.FullName).HasColumnName("full_name").HasMaxLength(200).IsRequired();
        builder.Property(c => c.PreviousTickets).HasColumnName("previous_tickets");
        builder.Property(c => c.NewTickets).HasColumnName("new_tickets");
        builder.Property(c => c.ChangedById).HasColumnName("changed_by_id");
        builder.Property(c => c.ChangedByName).HasColumnName("changed_by_name").HasMaxLength(200);
        builder.Property(c => c.Source).HasColumnName("source").HasMaxLength(30).IsRequired();
        builder.Property(c => c.ChangedAt).HasColumnName("changed_at");

        builder.HasOne<EventData>()
            .WithMany()
            .HasForeignKey(c => c.EventId)
            .HasConstraintName("fk_raffle_ticket_change_event")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(c => new { c.EventId, c.ChangedAt })
            .HasDatabaseName("ix_raffle_ticket_change_event_changed_at");
    }
}
