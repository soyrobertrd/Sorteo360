using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class ConnectorConfiguration : IEntityTypeConfiguration<ConnectorData>
{
    public void Configure(EntityTypeBuilder<ConnectorData> builder)
    {
        builder.ToTable("event_connector", "events", t =>
            t.HasCheckConstraint("ck_event_connector_kind", "kind IN ('lookup', 'roster_url')"));
        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).HasColumnName("id");
        builder.Property(c => c.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(c => c.Kind).HasColumnName("kind").HasMaxLength(20).IsRequired();
        builder.Property(c => c.UrlTemplate).HasColumnName("url_template").HasMaxLength(500).IsRequired();
        builder.Property(c => c.AuthType).HasColumnName("auth_type").HasMaxLength(20).IsRequired();
        builder.Property(c => c.AuthHeaderName).HasColumnName("auth_header_name").HasMaxLength(100);
        builder.Property(c => c.SecretEncrypted).HasColumnName("secret_encrypted").HasMaxLength(2000);
        builder.Property(c => c.MappingJson).HasColumnName("mapping").HasColumnType("jsonb").IsRequired();
        builder.Property(c => c.IntervalMinutes).HasColumnName("interval_minutes");
        builder.Property(c => c.LastSyncAt).HasColumnName("last_sync_at");
        builder.Property(c => c.LastStatus).HasColumnName("last_status").HasMaxLength(300);
        builder.Property(c => c.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.HasOne<EventData>().WithMany().HasForeignKey(c => c.EventId)
            .HasConstraintName("fk_event_connector_event").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(c => new { c.EventId, c.Kind }).IsUnique().HasDatabaseName("ux_event_connector_event_kind");
    }
}
