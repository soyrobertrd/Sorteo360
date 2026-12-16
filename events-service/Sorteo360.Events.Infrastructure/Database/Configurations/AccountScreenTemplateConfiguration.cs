using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class AccountScreenTemplateConfiguration : IEntityTypeConfiguration<AccountScreenTemplateData>
{
    public void Configure(EntityTypeBuilder<AccountScreenTemplateData> builder)
    {
        builder.ToTable("account_screen_template", "events");

        builder.HasKey(t => t.AccountId);
        builder.Property(t => t.AccountId).HasColumnName("account_id");
        builder.Property(t => t.Template).HasColumnName("template").HasColumnType("jsonb").IsRequired();
        builder.Property(t => t.UpdatedAt).HasColumnName("updated_at").IsRequired();

        builder.HasOne<AccountData>()
            .WithMany()
            .HasForeignKey(t => t.AccountId)
            .HasConstraintName("fk_account_screen_template_account")
            .OnDelete(DeleteBehavior.Cascade);
    }
}
