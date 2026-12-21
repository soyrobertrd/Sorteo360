using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Convocatorias.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddSessionsAndGroupRegistration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "group_id",
                schema: "convocatorias",
                table: "registration",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "registration_session_reservation",
                schema: "convocatorias",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false, defaultValue: new Guid("00000000-0000-0000-0000-000000000001")),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<string>(type: "text", nullable: false),
                    registration_id = table.Column<Guid>(type: "uuid", nullable: true),
                    attendee_email = table.Column<string>(type: "text", nullable: true),
                    attendee_name = table.Column<string>(type: "text", nullable: true),
                    reserved_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_registration_session_reservation", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "session_quota",
                schema: "convocatorias",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false, defaultValue: new Guid("00000000-0000-0000-0000-000000000001")),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    session_id = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    room = table.Column<string>(type: "text", nullable: true),
                    capacity = table.Column<int>(type: "integer", nullable: true),
                    access_mode = table.Column<string>(type: "text", nullable: false, defaultValue: "public"),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_session_quota", x => x.id);
                    table.UniqueConstraint("uq_session_quota_event_session", x => new { x.event_id, x.session_id });
                    table.CheckConstraint("ck_session_quota_access_mode", "access_mode IN ('public', 'registered_only', 'checked_in_only')");
                    table.CheckConstraint("ck_session_quota_capacity", "capacity IS NULL OR capacity >= 0");
                });

            migrationBuilder.CreateIndex(
                name: "ix_registration_group_id",
                schema: "convocatorias",
                table: "registration",
                column: "group_id",
                filter: "group_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_registration_session_reservation_account_id",
                schema: "convocatorias",
                table: "registration_session_reservation",
                column: "account_id");

            migrationBuilder.CreateIndex(
                name: "ix_registration_session_reservation_event_session",
                schema: "convocatorias",
                table: "registration_session_reservation",
                columns: new[] { "event_id", "session_id" });

            migrationBuilder.CreateIndex(
                name: "ux_session_reservation_event_session_reg",
                schema: "convocatorias",
                table: "registration_session_reservation",
                columns: new[] { "event_id", "session_id", "registration_id" },
                unique: true,
                filter: "registration_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_session_quota_account_id",
                schema: "convocatorias",
                table: "session_quota",
                column: "account_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "registration_session_reservation",
                schema: "convocatorias");

            migrationBuilder.DropTable(
                name: "session_quota",
                schema: "convocatorias");

            migrationBuilder.DropIndex(
                name: "ix_registration_group_id",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "group_id",
                schema: "convocatorias",
                table: "registration");
        }
    }
}
