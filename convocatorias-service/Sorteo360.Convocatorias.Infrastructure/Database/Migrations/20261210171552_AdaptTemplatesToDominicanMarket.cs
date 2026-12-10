using Microsoft.EntityFrameworkCore.Migrations;
using Sorteo360.Convocatorias.Core.Templates;

#nullable disable

namespace Sorteo360.Convocatorias.Infrastructure.Database.Migrations
{
    /// <summary>
    /// Copia de los correos adaptada al mercado dominicano: sin arte remoto, firma del organizador
    /// y mención de la Ley 172-13 en las de campaña. Solo cambia el cuerpo de las filas sembradas.
    /// </summary>
    public partial class AdaptTemplatesToDominicanMarket : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            foreach (var template in TemplateSeed.Rows)
            {
                migrationBuilder.Sql(
                    "UPDATE convocatorias.template"
                    + $" SET subject = {Literal(template.Subject)}, body_html = {Literal(template.BodyHtml)}"
                    + $" WHERE template_key = {Literal(template.TemplateKey)} AND language = {Literal(template.Language)};");
            }
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // La copia anterior no se restaura: es texto, y el esquema no cambió.
        }

        /// <summary>Un literal de texto de SQL, con sus comillas simples duplicadas.</summary>
        private static string Literal(string value) => $"'{value.Replace("'", "''", StringComparison.Ordinal)}'";
    }
}
