using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddDoorFase1 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "inside_event",
                schema: "events",
                table: "raffle_participant",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "participant_type",
                schema: "events",
                table: "raffle_participant",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<List<string>>(
                name: "allowed_types",
                schema: "events",
                table: "event_door",
                type: "text[]",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "capacity",
                schema: "events",
                table: "event_door",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "closes_at",
                schema: "events",
                table: "event_door",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "opens_at",
                schema: "events",
                table: "event_door",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<List<string>>(
                name: "participant_types",
                schema: "events",
                table: "event",
                type: "text[]",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "checked_out_at",
                schema: "events",
                table: "check_in",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "direction",
                schema: "events",
                table: "check_in",
                type: "character varying(8)",
                maxLength: 8,
                nullable: false,
                defaultValue: "in");

            migrationBuilder.AddColumn<string>(
                name: "idempotency_key",
                schema: "events",
                table: "check_in",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "door_assignment",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    door_id = table.Column<Guid>(type: "uuid", nullable: true),
                    role = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    revoked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_by_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_door_assignment", x => x.id);
                    table.CheckConstraint("ck_door_assignment_role", "role IN ('write', 'read')");
                    table.ForeignKey(
                        name: "fk_door_assignment_door",
                        column: x => x.door_id,
                        principalSchema: "events",
                        principalTable: "event_door",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_door_assignment_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_event_door_capacity",
                schema: "events",
                table: "event_door",
                sql: "capacity IS NULL OR capacity > 0");

            migrationBuilder.AddCheckConstraint(
                name: "ck_event_door_window",
                schema: "events",
                table: "event_door",
                sql: "opens_at IS NULL OR closes_at IS NULL OR opens_at < closes_at");

            migrationBuilder.CreateIndex(
                name: "ux_check_in_event_idempotency",
                schema: "events",
                table: "check_in",
                columns: new[] { "event_id", "idempotency_key" },
                unique: true,
                filter: "idempotency_key IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_check_in_direction",
                schema: "events",
                table: "check_in",
                sql: "direction IN ('in', 'out')");

            migrationBuilder.CreateIndex(
                name: "IX_door_assignment_door_id",
                schema: "events",
                table: "door_assignment",
                column: "door_id");

            migrationBuilder.CreateIndex(
                name: "ux_door_assignment_active",
                schema: "events",
                table: "door_assignment",
                columns: new[] { "event_id", "user_id", "door_id" },
                unique: true,
                filter: "revoked_at IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "door_assignment",
                schema: "events");

            migrationBuilder.DropCheckConstraint(
                name: "ck_event_door_capacity",
                schema: "events",
                table: "event_door");

            migrationBuilder.DropCheckConstraint(
                name: "ck_event_door_window",
                schema: "events",
                table: "event_door");

            migrationBuilder.DropIndex(
                name: "ux_check_in_event_idempotency",
                schema: "events",
                table: "check_in");

            migrationBuilder.DropCheckConstraint(
                name: "ck_check_in_direction",
                schema: "events",
                table: "check_in");

            migrationBuilder.DropColumn(
                name: "inside_event",
                schema: "events",
                table: "raffle_participant");

            migrationBuilder.DropColumn(
                name: "participant_type",
                schema: "events",
                table: "raffle_participant");

            migrationBuilder.DropColumn(
                name: "allowed_types",
                schema: "events",
                table: "event_door");

            migrationBuilder.DropColumn(
                name: "capacity",
                schema: "events",
                table: "event_door");

            migrationBuilder.DropColumn(
                name: "closes_at",
                schema: "events",
                table: "event_door");

            migrationBuilder.DropColumn(
                name: "opens_at",
                schema: "events",
                table: "event_door");

            migrationBuilder.DropColumn(
                name: "participant_types",
                schema: "events",
                table: "event");

            migrationBuilder.DropColumn(
                name: "checked_out_at",
                schema: "events",
                table: "check_in");

            migrationBuilder.DropColumn(
                name: "direction",
                schema: "events",
                table: "check_in");

            migrationBuilder.DropColumn(
                name: "idempotency_key",
                schema: "events",
                table: "check_in");
        }
    }
}
