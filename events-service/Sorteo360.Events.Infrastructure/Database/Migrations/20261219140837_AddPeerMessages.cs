using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddPeerMessages : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "peer_message",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sender_participant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    recipient_participant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    body = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    is_anonymous = table.Column<bool>(type: "boolean", nullable: false),
                    visibility = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    pinned = table.Column<bool>(type: "boolean", nullable: false),
                    moderated_by_id = table.Column<Guid>(type: "uuid", nullable: true),
                    moderated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_peer_message", x => x.id);
                    table.CheckConstraint("ck_peer_message_status", "status IN ('pending', 'approved', 'rejected')");
                    table.CheckConstraint("ck_peer_message_visibility", "visibility IN ('public', 'private')");
                    table.ForeignKey(
                        name: "fk_peer_message_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_peer_message_recipient",
                        column: x => x.recipient_participant_id,
                        principalSchema: "events",
                        principalTable: "raffle_participant",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_peer_message_sender",
                        column: x => x.sender_participant_id,
                        principalSchema: "events",
                        principalTable: "raffle_participant",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "peer_message_config",
                schema: "events",
                columns: table => new
                {
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    enabled = table.Column<bool>(type: "boolean", nullable: false),
                    visibility_mode = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    allow_anonymous = table.Column<bool>(type: "boolean", nullable: false),
                    max_messages_per_sender = table.Column<int>(type: "integer", nullable: false),
                    cooldown_seconds = table.Column<int>(type: "integer", nullable: false),
                    max_length = table.Column<int>(type: "integer", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_by_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_peer_message_config", x => x.event_id);
                    table.CheckConstraint("ck_peer_message_config_mode", "visibility_mode IN ('public_wall', 'moderated_wall', 'private_only')");
                    table.ForeignKey(
                        name: "fk_peer_message_config_event",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_peer_message_recipient",
                schema: "events",
                table: "peer_message",
                columns: new[] { "event_id", "recipient_participant_id", "status", "created_at" });

            migrationBuilder.CreateIndex(
                name: "IX_peer_message_recipient_participant_id",
                schema: "events",
                table: "peer_message",
                column: "recipient_participant_id");

            migrationBuilder.CreateIndex(
                name: "IX_peer_message_sender_participant_id",
                schema: "events",
                table: "peer_message",
                column: "sender_participant_id");

            migrationBuilder.CreateIndex(
                name: "ix_peer_message_sender_rate",
                schema: "events",
                table: "peer_message",
                columns: new[] { "event_id", "sender_participant_id", "created_at" });

            migrationBuilder.CreateIndex(
                name: "ix_peer_message_wall",
                schema: "events",
                table: "peer_message",
                columns: new[] { "event_id", "visibility", "status", "created_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "peer_message",
                schema: "events");

            migrationBuilder.DropTable(
                name: "peer_message_config",
                schema: "events");
        }
    }
}
