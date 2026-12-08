using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddDoorsAndCheckIns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "checked_in_by_name",
                schema: "events",
                table: "raffle_participant",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "checked_in_door_name",
                schema: "events",
                table: "raffle_participant",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "employee_code_normalized",
                schema: "events",
                table: "raffle_participant",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "search_text",
                schema: "events",
                table: "raffle_participant",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "event_door",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    active = table.Column<bool>(type: "boolean", nullable: false),
                    session_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_event_door", x => x.id);
                    table.ForeignKey(
                        name: "fk_event_door_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "check_in",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    participant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    door_id = table.Column<Guid>(type: "uuid", nullable: true),
                    session_id = table.Column<Guid>(type: "uuid", nullable: true),
                    method = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    checked_in_by_id = table.Column<Guid>(type: "uuid", nullable: false),
                    checked_in_by_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    undone_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_check_in", x => x.id);
                    table.ForeignKey(
                        name: "fk_check_in_door",
                        column: x => x.door_id,
                        principalSchema: "events",
                        principalTable: "event_door",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "fk_check_in_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_check_in_participant",
                        column: x => x.participant_id,
                        principalSchema: "events",
                        principalTable: "raffle_participant",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_raffle_participant_event_employee_code_normalized",
                schema: "events",
                table: "raffle_participant",
                columns: new[] { "event_id", "employee_code_normalized" });

            migrationBuilder.CreateIndex(
                name: "IX_check_in_door_id",
                schema: "events",
                table: "check_in",
                column: "door_id");

            migrationBuilder.CreateIndex(
                name: "ix_check_in_event_participant",
                schema: "events",
                table: "check_in",
                columns: new[] { "event_id", "participant_id" });

            migrationBuilder.CreateIndex(
                name: "IX_check_in_participant_id",
                schema: "events",
                table: "check_in",
                column: "participant_id");

            migrationBuilder.CreateIndex(
                name: "ux_event_door_event_name",
                schema: "events",
                table: "event_door",
                columns: new[] { "event_id", "name" },
                unique: true);
            // Los padrones que ya existen: el ID normalizado y el texto de búsqueda de la puerta, como
            // los calcula PersonText al guardar.
            migrationBuilder.Sql("""
                UPDATE events.raffle_participant
                SET employee_code_normalized = NULLIF(ltrim(upper(regexp_replace(coalesce(employee_code, ''), '[^A-Za-z0-9]', '', 'g')), '0'), ''),
                    search_text = trim(lower(translate(
                        full_name || ' ' || coalesce(regexp_replace(employee_code, '[^A-Za-z0-9]', '', 'g'), '') || ' ' || coalesce(department, '') || ' ' || coalesce(location, ''),
                        'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun')));
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "check_in",
                schema: "events");

            migrationBuilder.DropTable(
                name: "event_door",
                schema: "events");

            migrationBuilder.DropIndex(
                name: "ix_raffle_participant_event_employee_code_normalized",
                schema: "events",
                table: "raffle_participant");

            migrationBuilder.DropColumn(
                name: "checked_in_by_name",
                schema: "events",
                table: "raffle_participant");

            migrationBuilder.DropColumn(
                name: "checked_in_door_name",
                schema: "events",
                table: "raffle_participant");

            migrationBuilder.DropColumn(
                name: "employee_code_normalized",
                schema: "events",
                table: "raffle_participant");

            migrationBuilder.DropColumn(
                name: "search_text",
                schema: "events",
                table: "raffle_participant");
        }
    }
}
