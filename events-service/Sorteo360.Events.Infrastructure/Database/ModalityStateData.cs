namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Una fila por estado de dinámica: <c>(kind, key)</c> y su JSON.</summary>
internal sealed class ModalityStateData
{
    public string Kind { get; set; } = "";
    public string Key { get; set; } = "";
    public string State { get; set; } = "{}";
    public DateTimeOffset UpdatedAt { get; set; }
}
