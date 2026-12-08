using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddPrizeDrawPresence : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "presence_note",
                schema: "events",
                table: "prize_draw",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "presence_resolved_at",
                schema: "events",
                table: "prize_draw",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "presence_resolved_by_id",
                schema: "events",
                table: "prize_draw",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "presence_status",
                schema: "events",
                table: "prize_draw",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "presence_note",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "presence_resolved_at",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "presence_resolved_by_id",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "presence_status",
                schema: "events",
                table: "prize_draw");
        }
    }
}
