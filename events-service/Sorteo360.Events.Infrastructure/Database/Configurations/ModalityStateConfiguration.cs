using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class ModalityStateConfiguration : IEntityTypeConfiguration<ModalityStateData>
{
    public void Configure(EntityTypeBuilder<ModalityStateData> builder)
    {
        builder.ToTable("modality_state", "events");

        builder.HasKey(s => new { s.Kind, s.Key });
        builder.Property(s => s.Kind).HasColumnName("kind").HasMaxLength(40);
        builder.Property(s => s.Key).HasColumnName("key").HasMaxLength(200);
        builder.Property(s => s.State).HasColumnName("state").HasColumnType("jsonb").IsRequired();
        builder.Property(s => s.UpdatedAt).HasColumnName("updated_at").IsRequired();
    }
}
