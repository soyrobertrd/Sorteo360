using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Convocatorias.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddRaffleEnrollment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "raffle_enroll_attempted_at",
                schema: "convocatorias",
                table: "registration",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "raffle_enrolled_at",
                schema: "convocatorias",
                table: "registration",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "raffle_enroll_attempted_at",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "raffle_enrolled_at",
                schema: "convocatorias",
                table: "registration");
        }
    }
}
