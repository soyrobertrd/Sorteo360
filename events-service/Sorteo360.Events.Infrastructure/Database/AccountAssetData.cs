namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Un archivo de la biblioteca de diseño de una cuenta (tipografía o marco).</summary>
internal sealed class AccountAssetData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid StoredFileId { get; set; }
    public string ContentType { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}
