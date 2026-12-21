using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Notifications.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddNotificationBatchScheduledAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "scheduled_at",
                schema: "notifications",
                table: "notification_batch",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_notification_batch_due",
                schema: "notifications",
                table: "notification_batch",
                column: "scheduled_at",
                filter: "scheduled_at IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_notification_batch_due",
                schema: "notifications",
                table: "notification_batch");

            migrationBuilder.DropColumn(
                name: "scheduled_at",
                schema: "notifications",
                table: "notification_batch");
        }
    }
}
