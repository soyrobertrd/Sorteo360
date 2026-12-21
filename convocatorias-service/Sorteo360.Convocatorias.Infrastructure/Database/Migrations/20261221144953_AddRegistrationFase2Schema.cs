using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Convocatorias.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddRegistrationFase2Schema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "approval_decided_at",
                schema: "convocatorias",
                table: "registration",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "approval_decided_by",
                schema: "convocatorias",
                table: "registration",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "approval_note",
                schema: "convocatorias",
                table: "registration",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "approval_status",
                schema: "convocatorias",
                table: "registration",
                type: "text",
                nullable: false,
                defaultValue: "approved");

            migrationBuilder.AddColumn<string>(
                name: "custom_answers_json",
                schema: "convocatorias",
                table: "registration",
                type: "jsonb",
                nullable: false,
                defaultValueSql: "'{}'::jsonb");

            migrationBuilder.AddColumn<int>(
                name: "form_schema_version",
                schema: "convocatorias",
                table: "registration",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "participant_type",
                schema: "convocatorias",
                table: "registration",
                type: "text",
                nullable: false,
                defaultValue: "general");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "rsvp_responded_at",
                schema: "convocatorias",
                table: "registration",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "rsvp_status",
                schema: "convocatorias",
                table: "registration",
                type: "text",
                nullable: false,
                defaultValue: "no_response");

            migrationBuilder.CreateTable(
                name: "registration_form_schema",
                schema: "convocatorias",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false, defaultValue: new Guid("00000000-0000-0000-0000-000000000001")),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    participant_type = table.Column<string>(type: "text", nullable: false, defaultValue: "general"),
                    version = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fields_json = table.Column<string>(type: "jsonb", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_registration_form_schema", x => x.id);
                    table.UniqueConstraint("uq_form_schema_event_type_version", x => new { x.account_id, x.event_id, x.participant_type, x.version });
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_registration_approval_status",
                schema: "convocatorias",
                table: "registration",
                sql: "approval_status IN ('pending_approval', 'approved', 'rejected')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_registration_rsvp_status",
                schema: "convocatorias",
                table: "registration",
                sql: "rsvp_status IN ('no_response', 'rsvp_yes', 'rsvp_no')");

            migrationBuilder.CreateIndex(
                name: "ix_registration_form_schema_account_id",
                schema: "convocatorias",
                table: "registration_form_schema",
                column: "account_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "registration_form_schema",
                schema: "convocatorias");

            migrationBuilder.DropCheckConstraint(
                name: "ck_registration_approval_status",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropCheckConstraint(
                name: "ck_registration_rsvp_status",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "approval_decided_at",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "approval_decided_by",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "approval_note",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "approval_status",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "custom_answers_json",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "form_schema_version",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "participant_type",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "rsvp_responded_at",
                schema: "convocatorias",
                table: "registration");

            migrationBuilder.DropColumn(
                name: "rsvp_status",
                schema: "convocatorias",
                table: "registration");
        }
    }
}
