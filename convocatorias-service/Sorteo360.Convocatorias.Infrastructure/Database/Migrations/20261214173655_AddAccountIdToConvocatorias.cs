using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Convocatorias.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddAccountIdToConvocatorias : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "account_id",
                schema: "convocatorias",
                table: "registration_window",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

            migrationBuilder.AddColumn<Guid>(
                name: "account_id",
                schema: "convocatorias",
                table: "registration",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

            migrationBuilder.AddColumn<Guid>(
                name: "account_id",
                schema: "convocatorias",
                table: "campaign",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

            migrationBuilder.CreateIndex(
                name: "ix_registration_window_account_id",
                schema: "convocatorias",
                table: "registration_window",
                column: "account_id");

            migrationBuilder.CreateIndex(
                name: "ix_registration_account_id",
                schema: "convocatorias",
                table: "registration",
                column: "account_id");

            migrationBuilder.CreateIndex(
                name: "ix_campaign_account_id",
                schema: "convocatorias",
                table: "campaign",
                column: "account_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_registration_window_account_id",
                schema: "convocatorias",
                table: "registration_window");

            migrationBuilder.DropIndex(
                name: "ix_registration_account_id",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropIndex(
                name: "ix_campaign_account_id",
                schema: "convocatorias",
                table: "campaign");

            migrationBuilder.DropColumn(
                name: "account_id",
                schema: "convocatorias",
                table: "registration_window");

            migrationBuilder.DropColumn(
                name: "account_id",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "account_id",
                schema: "convocatorias",
                table: "campaign");
        }
    }
}
