using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sorteo360.Convocatorias.Core.Contacts;
using Sorteo360.Convocatorias.Core.Sessions;

namespace Sorteo360.Convocatorias.Infrastructure.Database.Configurations;

internal sealed class SessionQuotaConfiguration : IEntityTypeConfiguration<SessionQuotaData>
{
    public void Configure(EntityTypeBuilder<SessionQuotaData> builder)
    {
        builder.ToTable("session_quota", ConvocatoriasDbContext.SchemaName, t =>
        {
            t.HasCheckConstraint(
                "ck_session_quota_access_mode",
                "access_mode IN ('public', 'registered_only', 'checked_in_only')");
            t.HasCheckConstraint(
                "ck_session_quota_capacity",
                "capacity IS NULL OR capacity >= 0");
        });

        builder.HasKey(s => s.Id);

        builder.Property(s => s.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(s => s.AccountId)
            .HasColumnName("account_id")
            .HasDefaultValue(ICurrentAccount.DefaultAccountId)
            .IsRequired();

        builder.HasIndex(s => s.AccountId, "ix_session_quota_account_id");

        builder.Property(s => s.EventId)
            .HasColumnName("event_id")
            .IsRequired();

        builder.Property(s => s.SessionId)
            .HasColumnName("session_id")
            .IsRequired();

        builder.Property(s => s.Name)
            .HasColumnName("name")
            .IsRequired();

        builder.Property(s => s.Room)
            .HasColumnName("room");

        builder.Property(s => s.Capacity)
            .HasColumnName("capacity");

        builder.Property(s => s.AccessMode)
            .HasColumnName("access_mode")
            .HasDefaultValue(SessionAccessMode.Public)
            .IsRequired();

        builder.Property(s => s.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(s => s.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.HasAlternateKey(s => new { s.EventId, s.SessionId })
            .HasName("uq_session_quota_event_session");
    }
}
