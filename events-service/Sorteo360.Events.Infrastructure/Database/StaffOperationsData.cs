using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class StaffShiftData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public Guid? DoorId { get; set; }
    public string RoleTitle { get; set; } = string.Empty;
    public string LocationLabel { get; set; } = string.Empty;
    public Guid? AssigneeUserId { get; set; }
    public string AssigneeName { get; set; } = string.Empty;
    public string? AssigneeContact { get; set; }
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
    public string Status { get; set; } = "scheduled";
    public string? Notes { get; set; }
    public Guid CreatedById { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public List<StaffShiftTaskData> Tasks { get; set; } = [];
}

internal sealed class StaffShiftTaskData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public Guid ShiftId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Details { get; set; }
    public int SortOrder { get; set; }
    public bool IsCompleted { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public string? CompletedByName { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public StaffShiftData Shift { get; set; } = null!;
}

internal sealed class TeamShareLinkData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public Guid? DoorId { get; set; }
    public Guid? ShiftId { get; set; }
    public string Label { get; set; } = string.Empty;
    public string Scope { get; set; } = string.Empty;
    public string TokenHash { get; set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    public Guid? RevokedById { get; set; }
    public DateTimeOffset? LastUsedAt { get; set; }
    public long UseCount { get; set; }
    public Guid CreatedById { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

internal sealed class StaffShiftConfiguration : IEntityTypeConfiguration<StaffShiftData>
{
    public void Configure(EntityTypeBuilder<StaffShiftData> builder)
    {
        builder.ToTable("staff_shift", "events", t =>
        {
            t.HasCheckConstraint("ck_staff_shift_time", "ends_at > starts_at");
            t.HasCheckConstraint("ck_staff_shift_status", "status IN ('scheduled', 'active', 'completed', 'cancelled')");
        });

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).HasColumnName("id");
        builder.Property(s => s.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(s => s.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(s => s.DoorId).HasColumnName("door_id");
        builder.Property(s => s.RoleTitle).HasColumnName("role_title").HasMaxLength(80).IsRequired();
        builder.Property(s => s.LocationLabel).HasColumnName("location_label").HasMaxLength(120).IsRequired();
        builder.Property(s => s.AssigneeUserId).HasColumnName("assignee_user_id");
        builder.Property(s => s.AssigneeName).HasColumnName("assignee_name").HasMaxLength(120).IsRequired();
        builder.Property(s => s.AssigneeContact).HasColumnName("assignee_contact").HasMaxLength(160);
        builder.Property(s => s.StartsAt).HasColumnName("starts_at").IsRequired();
        builder.Property(s => s.EndsAt).HasColumnName("ends_at").IsRequired();
        builder.Property(s => s.Status).HasColumnName("status").HasMaxLength(20).HasDefaultValue("scheduled").IsRequired();
        builder.Property(s => s.Notes).HasColumnName("notes");
        builder.Property(s => s.CreatedById).HasColumnName("created_by_id").IsRequired();
        builder.Property(s => s.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(s => s.UpdatedAt).HasColumnName("updated_at").IsRequired();

        builder.HasOne<EventDoorData>()
            .WithMany()
            .HasForeignKey(s => s.DoorId)
            .HasConstraintName("fk_staff_shift_door")
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(s => new { s.AccountId, s.EventId, s.StartsAt, s.EndsAt })
            .HasDatabaseName("ix_staff_shift_event_time");

        builder.HasIndex(s => new { s.AccountId, s.DoorId, s.Status })
            .HasFilter("door_id IS NOT NULL")
            .HasDatabaseName("ix_staff_shift_door_status");
    }
}

internal sealed class StaffShiftTaskConfiguration : IEntityTypeConfiguration<StaffShiftTaskData>
{
    public void Configure(EntityTypeBuilder<StaffShiftTaskData> builder)
    {
        builder.ToTable("staff_shift_task", "events", t =>
            t.HasCheckConstraint(
                "ck_staff_shift_task_completion",
                "(is_completed = false AND completed_at IS NULL) OR (is_completed = true AND completed_at IS NOT NULL)"));

        builder.HasKey(t => t.Id);
        builder.Property(t => t.Id).HasColumnName("id");
        builder.Property(t => t.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(t => t.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(t => t.ShiftId).HasColumnName("shift_id").IsRequired();
        builder.Property(t => t.Title).HasColumnName("title").HasMaxLength(160).IsRequired();
        builder.Property(t => t.Details).HasColumnName("details").HasMaxLength(500);
        builder.Property(t => t.SortOrder).HasColumnName("sort_order").HasDefaultValue(0).IsRequired();
        builder.Property(t => t.IsCompleted).HasColumnName("is_completed").HasDefaultValue(false).IsRequired();
        builder.Property(t => t.CompletedAt).HasColumnName("completed_at");
        builder.Property(t => t.CompletedByName).HasColumnName("completed_by_name").HasMaxLength(120);
        builder.Property(t => t.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(t => t.UpdatedAt).HasColumnName("updated_at").IsRequired();

        builder.HasOne(t => t.Shift)
            .WithMany(s => s.Tasks)
            .HasForeignKey(t => t.ShiftId)
            .HasConstraintName("fk_staff_shift_task_shift")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(t => new { t.AccountId, t.ShiftId, t.SortOrder })
            .HasDatabaseName("ix_staff_shift_task_shift_order");
    }
}

internal sealed class TeamShareLinkConfiguration : IEntityTypeConfiguration<TeamShareLinkData>
{
    public void Configure(EntityTypeBuilder<TeamShareLinkData> builder)
    {
        builder.ToTable("team_share_link", "events", t =>
        {
            t.HasCheckConstraint("ck_team_share_link_scope", "scope IN ('door_read', 'door_checkin', 'shift_tasks')");
            t.HasCheckConstraint("ck_team_share_link_target", "door_id IS NOT NULL OR shift_id IS NOT NULL");
            t.HasCheckConstraint("ck_team_share_link_expiry", "expires_at > created_at");
        });

        builder.HasKey(l => l.Id);
        builder.Property(l => l.Id).HasColumnName("id");
        builder.Property(l => l.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(l => l.EventId).HasColumnName("event_id").IsRequired();
        builder.Property(l => l.DoorId).HasColumnName("door_id");
        builder.Property(l => l.ShiftId).HasColumnName("shift_id");
        builder.Property(l => l.Label).HasColumnName("label").HasMaxLength(120).IsRequired();
        builder.Property(l => l.Scope).HasColumnName("scope").HasMaxLength(32).IsRequired();
        builder.Property(l => l.TokenHash).HasColumnName("token_hash").HasColumnType("character(64)").HasMaxLength(64).IsFixedLength().IsRequired();
        builder.Property(l => l.ExpiresAt).HasColumnName("expires_at").IsRequired();
        builder.Property(l => l.RevokedAt).HasColumnName("revoked_at");
        builder.Property(l => l.RevokedById).HasColumnName("revoked_by_id");
        builder.Property(l => l.LastUsedAt).HasColumnName("last_used_at");
        builder.Property(l => l.UseCount).HasColumnName("use_count").HasDefaultValue(0L).IsRequired();
        builder.Property(l => l.CreatedById).HasColumnName("created_by_id").IsRequired();
        builder.Property(l => l.CreatedAt).HasColumnName("created_at").IsRequired();

        builder.HasOne<EventDoorData>()
            .WithMany()
            .HasForeignKey(l => l.DoorId)
            .HasConstraintName("fk_team_share_link_door")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<StaffShiftData>()
            .WithMany()
            .HasForeignKey(l => l.ShiftId)
            .HasConstraintName("fk_team_share_link_shift")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(l => l.TokenHash)
            .IsUnique()
            .HasDatabaseName("uq_team_share_link_token_hash");

        builder.HasIndex(l => new { l.AccountId, l.EventId, l.ExpiresAt })
            .HasFilter("revoked_at IS NULL")
            .HasDatabaseName("ix_team_share_link_event_active");
    }
}
