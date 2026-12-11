using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class PrizeWheelData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public Guid AccountId { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsOpen { get; set; }
    public string ParticipationMode { get; set; } = string.Empty;
    public int MaxAttemptsPerPerson { get; set; } = 1;
    public int QuotaStrong { get; set; }
    public int QuotaPromo { get; set; }
    public int QuotaRetry { get; set; }
    public int QuotaNone { get; set; }
    public int CurrentBatchNumber { get; set; } = 1;
    public string? TermsText { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

internal sealed class PrizeWheelSegmentData
{
    public Guid Id { get; set; }
    public Guid WheelId { get; set; }
    public int SortOrder { get; set; }
    public string Label { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public int InitialStock { get; set; }
    public int RemainingStock { get; set; }
    public string? Color { get; set; }
    public DateTimeOffset? AvailableFrom { get; set; }
    public DateTimeOffset? AvailableTo { get; set; }
}

internal sealed class PrizeWheelPlayerData
{
    public Guid Id { get; set; }
    public Guid WheelId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string PhoneNormalized { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string TurnCode { get; set; } = string.Empty;
    public bool ConsentAccepted { get; set; }
    public DateTimeOffset ConsentAcceptedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class PrizeWheelSpinData
{
    public Guid Id { get; set; }
    public Guid WheelId { get; set; }
    public int BatchNumber { get; set; }
    public Guid? SegmentId { get; set; }
    public string SegmentLabel { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string BatchSlotCategory { get; set; } = string.Empty;
    public string? PersonKey { get; set; }
    public string? PersonName { get; set; }
    public string? PersonIdentifier { get; set; }
    public Guid? ParticipantId { get; set; }
    public Guid? PlayerId { get; set; }
    public string? ClaimCode { get; set; }
    public bool Delivered { get; set; }
    public DateTimeOffset? DeliveredAt { get; set; }
    public Guid? DeliveredById { get; set; }
    public string? DeliveredByName { get; set; }
    public Guid? SpunById { get; set; }
    public DateTimeOffset SpunAt { get; set; }
    public Guid RequestId { get; set; }
}

internal sealed class PrizeWheelConfiguration : IEntityTypeConfiguration<PrizeWheelData>
{
    public void Configure(EntityTypeBuilder<PrizeWheelData> builder)
    {
        builder.ToTable("prize_wheel");
        builder.HasKey(w => w.Id);
        builder.Property(w => w.Id).HasColumnName("id");
        builder.Property(w => w.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(w => w.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(w => w.Name).HasColumnName("name").HasMaxLength(160).IsRequired();
        builder.Property(w => w.IsOpen).HasColumnName("is_open").IsRequired();
        builder.Property(w => w.ParticipationMode).HasColumnName("participation_mode").HasMaxLength(32).IsRequired();
        builder.Property(w => w.MaxAttemptsPerPerson).HasColumnName("max_attempts_per_person").IsRequired();
        builder.Property(w => w.QuotaStrong).HasColumnName("quota_strong").IsRequired();
        builder.Property(w => w.QuotaPromo).HasColumnName("quota_promo").IsRequired();
        builder.Property(w => w.QuotaRetry).HasColumnName("quota_retry").IsRequired();
        builder.Property(w => w.QuotaNone).HasColumnName("quota_none").IsRequired();
        builder.Property(w => w.CurrentBatchNumber).HasColumnName("current_batch_number").IsRequired();
        builder.Property(w => w.TermsText).HasColumnName("terms_text").HasMaxLength(2000);
        builder.Property(w => w.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(w => w.UpdatedAt).HasColumnName("updated_at").IsRequired();

        builder.HasIndex(w => w.EventId).HasDatabaseName("ix_prize_wheel_event_id");
        builder.HasIndex(w => w.AccountId).HasDatabaseName("ix_prize_wheel_account_id");

        builder.HasOne<EventData>()
            .WithMany()
            .HasForeignKey(w => w.EventId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class PrizeWheelSegmentConfiguration : IEntityTypeConfiguration<PrizeWheelSegmentData>
{
    public void Configure(EntityTypeBuilder<PrizeWheelSegmentData> builder)
    {
        builder.ToTable("prize_wheel_segment");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).HasColumnName("id");
        builder.Property(s => s.WheelId).HasColumnName("wheel_id").IsRequired();
        builder.Property(s => s.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(s => s.Label).HasColumnName("label").HasMaxLength(120).IsRequired();
        builder.Property(s => s.Category).HasColumnName("category").HasMaxLength(16).IsRequired();
        builder.Property(s => s.InitialStock).HasColumnName("initial_stock").IsRequired();
        builder.Property(s => s.RemainingStock).HasColumnName("remaining_stock").IsRequired();
        builder.Property(s => s.Color).HasColumnName("color").HasMaxLength(32);
        builder.Property(s => s.AvailableFrom).HasColumnName("available_from");
        builder.Property(s => s.AvailableTo).HasColumnName("available_to");

        builder.HasIndex(s => new { s.WheelId, s.SortOrder }).HasDatabaseName("ix_prize_wheel_segment_wheel_order");

        builder.HasOne<PrizeWheelData>()
            .WithMany()
            .HasForeignKey(s => s.WheelId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class PrizeWheelPlayerConfiguration : IEntityTypeConfiguration<PrizeWheelPlayerData>
{
    public void Configure(EntityTypeBuilder<PrizeWheelPlayerData> builder)
    {
        builder.ToTable("prize_wheel_player");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).HasColumnName("id");
        builder.Property(p => p.WheelId).HasColumnName("wheel_id").IsRequired();
        builder.Property(p => p.FullName).HasColumnName("full_name").HasMaxLength(160).IsRequired();
        builder.Property(p => p.Phone).HasColumnName("phone").HasMaxLength(40).IsRequired();
        builder.Property(p => p.PhoneNormalized).HasColumnName("phone_normalized").HasMaxLength(40).IsRequired();
        builder.Property(p => p.Email).HasColumnName("email").HasMaxLength(200);
        builder.Property(p => p.TurnCode).HasColumnName("turn_code").HasMaxLength(32).IsRequired();
        builder.Property(p => p.ConsentAccepted).HasColumnName("consent_accepted").IsRequired();
        builder.Property(p => p.ConsentAcceptedAt).HasColumnName("consent_accepted_at").IsRequired();
        builder.Property(p => p.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasIndex(p => new { p.WheelId, p.PhoneNormalized })
            .IsUnique()
            .HasDatabaseName("ux_prize_wheel_player_wheel_phone");

        builder.HasIndex(p => new { p.WheelId, p.TurnCode })
            .IsUnique()
            .HasDatabaseName("ux_prize_wheel_player_wheel_turn_code");

        builder.HasOne<PrizeWheelData>()
            .WithMany()
            .HasForeignKey(p => p.WheelId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class PrizeWheelSpinConfiguration : IEntityTypeConfiguration<PrizeWheelSpinData>
{
    public void Configure(EntityTypeBuilder<PrizeWheelSpinData> builder)
    {
        builder.ToTable("prize_wheel_spin");
        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).HasColumnName("id");
        builder.Property(s => s.WheelId).HasColumnName("wheel_id").IsRequired();
        builder.Property(s => s.BatchNumber).HasColumnName("batch_number").IsRequired();
        builder.Property(s => s.SegmentId).HasColumnName("segment_id");
        builder.Property(s => s.SegmentLabel).HasColumnName("segment_label").HasMaxLength(120).IsRequired();
        builder.Property(s => s.Category).HasColumnName("category").HasMaxLength(16).IsRequired();
        builder.Property(s => s.BatchSlotCategory).HasColumnName("batch_slot_category").HasMaxLength(16).IsRequired();
        builder.Property(s => s.PersonKey).HasColumnName("person_key").HasMaxLength(200);
        builder.Property(s => s.PersonName).HasColumnName("person_name").HasMaxLength(160);
        builder.Property(s => s.PersonIdentifier).HasColumnName("person_identifier").HasMaxLength(120);
        builder.Property(s => s.ParticipantId).HasColumnName("participant_id");
        builder.Property(s => s.PlayerId).HasColumnName("player_id");
        builder.Property(s => s.ClaimCode).HasColumnName("claim_code").HasMaxLength(32);
        builder.Property(s => s.Delivered).HasColumnName("delivered").IsRequired();
        builder.Property(s => s.DeliveredAt).HasColumnName("delivered_at");
        builder.Property(s => s.DeliveredById).HasColumnName("delivered_by_id");
        builder.Property(s => s.DeliveredByName).HasColumnName("delivered_by_name").HasMaxLength(160);
        builder.Property(s => s.SpunById).HasColumnName("spun_by_id");
        builder.Property(s => s.SpunAt).HasColumnName("spun_at").IsRequired();
        builder.Property(s => s.RequestId).HasColumnName("request_id").IsRequired();

        builder.HasIndex(s => new { s.WheelId, s.RequestId })
            .IsUnique()
            .HasDatabaseName("ux_prize_wheel_spin_wheel_request");

        builder.HasIndex(s => new { s.WheelId, s.BatchNumber })
            .HasDatabaseName("ix_prize_wheel_spin_wheel_batch");

        builder.HasIndex(s => new { s.WheelId, s.PersonKey })
            .HasDatabaseName("ix_prize_wheel_spin_wheel_person");

        builder.HasOne<PrizeWheelData>()
            .WithMany()
            .HasForeignKey(s => s.WheelId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<PrizeWheelSegmentData>()
            .WithMany()
            .HasForeignKey(s => s.SegmentId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
