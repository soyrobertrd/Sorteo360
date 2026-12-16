using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddMysteryBoxesVisualStyle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_raffle_visual_style",
                schema: "events",
                table: "raffle");

            migrationBuilder.AddCheckConstraint(
                name: "ck_raffle_visual_style",
                schema: "events",
                table: "raffle",
                sql: "visual_style IN ('roulette', 'sequential_names', 'winner_board', 'elimination', 'mystery_boxes')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_raffle_visual_style",
                schema: "events",
                table: "raffle");

            migrationBuilder.AddCheckConstraint(
                name: "ck_raffle_visual_style",
                schema: "events",
                table: "raffle",
                sql: "visual_style IN ('roulette', 'sequential_names', 'winner_board', 'elimination')");
        }
    }
}
