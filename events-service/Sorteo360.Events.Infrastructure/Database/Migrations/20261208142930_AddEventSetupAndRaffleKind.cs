using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddEventSetupAndRaffleKind : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "kind",
                schema: "events",
                table: "raffle",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "audience",
                schema: "events",
                table: "event_door",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "all");

            migrationBuilder.AddColumn<List<string>>(
                name: "modules",
                schema: "events",
                table: "event",
                type: "text[]",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_event_door_audience",
                schema: "events",
                table: "event_door",
                sql: "audience IN ('all', 'participants', 'vendors')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_event_door_audience",
                schema: "events",
                table: "event_door");

            migrationBuilder.DropColumn(
                name: "kind",
                schema: "events",
                table: "raffle");

            migrationBuilder.DropColumn(
                name: "audience",
                schema: "events",
                table: "event_door");

            migrationBuilder.DropColumn(
                name: "modules",
                schema: "events",
                table: "event");
        }
    }
}
