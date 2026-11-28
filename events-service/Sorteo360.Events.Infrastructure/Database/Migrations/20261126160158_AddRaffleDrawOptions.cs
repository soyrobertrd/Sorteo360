using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sorteo360.Events.Infrastructure.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddRaffleDrawOptions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "segment_field",
                schema: "events",
                table: "raffle_round",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "segment_value",
                schema: "events",
                table: "raffle_round",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "alternates_per_prize",
                schema: "events",
                table: "raffle",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "group_prizes",
                schema: "events",
                table: "raffle",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "segmented_rounds",
                schema: "events",
                table: "raffle",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<List<Guid>>(
                name: "alternate_attendee_ids",
                schema: "events",
                table: "prize_draw",
                type: "uuid[]",
                nullable: false,
                defaultValueSql: "'{}'::uuid[]");

            migrationBuilder.AddColumn<List<string>>(
                name: "alternate_names",
                schema: "events",
                table: "prize_draw",
                type: "text[]",
                nullable: false,
                defaultValueSql: "'{}'::text[]");

            migrationBuilder.AddColumn<bool>(
                name: "from_alternate",
                schema: "events",
                table: "prize_draw",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "winner_group",
                schema: "events",
                table: "prize_draw",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "winner_group_field",
                schema: "events",
                table: "prize_draw",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "group_field",
                schema: "events",
                table: "prize",
                type: "text",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_raffle_round_segment_field",
                schema: "events",
                table: "raffle_round",
                sql: "segment_field IS NULL OR segment_field IN ('department', 'location', 'company')");

            migrationBuilder.AddCheckConstraint(
                name: "ck_raffle_alternates_per_prize",
                schema: "events",
                table: "raffle",
                sql: "alternates_per_prize BETWEEN 0 AND 3");

            migrationBuilder.AddCheckConstraint(
                name: "ck_prize_group_field",
                schema: "events",
                table: "prize",
                sql: "group_field IS NULL OR group_field IN ('department', 'location', 'company')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_raffle_round_segment_field",
                schema: "events",
                table: "raffle_round");

            migrationBuilder.DropCheckConstraint(
                name: "ck_raffle_alternates_per_prize",
                schema: "events",
                table: "raffle");

            migrationBuilder.DropCheckConstraint(
                name: "ck_prize_group_field",
                schema: "events",
                table: "prize");

            migrationBuilder.DropColumn(
                name: "segment_field",
                schema: "events",
                table: "raffle_round");

            migrationBuilder.DropColumn(
                name: "segment_value",
                schema: "events",
                table: "raffle_round");

            migrationBuilder.DropColumn(
                name: "alternates_per_prize",
                schema: "events",
                table: "raffle");

            migrationBuilder.DropColumn(
                name: "group_prizes",
                schema: "events",
                table: "raffle");

            migrationBuilder.DropColumn(
                name: "segmented_rounds",
                schema: "events",
                table: "raffle");

            migrationBuilder.DropColumn(
                name: "alternate_attendee_ids",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "alternate_names",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "from_alternate",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "winner_group",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "winner_group_field",
                schema: "events",
                table: "prize_draw");

            migrationBuilder.DropColumn(
                name: "group_field",
                schema: "events",
                table: "prize");
        }
    }
}
