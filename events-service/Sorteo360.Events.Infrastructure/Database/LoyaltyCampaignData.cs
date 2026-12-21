using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class LoyaltyCampaignData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Status { get; set; } = "draft";
    public DateTimeOffset? StartsAt { get; set; }
    public DateTimeOffset? EndsAt { get; set; }
    public int ExpiryMonths { get; set; } = 12;
    public decimal EarnSpendUnit { get; set; } = 100.00m;
    public int EarnPointsPerUnit { get; set; } = 1;
    public string BonusStacking { get; set; } = "sum";
    public decimal PointValue { get; set; } = 1.00m;
    public int TicketCost { get; set; } = 1;
    public int? DailyCashierRedeemLimitPoints { get; set; }
    public int? DailyCashierRedeemMaxTxns { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

internal sealed class CampaignBonusRuleData
{
    public Guid Id { get; set; }
    public Guid CampaignId { get; set; }
    public Guid AccountId { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string MatchValue { get; set; } = string.Empty;
    public decimal? Multiplier { get; set; }
    public int? FixedPoints { get; set; }
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class CampaignBinTypeData
{
    public Guid Id { get; set; }
    public Guid CampaignId { get; set; }
    public Guid AccountId { get; set; }
    public string BinPrefix { get; set; } = string.Empty;
    public string CardType { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class LoyaltyMovementData
{
    public Guid Id { get; set; }
    public Guid CampaignId { get; set; }
    public Guid AccountId { get; set; }
    public string MemberKey { get; set; } = string.Empty;
    public string Kind { get; set; } = string.Empty;
    public int PointsDelta { get; set; }
    public int Remaining { get; set; }
    public string? Breakdown { get; set; }
    public string? Reference { get; set; }
    public string Description { get; set; } = string.Empty;
    public DateTimeOffset? ExpiresAt { get; set; }
    public DateTimeOffset? VoidedAt { get; set; }
    public string? VoidReason { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class CampaignPrizeData
{
    public Guid Id { get; set; }
    public Guid CampaignId { get; set; }
    public Guid AccountId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int PointsCost { get; set; }
    public int Stock { get; set; }
    public bool Active { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

internal sealed class LoyaltyCampaignConfiguration : IEntityTypeConfiguration<LoyaltyCampaignData>
{
    public void Configure(EntityTypeBuilder<LoyaltyCampaignData> builder)
    {
        builder.ToTable("campaign", "events", t =>
        {
            t.HasCheckConstraint("ck_campaign_status", "status IN ('draft', 'active', 'paused', 'closed')");
            t.HasCheckConstraint("ck_campaign_bonus_stacking", "bonus_stacking IN ('sum', 'max')");
            t.HasCheckConstraint("ck_campaign_expiry_months", "expiry_months > 0");
            t.HasCheckConstraint("ck_campaign_point_value", "point_value > 0");
            t.HasCheckConstraint("ck_campaign_earn_spend_unit", "earn_spend_unit > 0");
            t.HasCheckConstraint("ck_campaign_earn_points_per_unit", "earn_points_per_unit > 0");
            t.HasCheckConstraint("ck_campaign_ticket_cost", "ticket_cost > 0");
            t.HasCheckConstraint("ck_campaign_daily_cashier_limit_pts", "daily_cashier_redeem_limit_points IS NULL OR daily_cashier_redeem_limit_points > 0");
            t.HasCheckConstraint("ck_campaign_daily_cashier_max_txns", "daily_cashier_redeem_max_txns IS NULL OR daily_cashier_redeem_max_txns > 0");
        });

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(c => c.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(c => c.Name).HasColumnName("name").HasMaxLength(160).IsRequired();
        builder.Property(c => c.Status).HasColumnName("status").HasMaxLength(16).IsRequired();
        builder.Property(c => c.StartsAt).HasColumnName("starts_at");
        builder.Property(c => c.EndsAt).HasColumnName("ends_at");
        builder.Property(c => c.ExpiryMonths).HasColumnName("expiry_months").HasDefaultValue(12).IsRequired();
        builder.Property(c => c.EarnSpendUnit).HasColumnName("earn_spend_unit").HasPrecision(14, 2).HasDefaultValue(100.00m).IsRequired();
        builder.Property(c => c.EarnPointsPerUnit).HasColumnName("earn_points_per_unit").HasDefaultValue(1).IsRequired();
        builder.Property(c => c.BonusStacking).HasColumnName("bonus_stacking").HasMaxLength(8).HasDefaultValue("sum").IsRequired();
        builder.Property(c => c.PointValue).HasColumnName("point_value").HasPrecision(14, 4).HasDefaultValue(1.00m).IsRequired();
        builder.Property(c => c.TicketCost).HasColumnName("ticket_cost").HasDefaultValue(1).IsRequired();
        builder.Property(c => c.DailyCashierRedeemLimitPoints).HasColumnName("daily_cashier_redeem_limit_points");
        builder.Property(c => c.DailyCashierRedeemMaxTxns).HasColumnName("daily_cashier_redeem_max_txns");
        builder.Property(c => c.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(c => c.UpdatedAt).HasColumnName("updated_at").IsRequired();

        builder.HasIndex(c => new { c.AccountId, c.Status }).HasDatabaseName("ix_campaign_account_status");
    }
}

internal sealed class CampaignBonusRuleConfiguration : IEntityTypeConfiguration<CampaignBonusRuleData>
{
    public void Configure(EntityTypeBuilder<CampaignBonusRuleData> builder)
    {
        builder.ToTable("campaign_bonus_rule", "events", t =>
        {
            t.HasCheckConstraint("ck_campaign_bonus_rule_kind", "kind IN ('product', 'product_line', 'brand', 'card_type', 'payment_method')");
        });

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(r => r.CampaignId).HasColumnName("campaign_id").IsRequired();
        builder.Property(r => r.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(r => r.Kind).HasColumnName("kind").HasMaxLength(24).IsRequired();
        builder.Property(r => r.MatchValue).HasColumnName("match_value").HasMaxLength(120).IsRequired();
        builder.Property(r => r.Multiplier).HasColumnName("multiplier").HasPrecision(10, 4);
        builder.Property(r => r.FixedPoints).HasColumnName("fixed_points");
        builder.Property(r => r.Active).HasColumnName("active").HasDefaultValue(true).IsRequired();
        builder.Property(r => r.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasOne<LoyaltyCampaignData>().WithMany().HasForeignKey(r => r.CampaignId)
            .HasConstraintName("fk_campaign_bonus_rule_campaign").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(r => new { r.CampaignId, r.Kind, r.MatchValue }).HasDatabaseName("ix_campaign_bonus_rule_lookup");
    }
}

internal sealed class CampaignBinTypeConfiguration : IEntityTypeConfiguration<CampaignBinTypeData>
{
    public void Configure(EntityTypeBuilder<CampaignBinTypeData> builder)
    {
        builder.ToTable("campaign_bin_type", "events", t =>
        {
            t.HasCheckConstraint("ck_campaign_bin_type_length", "char_length(bin_prefix) BETWEEN 6 AND 8");
        });

        builder.HasKey(b => b.Id);
        builder.Property(b => b.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(b => b.CampaignId).HasColumnName("campaign_id").IsRequired();
        builder.Property(b => b.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(b => b.BinPrefix).HasColumnName("bin_prefix").HasMaxLength(8).IsRequired();
        builder.Property(b => b.CardType).HasColumnName("card_type").HasMaxLength(64).IsRequired();
        builder.Property(b => b.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasOne<LoyaltyCampaignData>().WithMany().HasForeignKey(b => b.CampaignId)
            .HasConstraintName("fk_campaign_bin_type_campaign").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(b => new { b.CampaignId, b.BinPrefix }).IsUnique().HasDatabaseName("ux_campaign_bin_type_prefix");
    }
}

internal sealed class LoyaltyMovementConfiguration : IEntityTypeConfiguration<LoyaltyMovementData>
{
    public void Configure(EntityTypeBuilder<LoyaltyMovementData> builder)
    {
        builder.ToTable("loyalty_movement", "events", t =>
        {
            t.HasCheckConstraint("ck_loyalty_movement_kind", "kind IN ('purchase', 'interaction', 'redeem_tickets', 'redeem_prize', 'redeem_cashier', 'adjustment', 'expiry')");
            t.HasCheckConstraint("ck_loyalty_movement_remaining", "remaining >= 0");
        });

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(m => m.CampaignId).HasColumnName("campaign_id").IsRequired();
        builder.Property(m => m.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(m => m.MemberKey).HasColumnName("member_key").HasMaxLength(160).IsRequired();
        builder.Property(m => m.Kind).HasColumnName("kind").HasMaxLength(24).IsRequired();
        builder.Property(m => m.PointsDelta).HasColumnName("points_delta").IsRequired();
        builder.Property(m => m.Remaining).HasColumnName("remaining").HasDefaultValue(0).IsRequired();
        builder.Property(m => m.Breakdown).HasColumnName("breakdown").HasColumnType("jsonb");
        builder.Property(m => m.Reference).HasColumnName("reference").HasMaxLength(160);
        builder.Property(m => m.Description).HasColumnName("description").HasMaxLength(240).IsRequired();
        builder.Property(m => m.ExpiresAt).HasColumnName("expires_at");
        builder.Property(m => m.VoidedAt).HasColumnName("voided_at");
        builder.Property(m => m.VoidReason).HasColumnName("void_reason").HasMaxLength(240);
        builder.Property(m => m.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasOne<LoyaltyCampaignData>().WithMany().HasForeignKey(m => m.CampaignId)
            .HasConstraintName("fk_loyalty_movement_campaign").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(m => new { m.CampaignId, m.Reference }).IsUnique()
            .HasFilter("reference IS NOT NULL")
            .HasDatabaseName("ux_loyalty_movement_campaign_reference");
        builder.HasIndex(m => new { m.CampaignId, m.MemberKey, m.ExpiresAt })
            .HasFilter("voided_at IS NULL AND remaining > 0")
            .HasDatabaseName("ix_loyalty_movement_fifo_lots");
    }
}

internal sealed class CampaignPrizeConfiguration : IEntityTypeConfiguration<CampaignPrizeData>
{
    public void Configure(EntityTypeBuilder<CampaignPrizeData> builder)
    {
        builder.ToTable("campaign_prize", "events", t =>
        {
            t.HasCheckConstraint("ck_campaign_prize_points_cost", "points_cost > 0");
            t.HasCheckConstraint("ck_campaign_prize_stock", "stock >= 0");
        });

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(p => p.CampaignId).HasColumnName("campaign_id").IsRequired();
        builder.Property(p => p.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(p => p.Name).HasColumnName("name").HasMaxLength(160).IsRequired();
        builder.Property(p => p.PointsCost).HasColumnName("points_cost").IsRequired();
        builder.Property(p => p.Stock).HasColumnName("stock").IsRequired();
        builder.Property(p => p.Active).HasColumnName("active").HasDefaultValue(true).IsRequired();
        builder.Property(p => p.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(p => p.UpdatedAt).HasColumnName("updated_at").IsRequired();

        builder.HasOne<LoyaltyCampaignData>().WithMany().HasForeignKey(p => p.CampaignId)
            .HasConstraintName("fk_campaign_prize_campaign").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(p => new { p.CampaignId, p.Active }).HasDatabaseName("ix_campaign_prize_active");
    }
}
