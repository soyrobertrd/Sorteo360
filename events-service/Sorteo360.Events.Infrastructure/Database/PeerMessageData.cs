using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class PeerMessageConfigData
{
    public Guid EventId { get; set; }
    public Guid AccountId { get; set; }
    public bool Enabled { get; set; }
    public string VisibilityMode { get; set; } = string.Empty;
    public bool AllowAnonymous { get; set; }
    public int MaxMessagesPerSender { get; set; }
    public int CooldownSeconds { get; set; }
    public int MaxLength { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public Guid UpdatedById { get; set; }
}

internal sealed class PeerMessageData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public Guid SenderParticipantId { get; set; }
    public Guid RecipientParticipantId { get; set; }
    public string Body { get; set; } = string.Empty;
    public bool IsAnonymous { get; set; }
    public string Visibility { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public bool Pinned { get; set; }
    public Guid? ModeratedById { get; set; }
    public DateTimeOffset? ModeratedAt { get; set; }
    /// <summary>Cuándo el destinatario reportó este mensaje privado; lo ve el organizador.</summary>
    public DateTimeOffset? ReportedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class PeerMessageConfigConfiguration : IEntityTypeConfiguration<PeerMessageConfigData>
{
    public void Configure(EntityTypeBuilder<PeerMessageConfigData> builder)
    {
        builder.ToTable("peer_message_config", "events", t =>
            t.HasCheckConstraint("ck_peer_message_config_mode", "visibility_mode IN ('public_wall', 'moderated_wall', 'private_only')"));
        builder.HasKey(c => c.EventId);
        builder.Property(c => c.EventId).HasColumnName("event_id").ValueGeneratedNever();
        builder.Property(c => c.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(c => c.Enabled).HasColumnName("enabled");
        builder.Property(c => c.VisibilityMode).HasColumnName("visibility_mode").HasMaxLength(24).IsRequired();
        builder.Property(c => c.AllowAnonymous).HasColumnName("allow_anonymous");
        builder.Property(c => c.MaxMessagesPerSender).HasColumnName("max_messages_per_sender");
        builder.Property(c => c.CooldownSeconds).HasColumnName("cooldown_seconds");
        builder.Property(c => c.MaxLength).HasColumnName("max_length");
        builder.Property(c => c.UpdatedAt).HasColumnName("updated_at");
        builder.Property(c => c.UpdatedById).HasColumnName("updated_by_id");
        builder.HasOne<EventData>().WithMany().HasForeignKey(c => c.EventId)
            .HasConstraintName("fk_peer_message_config_event").OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class PeerMessageConfiguration : IEntityTypeConfiguration<PeerMessageData>
{
    public void Configure(EntityTypeBuilder<PeerMessageData> builder)
    {
        builder.ToTable("peer_message", "events", t =>
        {
            t.HasCheckConstraint("ck_peer_message_visibility", "visibility IN ('public', 'private')");
            t.HasCheckConstraint("ck_peer_message_status", "status IN ('pending', 'approved', 'rejected')");
        });
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).HasColumnName("id");
        builder.Property(m => m.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(m => m.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(m => m.SenderParticipantId).HasColumnName("sender_participant_id").IsRequired();
        builder.Property(m => m.RecipientParticipantId).HasColumnName("recipient_participant_id").IsRequired();
        builder.Property(m => m.Body).HasColumnName("body").HasMaxLength(500).IsRequired();
        builder.Property(m => m.IsAnonymous).HasColumnName("is_anonymous");
        builder.Property(m => m.Visibility).HasColumnName("visibility").HasMaxLength(16).IsRequired();
        builder.Property(m => m.Status).HasColumnName("status").HasMaxLength(16).IsRequired();
        builder.Property(m => m.Pinned).HasColumnName("pinned");
        builder.Property(m => m.ModeratedById).HasColumnName("moderated_by_id");
        builder.Property(m => m.ModeratedAt).HasColumnName("moderated_at");
        builder.Property(m => m.ReportedAt).HasColumnName("reported_at");
        builder.Property(m => m.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.HasOne<EventData>().WithMany().HasForeignKey(m => m.EventId)
            .HasConstraintName("fk_peer_message_event").OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<RaffleParticipantData>().WithMany().HasForeignKey(m => m.SenderParticipantId)
            .HasConstraintName("fk_peer_message_sender").OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<RaffleParticipantData>().WithMany().HasForeignKey(m => m.RecipientParticipantId)
            .HasConstraintName("fk_peer_message_recipient").OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(m => new { m.EventId, m.Visibility, m.Status, m.CreatedAt }).HasDatabaseName("ix_peer_message_wall");
        builder.HasIndex(m => new { m.EventId, m.RecipientParticipantId, m.Status, m.CreatedAt }).HasDatabaseName("ix_peer_message_recipient");
        builder.HasIndex(m => new { m.EventId, m.SenderParticipantId, m.CreatedAt }).HasDatabaseName("ix_peer_message_sender_rate");
    }
}
