using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddVendors : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "event_vendor",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    tax_id = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    service_type = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    contact_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    contact_phone = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    contact_email = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    notes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    max_staff = table.Column<int>(type: "integer", nullable: false),
                    registration_deadline = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    portal_token_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    portal_token_expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    window_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: false, defaultValueSql: "'{}'::uuid[]"),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_event_vendor", x => x.id);
                    table.CheckConstraint("ck_event_vendor_status", "status IN ('invited', 'submitted', 'approved', 'rejected')");
                    table.ForeignKey(
                        name: "fk_event_vendor_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vendor_access_window",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    starts_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ends_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    door_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: false, defaultValueSql: "'{}'::uuid[]")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vendor_access_window", x => x.id);
                    table.ForeignKey(
                        name: "fk_vendor_access_window_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vendor_staff",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vendor_id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    full_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    id_number = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    id_normalized = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    position = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    phone = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    plate = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: true),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    credential_code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    window_ids = table.Column<List<Guid>>(type: "uuid[]", nullable: true),
                    note = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    purged_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vendor_staff", x => x.id);
                    table.CheckConstraint("ck_vendor_staff_status", "status IN ('pending', 'approved', 'rejected', 'revoked')");
                    table.ForeignKey(
                        name: "fk_vendor_staff_vendor",
                        column: x => x.vendor_id,
                        principalSchema: "events",
                        principalTable: "event_vendor",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "vendor_access_log",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    staff_id = table.Column<Guid>(type: "uuid", nullable: false),
                    vendor_id = table.Column<Guid>(type: "uuid", nullable: false),
                    door_id = table.Column<Guid>(type: "uuid", nullable: true),
                    door_name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    direction = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    by_id = table.Column<Guid>(type: "uuid", nullable: false),
                    by_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    result = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    note = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vendor_access_log", x => x.id);
                    table.CheckConstraint("ck_vendor_access_log_direction", "direction IN ('in', 'out')");
                    table.CheckConstraint("ck_vendor_access_log_result", "result IN ('allowed', 'denied_window', 'denied_door', 'denied_status', 'override')");
                    table.ForeignKey(
                        name: "fk_vendor_access_log_staff",
                        column: x => x.staff_id,
                        principalSchema: "events",
                        principalTable: "vendor_staff",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_event_vendor_event",
                schema: "events",
                table: "event_vendor",
                column: "event_id");

            migrationBuilder.CreateIndex(
                name: "ux_event_vendor_token",
                schema: "events",
                table: "event_vendor",
                column: "portal_token_hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_vendor_access_log_event_at",
                schema: "events",
                table: "vendor_access_log",
                columns: new[] { "event_id", "at" });

            migrationBuilder.CreateIndex(
                name: "ix_vendor_access_log_staff_at",
                schema: "events",
                table: "vendor_access_log",
                columns: new[] { "staff_id", "at" });

            migrationBuilder.CreateIndex(
                name: "ix_vendor_access_window_event",
                schema: "events",
                table: "vendor_access_window",
                column: "event_id");

            migrationBuilder.CreateIndex(
                name: "ix_vendor_staff_event_id",
                schema: "events",
                table: "vendor_staff",
                columns: new[] { "event_id", "id_normalized" });

            migrationBuilder.CreateIndex(
                name: "ix_vendor_staff_vendor",
                schema: "events",
                table: "vendor_staff",
                column: "vendor_id");

            migrationBuilder.CreateIndex(
                name: "ux_vendor_staff_credential",
                schema: "events",
                table: "vendor_staff",
                column: "credential_code",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vendor_access_log",
                schema: "events");

            migrationBuilder.DropTable(
                name: "vendor_access_window",
                schema: "events");

            migrationBuilder.DropTable(
                name: "vendor_staff",
                schema: "events");

            migrationBuilder.DropTable(
                name: "event_vendor",
                schema: "events");
        }
    }
}
