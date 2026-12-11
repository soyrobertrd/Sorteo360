using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddRaffleTickets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "tickets",
                schema: "events",
                table: "raffle_participant",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "tickets",
                schema: "events",
                table: "raffle_attendee",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<int>(
                name: "pool_tickets",
                schema: "events",
                table: "prize_draw",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "winner_tickets",
                schema: "events",
                table: "prize_draw",
                type: "integer",
                nullable: false,
                defaultValue: 1);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "tickets",
                schema: "events",
                table: "raffle_participant");

            migrationBuilder.DropColumn(
                name: "tickets",
                schema: "events",
                table: "raffle_attendee");

            migrationBuilder.DropColumn(
                name: "pool_tickets",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "winner_tickets",
                schema: "events",
                table: "prize_draw");
        }
    }
}
