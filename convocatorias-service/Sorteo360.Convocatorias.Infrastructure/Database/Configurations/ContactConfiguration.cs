using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Convocatorias.Infrastructure.Database.Configurations;

internal sealed class ContactConfiguration : IEntityTypeConfiguration<ContactData>
{
    public void Configure(EntityTypeBuilder<ContactData> builder)
    {
        builder.ToTable("contact", ConvocatoriasDbContext.SchemaName);

        builder.HasKey(c => c.Id);

        builder.Property(c => c.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(c => c.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(c => c.FirstName).HasColumnName("first_name").HasMaxLength(200).IsRequired();
        builder.Property(c => c.LastName).HasColumnName("last_name").HasMaxLength(200).IsRequired();
        builder.Property(c => c.Email).HasColumnName("email").HasMaxLength(320).IsRequired();
        builder.Property(c => c.Phone).HasColumnName("phone").HasMaxLength(50);
        builder.Property(c => c.Company).HasColumnName("company").HasMaxLength(200);
        builder.Property(c => c.DoNotInvite).HasColumnName("do_not_invite").IsRequired();
        builder.Property(c => c.OptedOutAt).HasColumnName("opted_out_at");
        builder.Property(c => c.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(c => c.UpdatedAt).HasColumnName("updated_at").IsRequired();

        builder.HasIndex(c => new { c.AccountId, c.Email }, "ux_contact_account_email").IsUnique();
    }
}
