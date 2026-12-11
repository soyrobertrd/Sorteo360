using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class ApiKeyConfiguration : IEntityTypeConfiguration<ApiKeyData>
{
    public void Configure(EntityTypeBuilder<ApiKeyData> builder)
    {
        builder.ToTable("api_key", "events");
        builder.HasKey(k => k.Id);
        builder.Property(k => k.Id).HasColumnName("id");
        builder.Property(k => k.AccountId).HasColumnName("account_id");
        builder.Property(k => k.Name).HasColumnName("name").HasMaxLength(100).IsRequired();
        builder.Property(k => k.Prefix).HasColumnName("prefix").HasMaxLength(16).IsRequired();
        builder.Property(k => k.KeyHash).HasColumnName("key_hash").HasMaxLength(64).IsRequired();
        builder.Property(k => k.EncryptedSigningSecret).HasColumnName("signing_secret_encrypted").HasMaxLength(256).IsRequired();
        builder.Property(k => k.CreatedAt).HasColumnName("created_at");
        builder.Property(k => k.CreatedById).HasColumnName("created_by_id");
        builder.Property(k => k.LastUsedAt).HasColumnName("last_used_at");
        builder.Property(k => k.RevokedAt).HasColumnName("revoked_at");

        builder.HasIndex(k => k.Prefix).IsUnique().HasDatabaseName("ux_api_key_prefix");
        builder.HasIndex(k => k.AccountId).HasDatabaseName("ix_api_key_account");
    }
}
