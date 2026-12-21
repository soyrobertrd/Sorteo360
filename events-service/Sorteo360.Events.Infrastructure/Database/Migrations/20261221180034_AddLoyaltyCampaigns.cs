using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddLoyaltyCampaigns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "campaign",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    starts_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    ends_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    expiry_months = table.Column<int>(type: "integer", nullable: false, defaultValue: 12),
                    earn_spend_unit = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false, defaultValue: 100.00m),
                    earn_points_per_unit = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    bonus_stacking = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false, defaultValue: "sum"),
                    point_value = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false, defaultValue: 1.00m),
                    ticket_cost = table.Column<int>(type: "integer", nullable: false, defaultValue: 1),
                    daily_cashier_redeem_limit_points = table.Column<int>(type: "integer", nullable: true),
                    daily_cashier_redeem_max_txns = table.Column<int>(type: "integer", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_campaign", x => x.id);
                    table.CheckConstraint("ck_campaign_bonus_stacking", "bonus_stacking IN ('sum', 'max')");
                    table.CheckConstraint("ck_campaign_daily_cashier_limit_pts", "daily_cashier_redeem_limit_points IS NULL OR daily_cashier_redeem_limit_points > 0");
                    table.CheckConstraint("ck_campaign_daily_cashier_max_txns", "daily_cashier_redeem_max_txns IS NULL OR daily_cashier_redeem_max_txns > 0");
                    table.CheckConstraint("ck_campaign_earn_points_per_unit", "earn_points_per_unit > 0");
                    table.CheckConstraint("ck_campaign_earn_spend_unit", "earn_spend_unit > 0");
                    table.CheckConstraint("ck_campaign_expiry_months", "expiry_months > 0");
                    table.CheckConstraint("ck_campaign_point_value", "point_value > 0");
                    table.CheckConstraint("ck_campaign_status", "status IN ('draft', 'active', 'paused', 'closed')");
                    table.CheckConstraint("ck_campaign_ticket_cost", "ticket_cost > 0");
                });

            migrationBuilder.CreateTable(
                name: "campaign_bin_type",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    campaign_id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bin_prefix = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    card_type = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_campaign_bin_type", x => x.id);
                    table.CheckConstraint("ck_campaign_bin_type_length", "char_length(bin_prefix) BETWEEN 6 AND 8");
                    table.ForeignKey(
                        name: "fk_campaign_bin_type_campaign",
                        column: x => x.campaign_id,
                        principalSchema: "events",
                        principalTable: "campaign",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "campaign_bonus_rule",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    campaign_id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    kind = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    match_value = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    multiplier = table.Column<decimal>(type: "numeric(10,4)", precision: 10, scale: 4, nullable: true),
                    fixed_points = table.Column<int>(type: "integer", nullable: true),
                    active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_campaign_bonus_rule", x => x.id);
                    table.CheckConstraint("ck_campaign_bonus_rule_kind", "kind IN ('product', 'product_line', 'brand', 'card_type', 'payment_method')");
                    table.ForeignKey(
                        name: "fk_campaign_bonus_rule_campaign",
                        column: x => x.campaign_id,
                        principalSchema: "events",
                        principalTable: "campaign",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "campaign_prize",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    campaign_id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    points_cost = table.Column<int>(type: "integer", nullable: false),
                    stock = table.Column<int>(type: "integer", nullable: false),
                    active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_campaign_prize", x => x.id);
                    table.CheckConstraint("ck_campaign_prize_points_cost", "points_cost > 0");
                    table.CheckConstraint("ck_campaign_prize_stock", "stock >= 0");
                    table.ForeignKey(
                        name: "fk_campaign_prize_campaign",
                        column: x => x.campaign_id,
                        principalSchema: "events",
                        principalTable: "campaign",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "loyalty_movement",
                schema: "events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    campaign_id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    member_key = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                    kind = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    points_delta = table.Column<int>(type: "integer", nullable: false),
                    remaining = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    breakdown = table.Column<string>(type: "jsonb", nullable: true),
                    reference = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    description = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    voided_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    void_reason = table.Column<string>(type: "character varying(240)", maxLength: 240, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_loyalty_movement", x => x.id);
                    table.CheckConstraint("ck_loyalty_movement_kind", "kind IN ('purchase', 'redeem_tickets', 'redeem_prize', 'redeem_cashier', 'adjustment', 'expiry')");
                    table.CheckConstraint("ck_loyalty_movement_remaining", "remaining >= 0");
                    table.ForeignKey(
                        name: "fk_loyalty_movement_campaign",
                        column: x => x.campaign_id,
                        principalSchema: "events",
                        principalTable: "campaign",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_campaign_account_status",
                schema: "events",
                table: "campaign",
                columns: new[] { "account_id", "status" });

            migrationBuilder.CreateIndex(
                name: "ux_campaign_bin_type_prefix",
                schema: "events",
                table: "campaign_bin_type",
                columns: new[] { "campaign_id", "bin_prefix" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_campaign_bonus_rule_lookup",
                schema: "events",
                table: "campaign_bonus_rule",
                columns: new[] { "campaign_id", "kind", "match_value" });

            migrationBuilder.CreateIndex(
                name: "ix_campaign_prize_active",
                schema: "events",
                table: "campaign_prize",
                columns: new[] { "campaign_id", "active" });

            migrationBuilder.CreateIndex(
                name: "ix_loyalty_movement_fifo_lots",
                schema: "events",
                table: "loyalty_movement",
                columns: new[] { "campaign_id", "member_key", "expires_at" },
                filter: "voided_at IS NULL AND remaining > 0");

            migrationBuilder.CreateIndex(
                name: "ux_loyalty_movement_campaign_reference",
                schema: "events",
                table: "loyalty_movement",
                columns: new[] { "campaign_id", "reference" },
                unique: true,
                filter: "reference IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "campaign_bin_type",
                schema: "events");

            migrationBuilder.DropTable(
                name: "campaign_bonus_rule",
                schema: "events");

            migrationBuilder.DropTable(
                name: "campaign_prize",
                schema: "events");

            migrationBuilder.DropTable(
                name: "loyalty_movement",
                schema: "events");

            migrationBuilder.DropTable(
                name: "campaign",
                schema: "events");
        }
    }
}
