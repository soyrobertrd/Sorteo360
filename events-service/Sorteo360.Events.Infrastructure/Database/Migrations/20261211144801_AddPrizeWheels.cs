using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddPrizeWheels : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "prize_wheel",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    event_id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    is_open = table.Column<bool>(type: "boolean", nullable: false),
                    participation_mode = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    max_attempts_per_person = table.Column<int>(type: "integer", nullable: false),
                    quota_strong = table.Column<int>(type: "integer", nullable: false),
                    quota_promo = table.Column<int>(type: "integer", nullable: false),
                    quota_retry = table.Column<int>(type: "integer", nullable: false),
                    quota_none = table.Column<int>(type: "integer", nullable: false),
                    current_batch_number = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_prize_wheel", x => x.id);
                    table.ForeignKey(
                        name: "FK_prize_wheel_event_event_id",
                        column: x => x.event_id,
                        principalSchema: "events",
                        principalTable: "event",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "prize_wheel_player",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    wheel_id = table.Column<Guid>(type: "uuid", nullable: false),
                    full_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    phone = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    phone_normalized = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    email = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    turn_code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    consent_accepted = table.Column<bool>(type: "boolean", nullable: false),
                    consent_accepted_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_prize_wheel_player", x => x.id);
                    table.ForeignKey(
                        name: "FK_prize_wheel_player_prize_wheel_wheel_id",
                        column: x => x.wheel_id,
                        principalTable: "prize_wheel",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "prize_wheel_segment",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    wheel_id = table.Column<Guid>(type: "uuid", nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    label = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    category = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    initial_stock = table.Column<int>(type: "integer", nullable: false),
                    remaining_stock = table.Column<int>(type: "integer", nullable: false),
                    color = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_prize_wheel_segment", x => x.id);
                    table.ForeignKey(
                        name: "FK_prize_wheel_segment_prize_wheel_wheel_id",
                        column: x => x.wheel_id,
                        principalTable: "prize_wheel",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "prize_wheel_spin",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    wheel_id = table.Column<Guid>(type: "uuid", nullable: false),
                    batch_number = table.Column<int>(type: "integer", nullable: false),
                    segment_id = table.Column<Guid>(type: "uuid", nullable: true),
                    segment_label = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    category = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    batch_slot_category = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    person_key = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    person_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    person_identifier = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    participant_id = table.Column<Guid>(type: "uuid", nullable: true),
                    player_id = table.Column<Guid>(type: "uuid", nullable: true),
                    claim_code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: true),
                    delivered = table.Column<bool>(type: "boolean", nullable: false),
                    delivered_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    delivered_by_id = table.Column<Guid>(type: "uuid", nullable: true),
                    delivered_by_name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    spun_by_id = table.Column<Guid>(type: "uuid", nullable: true),
                    spun_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    request_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_prize_wheel_spin", x => x.id);
                    table.ForeignKey(
                        name: "FK_prize_wheel_spin_prize_wheel_segment_segment_id",
                        column: x => x.segment_id,
                        principalTable: "prize_wheel_segment",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_prize_wheel_spin_prize_wheel_wheel_id",
                        column: x => x.wheel_id,
                        principalTable: "prize_wheel",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_prize_wheel_account_id",
                table: "prize_wheel",
                column: "account_id");

            migrationBuilder.CreateIndex(
                name: "ix_prize_wheel_event_id",
                table: "prize_wheel",
                column: "event_id");

            migrationBuilder.CreateIndex(
                name: "ux_prize_wheel_player_wheel_phone",
                table: "prize_wheel_player",
                columns: new[] { "wheel_id", "phone_normalized" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_prize_wheel_player_wheel_turn_code",
                table: "prize_wheel_player",
                columns: new[] { "wheel_id", "turn_code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_prize_wheel_segment_wheel_order",
                table: "prize_wheel_segment",
                columns: new[] { "wheel_id", "sort_order" });

            migrationBuilder.CreateIndex(
                name: "IX_prize_wheel_spin_segment_id",
                table: "prize_wheel_spin",
                column: "segment_id");

            migrationBuilder.CreateIndex(
                name: "ix_prize_wheel_spin_wheel_batch",
                table: "prize_wheel_spin",
                columns: new[] { "wheel_id", "batch_number" });

            migrationBuilder.CreateIndex(
                name: "ix_prize_wheel_spin_wheel_person",
                table: "prize_wheel_spin",
                columns: new[] { "wheel_id", "person_key" });

            migrationBuilder.CreateIndex(
                name: "ux_prize_wheel_spin_wheel_request",
                table: "prize_wheel_spin",
                columns: new[] { "wheel_id", "request_id" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "prize_wheel_player");

            migrationBuilder.DropTable(
                name: "prize_wheel_spin");

            migrationBuilder.DropTable(
                name: "prize_wheel_segment");

            migrationBuilder.DropTable(
                name: "prize_wheel");
        }
    }
}
