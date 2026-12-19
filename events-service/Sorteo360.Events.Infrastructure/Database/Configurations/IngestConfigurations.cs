using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database.Configurations;

internal sealed class IdempotencyKeyConfiguration : IEntityTypeConfiguration<IdempotencyKeyData>
{
    public void Configure(EntityTypeBuilder<IdempotencyKeyData> builder)
    {
        builder.ToTable("idempotency_key", "events");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.AccountId).HasColumnName("account_id");
        builder.Property(x => x.EventId).HasColumnName("event_id");
        builder.Property(x => x.Scope).HasColumnName("scope").HasMaxLength(40).IsRequired();
        builder.Property(x => x.KeyHash).HasColumnName("key_hash").HasMaxLength(64).IsRequired();
        builder.Property(x => x.RequestHash).HasColumnName("request_hash").HasMaxLength(64).IsRequired();
        builder.Property(x => x.StatusCode).HasColumnName("status_code");
        builder.Property(x => x.ResponseJson).HasColumnName("response_json").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at");
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at");

        builder.HasIndex(x => new { x.AccountId, x.EventId, x.Scope, x.KeyHash })
            .IsUnique()
            .HasDatabaseName("ux_idempotency_key_scope");
        builder.HasIndex(x => x.ExpiresAt)
            .HasDatabaseName("ix_idempotency_key_expires");
    }
}

internal sealed class CheckInIngestQueueConfiguration : IEntityTypeConfiguration<CheckInIngestQueueData>
{
    public void Configure(EntityTypeBuilder<CheckInIngestQueueData> builder)
    {
        builder.ToTable("checkin_ingest_queue", "events");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.AccountId).HasColumnName("account_id");
        builder.Property(x => x.EventId).HasColumnName("event_id");
        builder.Property(x => x.Operation).HasColumnName("operation").HasMaxLength(32).IsRequired();
        builder.Property(x => x.Source).HasColumnName("source").HasMaxLength(32).IsRequired();
        builder.Property(x => x.IdempotencyKeyHash).HasColumnName("idempotency_key_hash").HasMaxLength(64);
        builder.Property(x => x.PayloadJson).HasColumnName("payload_json").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasMaxLength(24).IsRequired();
        builder.Property(x => x.Attempts).HasColumnName("attempts");
        builder.Property(x => x.MaxAttempts).HasColumnName("max_attempts");
        builder.Property(x => x.NextAttemptAt).HasColumnName("next_attempt_at");
        builder.Property(x => x.LastErrorCode).HasColumnName("last_error_code").HasMaxLength(80);
        builder.Property(x => x.LastErrorDetail).HasColumnName("last_error_detail").HasMaxLength(1000);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at");
        builder.Property(x => x.ProcessedAt).HasColumnName("processed_at");

        builder.HasIndex(x => new { x.Status, x.NextAttemptAt })
            .HasFilter("status = 'pending'")
            .HasDatabaseName("ix_checkin_ingest_queue_pending");
        builder.HasIndex(x => new { x.EventId, x.Status })
            .HasDatabaseName("ix_checkin_ingest_queue_event");
    }
}

internal sealed class IngestErrorLogConfiguration : IEntityTypeConfiguration<IngestErrorLogData>
{
    public void Configure(EntityTypeBuilder<IngestErrorLogData> builder)
    {
        builder.ToTable("ingest_error_log", "events");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.AccountId).HasColumnName("account_id");
        builder.Property(x => x.EventId).HasColumnName("event_id");
        builder.Property(x => x.Stage).HasColumnName("stage").HasMaxLength(32).IsRequired();
        builder.Property(x => x.Source).HasColumnName("source").HasMaxLength(32).IsRequired();
        builder.Property(x => x.IdentifierMasked).HasColumnName("identifier_masked").HasMaxLength(160).IsRequired();
        builder.Property(x => x.ErrorCode).HasColumnName("error_code").HasMaxLength(80).IsRequired();
        builder.Property(x => x.ErrorMessage).HasColumnName("error_message").HasMaxLength(1000).IsRequired();
        builder.Property(x => x.QueueItemId).HasColumnName("queue_item_id");
        builder.Property(x => x.Retryable).HasColumnName("retryable");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at");
        builder.Property(x => x.ResolvedAt).HasColumnName("resolved_at");

        builder.HasIndex(x => new { x.EventId, x.Stage, x.ResolvedAt, x.CreatedAt })
            .HasDatabaseName("ix_ingest_error_log_event_stage");
    }
}
