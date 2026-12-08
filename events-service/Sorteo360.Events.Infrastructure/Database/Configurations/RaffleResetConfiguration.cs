using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class RaffleResetConfiguration : IEntityTypeConfiguration<RaffleResetData>
{
    public void Configure(EntityTypeBuilder<RaffleResetData> builder)
    {
        builder.ToTable("raffle_reset", "events", t =>
        {
            t.HasCheckConstraint("ck_raffle_reset_draws_cleared", "draws_cleared >= 0");
        });

        builder.HasKey(r => r.Id);

        builder.Property(r => r.Id)
            .HasColumnName("id");

        builder.Property(r => r.RaffleId)
            .HasColumnName("raffle_id")
            .IsRequired();

        builder.Property(r => r.ResetAt)
            .HasColumnName("reset_at")
            .IsRequired();

        builder.Property(r => r.ResetById)
            .HasColumnName("reset_by_id")
            .IsRequired();

        builder.Property(r => r.DrawsCleared)
            .HasColumnName("draws_cleared")
            .IsRequired();

        builder.Property(r => r.KeptExclusions)
            .HasColumnName("kept_exclusions")
            .IsRequired();

        builder.HasOne<RaffleData>()
            .WithMany()
            .HasForeignKey(r => r.RaffleId)
            .HasConstraintName("fk_raffle_reset_raffle")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(r => new { r.RaffleId, r.ResetAt })
            .HasDatabaseName("ix_raffle_reset_raffle_id_reset_at");
    }
}
