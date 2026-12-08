using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddSessionsAndEligibility : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<List<Guid>>(
                name: "eligibility_ids",
                schema: "events",
                table: "raffle",
                type: "uuid[]",
                nullable: false,
                defaultValueSql: "'{}'::uuid[]");

            migrationBuilder.AddColumn<string>(
                name: "eligibility_mode",
                schema: "events",
                table: "raffle",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "event_session",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    starts_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ends_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    location = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    capacity = table.Column<int>(type: "integer", nullable: true),
                    requires_registration = table.Column<bool>(type: "boolean", nullable: false),
                    allows_overlap = table.Column<bool>(type: "boolean", nullable: false),
                    public_registration = table.Column<bool>(type: "boolean", nullable: false),
                    cancelled_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_event_session", x => x.id);
                    table.CheckConstraint("ck_event_session_times", "ends_at > starts_at");
                    table.ForeignKey(
                        name: "fk_event_session_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "session_registration",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: false),
                    participant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    source = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    cancelled_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_session_registration", x => x.id);
                    table.ForeignKey(
                        name: "fk_session_registration_participant",
                        column: x => x.participant_id,
                        principalSchema: "events",
                        principalTable: "raffle_participant",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_session_registration_session",
                        column: x => x.session_id,
                        principalSchema: "events",
                        principalTable: "event_session",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_event_session_event_id",
                schema: "events",
                table: "event_session",
                column: "event_id");

            migrationBuilder.CreateIndex(
                name: "IX_session_registration_participant_id",
                schema: "events",
                table: "session_registration",
                column: "participant_id");

            migrationBuilder.CreateIndex(
                name: "ux_session_registration_live",
                schema: "events",
                table: "session_registration",
                columns: new[] { "session_id", "participant_id" },
                unique: true,
                filter: "cancelled_at IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "session_registration",
                schema: "events");

            migrationBuilder.DropTable(
                name: "event_session",
                schema: "events");

            migrationBuilder.DropColumn(
                name: "eligibility_ids",
                schema: "events",
                table: "raffle");

            migrationBuilder.DropColumn(
                name: "eligibility_mode",
                schema: "events",
                table: "raffle");
        }
    }
}
