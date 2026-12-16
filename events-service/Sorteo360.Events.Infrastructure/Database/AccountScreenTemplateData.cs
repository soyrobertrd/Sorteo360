namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>La plantilla de pantallas de una cuenta (una fila por cuenta).</summary>
internal sealed class AccountScreenTemplateData
{
    public Guid AccountId { get; set; }
    public string Template { get; set; } = "{}";
    public DateTimeOffset UpdatedAt { get; set; }
}
