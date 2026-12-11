using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddRaffleEntries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "entry_rule",
                schema: "events",
                columns: table => new
                {
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    amount_per_ticket = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    points_per_ticket = table.Column<int>(type: "integer", nullable: true),
                    max_tickets_per_entry = table.Column<int>(type: "integer", nullable: true),
                    max_tickets_per_person = table.Column<int>(type: "integer", nullable: true),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_by_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_entry_rule", x => x.event_id);
                    table.ForeignKey(
                        name: "fk_entry_rule_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "raffle_entry",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    participant_id = table.Column<Guid>(type: "uuid", nullable: true),
                    reference = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    identity_key = table.Column<string>(type: "character varying(330)", maxLength: 330, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    points = table.Column<int>(type: "integer", nullable: true),
                    tickets = table.Column<int>(type: "integer", nullable: false),
                    capped = table.Column<bool>(type: "boolean", nullable: false),
                    api_key_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    voided_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    void_reason = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_raffle_entry", x => x.id);
                    table.ForeignKey(
                        name: "fk_raffle_entry_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_raffle_entry_event_created_at",
                schema: "events",
                table: "raffle_entry",
                columns: new[] { "event_id", "created_at" });

            migrationBuilder.CreateIndex(
                name: "ix_raffle_entry_participant",
                schema: "events",
                table: "raffle_entry",
                column: "participant_id");

            migrationBuilder.CreateIndex(
                name: "ux_raffle_entry_event_reference",
                schema: "events",
                table: "raffle_entry",
                columns: new[] { "event_id", "reference" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "entry_rule",
                schema: "events");

            migrationBuilder.DropTable(
                name: "raffle_entry",
                schema: "events");
        }
    }
}
