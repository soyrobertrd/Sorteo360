namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class ApiKeyData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public string Name { get; set; } = null!;
    public string Prefix { get; set; } = null!;
    public string KeyHash { get; set; } = null!;
    public string EncryptedSigningSecret { get; set; } = null!;
    public DateTimeOffset CreatedAt { get; set; }
    public Guid? CreatedById { get; set; }
    public DateTimeOffset? LastUsedAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
}
