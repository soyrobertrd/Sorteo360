namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Una conexión del evento con el sistema del cliente. El secreto va cifrado (AES-GCM).</summary>
internal sealed class ConnectorData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string UrlTemplate { get; set; } = string.Empty;
    public string AuthType { get; set; } = "none";
    public string? AuthHeaderName { get; set; }
    public string? SecretEncrypted { get; set; }
    public string MappingJson { get; set; } = "{}";
    public int? IntervalMinutes { get; set; }
    public DateTimeOffset? LastSyncAt { get; set; }
    public string? LastStatus { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}
