using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddInteractionMovementKind : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_loyalty_movement_kind",
                schema: "events",
                table: "loyalty_movement");

            migrationBuilder.AddCheckConstraint(
                name: "ck_loyalty_movement_kind",
                schema: "events",
                table: "loyalty_movement",
                sql: "kind IN ('purchase', 'interaction', 'redeem_tickets', 'redeem_prize', 'redeem_cashier', 'adjustment', 'expiry')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_loyalty_movement_kind",
                schema: "events",
                table: "loyalty_movement");

            migrationBuilder.AddCheckConstraint(
                name: "ck_loyalty_movement_kind",
                schema: "events",
                table: "loyalty_movement",
                sql: "kind IN ('purchase', 'redeem_tickets', 'redeem_prize', 'redeem_cashier', 'adjustment', 'expiry')");
        }
    }
}
