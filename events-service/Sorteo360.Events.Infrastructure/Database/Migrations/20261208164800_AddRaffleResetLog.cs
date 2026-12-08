using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddRaffleResetLog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "raffle_reset",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    raffle_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reset_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    reset_by_id = table.Column<Guid>(type: "uuid", nullable: false),
                    draws_cleared = table.Column<int>(type: "integer", nullable: false),
                    kept_exclusions = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_raffle_reset", x => x.id);
                    table.CheckConstraint("ck_raffle_reset_draws_cleared", "draws_cleared >= 0");
                    table.ForeignKey(
                        name: "fk_raffle_reset_raffle",
                        column: x => x.raffle_id,
                        principalSchema: "events",
                        principalTable: "raffle",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_raffle_reset_raffle_id_reset_at",
                schema: "events",
                table: "raffle_reset",
                columns: new[] { "raffle_id", "reset_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "raffle_reset",
                schema: "events");
        }
    }
}
