using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sorteo360.Convocatorias.Core.Contacts;
using Sorteo360.Convocatorias.Core.Registrations;

namespace Sorteo360.Convocatorias.Infrastructure.Database.Configurations;

internal sealed class RegistrationFormSchemaConfiguration : IEntityTypeConfiguration<RegistrationFormSchemaData>
{
    public void Configure(EntityTypeBuilder<RegistrationFormSchemaData> builder)
    {
        builder.ToTable("registration_form_schema", ConvocatoriasDbContext.SchemaName);

        builder.HasKey(s => s.Id);

        builder.Property(s => s.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(s => s.AccountId)
            .HasColumnName("account_id")
            .HasDefaultValue(ICurrentAccount.DefaultAccountId)
            .IsRequired();

        builder.HasIndex(s => s.AccountId, "ix_registration_form_schema_account_id");

        builder.Property(s => s.EventId)
            .HasColumnName("event_id")
            .IsRequired();

        builder.Property(s => s.ParticipantType)
            .HasColumnName("participant_type")
            .HasDefaultValue(RegistrationFormValidator.DefaultParticipantType)
            .IsRequired();

        builder.Property(s => s.Version)
            .HasColumnName("version")
            .HasDefaultValue(1)
            .IsRequired();

        builder.Property(s => s.IsActive)
            .HasColumnName("is_active")
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(s => s.FieldsJson)
            .HasColumnName("fields_json")
            .HasColumnType("jsonb")
            .IsRequired();

        builder.Property(s => s.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(s => s.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.HasAlternateKey(s => new { s.AccountId, s.EventId, s.ParticipantType, s.Version })
            .HasName("uq_form_schema_event_type_version");
    }
}
