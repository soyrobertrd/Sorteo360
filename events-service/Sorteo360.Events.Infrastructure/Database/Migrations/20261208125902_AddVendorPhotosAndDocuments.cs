using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddVendorPhotosAndDocuments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "photo_file_id",
                schema: "events",
                table: "vendor_staff",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "vendor_document",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vendor_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    expires_on = table.Column<DateOnly>(type: "date", nullable: true),
                    stored_file_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vendor_document", x => x.id);
                    table.ForeignKey(
                        name: "fk_vendor_document_stored_file",
                        column: x => x.stored_file_id,
                        principalSchema: "events",
                        principalTable: "stored_file",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_vendor_document_vendor",
                        column: x => x.vendor_id,
                        principalSchema: "events",
                        principalTable: "event_vendor",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_vendor_staff_photo_file_id",
                schema: "events",
                table: "vendor_staff",
                column: "photo_file_id");

            migrationBuilder.CreateIndex(
                name: "IX_vendor_document_stored_file_id",
                schema: "events",
                table: "vendor_document",
                column: "stored_file_id");

            migrationBuilder.CreateIndex(
                name: "ix_vendor_document_vendor",
                schema: "events",
                table: "vendor_document",
                column: "vendor_id");

            migrationBuilder.AddForeignKey(
                name: "fk_vendor_staff_photo",
                schema: "events",
                table: "vendor_staff",
                column: "photo_file_id",
                principalSchema: "events",
                principalTable: "stored_file",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_vendor_staff_photo",
                schema: "events",
                table: "vendor_staff");

            migrationBuilder.DropTable(
                name: "vendor_document",
                schema: "events");

            migrationBuilder.DropIndex(
                name: "IX_vendor_staff_photo_file_id",
                schema: "events",
                table: "vendor_staff");

            migrationBuilder.DropColumn(
                name: "photo_file_id",
                schema: "events",
                table: "vendor_staff");
        }
    }
}
