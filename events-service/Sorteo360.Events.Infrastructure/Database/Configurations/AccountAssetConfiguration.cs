using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class AccountAssetConfiguration : IEntityTypeConfiguration<AccountAssetData>
{
    public void Configure(EntityTypeBuilder<AccountAssetData> builder)
    {
        builder.ToTable("account_asset", "events", t =>
            t.HasCheckConstraint("ck_account_asset_kind", "kind IN ('font', 'frame')"));

        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).HasColumnName("id");
        builder.Property(a => a.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(a => a.Kind).HasColumnName("kind").HasMaxLength(10).IsRequired();
        builder.Property(a => a.Name).HasColumnName("name").HasMaxLength(80).IsRequired();
        builder.Property(a => a.StoredFileId).HasColumnName("stored_file_id").IsRequired();
        builder.Property(a => a.ContentType).HasColumnName("content_type").HasMaxLength(100).IsRequired();
        builder.Property(a => a.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(a => a.DeletedAt).HasColumnName("deleted_at");

        builder.HasOne<AccountData>()
            .WithMany()
            .HasForeignKey(a => a.AccountId)
            .HasConstraintName("fk_account_asset_account")
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<StoredFileData>()
            .WithMany()
            .HasForeignKey(a => a.StoredFileId)
            .HasConstraintName("fk_account_asset_stored_file")
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(a => a.AccountId)
            .HasDatabaseName("ix_account_asset_account_id")
            .HasFilter("deleted_at IS NULL");
    }
}
