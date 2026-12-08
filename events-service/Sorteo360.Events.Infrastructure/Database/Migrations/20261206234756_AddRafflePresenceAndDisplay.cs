using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddRafflePresenceAndDisplay : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "display_settings",
                schema: "events",
                table: "raffle",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "presence_seconds",
                schema: "events",
                table: "raffle",
                type: "integer",
                nullable: false,
                defaultValue: 60);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "display_settings",
                schema: "events",
                table: "raffle");

            migrationBuilder.DropColumn(
                name: "presence_seconds",
                schema: "events",
                table: "raffle");
        }
    }
}
