using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sorteo360.Convocatorias.Core.Contacts;

namespace Sorteo360.Convocatorias.Infrastructure.Database.Configurations;

internal sealed class RegistrationSessionReservationConfiguration
    : IEntityTypeConfiguration<RegistrationSessionReservationData>
{
    public void Configure(EntityTypeBuilder<RegistrationSessionReservationData> builder)
    {
        builder.ToTable("registration_session_reservation", ConvocatoriasDbContext.SchemaName);

        builder.HasKey(r => r.Id);

        builder.Property(r => r.Id)
            .HasColumnName("id")
            .ValueGeneratedNever();

        builder.Property(r => r.AccountId)
            .HasColumnName("account_id")
            .HasDefaultValue(ICurrentAccount.DefaultAccountId)
            .IsRequired();

        builder.HasIndex(r => r.AccountId, "ix_registration_session_reservation_account_id");

        builder.Property(r => r.EventId)
            .HasColumnName("event_id")
            .IsRequired();

        builder.Property(r => r.SessionId)
            .HasColumnName("session_id")
            .IsRequired();

        builder.Property(r => r.RegistrationId)
            .HasColumnName("registration_id");

        builder.Property(r => r.AttendeeEmail)
            .HasColumnName("attendee_email");

        builder.Property(r => r.AttendeeName)
            .HasColumnName("attendee_name");

        builder.Property(r => r.ReservedAt)
            .HasColumnName("reserved_at")
            .IsRequired();

        builder.HasIndex(r => new { r.EventId, r.SessionId }, "ix_registration_session_reservation_event_session");
        builder.HasIndex(r => new { r.EventId, r.SessionId, r.RegistrationId }, "ux_session_reservation_event_session_reg")
            .IsUnique()
            .HasFilter("registration_id IS NOT NULL");
    }
}
