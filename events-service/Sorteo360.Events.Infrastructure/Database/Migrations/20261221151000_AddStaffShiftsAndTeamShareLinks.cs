using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddStaffShiftsAndTeamShareLinks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "staff_shift",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    door_id = table.Column<Guid>(type: "uuid", nullable: true),
                    role_title = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    location_label = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    assignee_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    assignee_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    assignee_contact = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    starts_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ends_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "scheduled"),
                    notes = table.Column<string>(type: "text", nullable: true),
                    created_by_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_staff_shift", x => x.id);
                    table.CheckConstraint("ck_staff_shift_status", "status IN ('scheduled', 'active', 'completed', 'cancelled')");
                    table.CheckConstraint("ck_staff_shift_time", "ends_at > starts_at");
                    table.ForeignKey(
                        name: "fk_staff_shift_door",
                        column: x => x.door_id,
                        principalSchema: "events",
                        principalTable: "event_door",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "staff_shift_task",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    shift_id = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    details = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    sort_order = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    is_completed = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    completed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    completed_by_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_staff_shift_task", x => x.id);
                    table.CheckConstraint("ck_staff_shift_task_completion", "(is_completed = false AND completed_at IS NULL) OR (is_completed = true AND completed_at IS NOT NULL)");
                    table.ForeignKey(
                        name: "fk_staff_shift_task_shift",
                        column: x => x.shift_id,
                        principalSchema: "events",
                        principalTable: "staff_shift",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "team_share_link",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    door_id = table.Column<Guid>(type: "uuid", nullable: true),
                    shift_id = table.Column<Guid>(type: "uuid", nullable: true),
                    label = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    scope = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    token_hash = table.Column<string>(type: "character(64)", fixedLength: true, maxLength: 64, nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    revoked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    revoked_by_id = table.Column<Guid>(type: "uuid", nullable: true),
                    last_used_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    use_count = table.Column<long>(type: "bigint", nullable: false, defaultValue: 0L),
                    created_by_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_team_share_link", x => x.id);
                    table.CheckConstraint("ck_team_share_link_expiry", "expires_at > created_at");
                    table.CheckConstraint("ck_team_share_link_scope", "scope IN ('door_read', 'door_checkin', 'shift_tasks')");
                    table.CheckConstraint("ck_team_share_link_target", "door_id IS NOT NULL OR shift_id IS NOT NULL");
                    table.ForeignKey(
                        name: "fk_team_share_link_door",
                        column: x => x.door_id,
                        principalSchema: "events",
                        principalTable: "event_door",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_team_share_link_shift",
                        column: x => x.shift_id,
                        principalSchema: "events",
                        principalTable: "staff_shift",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_staff_shift_door_status",
                schema: "events",
                table: "staff_shift",
                columns: new[] { "account_id", "door_id", "status" },
                filter: "door_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_staff_shift_event_time",
                schema: "events",
                table: "staff_shift",
                columns: new[] { "account_id", "event_id", "starts_at", "ends_at" });

            migrationBuilder.CreateIndex(
                name: "ix_staff_shift_task_shift_order",
                schema: "events",
                table: "staff_shift_task",
                columns: new[] { "account_id", "shift_id", "sort_order" });

            migrationBuilder.CreateIndex(
                name: "ix_team_share_link_event_active",
                schema: "events",
                table: "team_share_link",
                columns: new[] { "account_id", "event_id", "expires_at" },
                filter: "revoked_at IS NULL");

            migrationBuilder.CreateIndex(
                name: "uq_team_share_link_token_hash",
                schema: "events",
                table: "team_share_link",
                column: "token_hash",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "staff_shift_task",
                schema: "events");

            migrationBuilder.DropTable(
                name: "team_share_link",
                schema: "events");

            migrationBuilder.DropTable(
                name: "staff_shift",
                schema: "events");
        }
    }
}
