using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddEventParent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "parent_event_id",
                schema: "events",
                table: "event",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_event_parent_event_id",
                schema: "events",
                table: "event",
                column: "parent_event_id",
                filter: "parent_event_id IS NOT NULL AND deleted_at IS NULL");

            migrationBuilder.AddForeignKey(
                name: "fk_event_parent_event",
                schema: "events",
                table: "event",
                column: "parent_event_id",
                principalSchema: "events",
                principalTable: "event",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_event_parent_event",
                schema: "events",
                table: "event");

            migrationBuilder.DropIndex(
                name: "ix_event_parent_event_id",
                schema: "events",
                table: "event");

            migrationBuilder.DropColumn(
                name: "parent_event_id",
                schema: "events",
                table: "event");
        }
    }
}
