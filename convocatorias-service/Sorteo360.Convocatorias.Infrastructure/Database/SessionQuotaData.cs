using Sorteo360.Convocatorias.Core.Sessions;

namespace Sorteo360.Convocatorias.Infrastructure.Database;

/// <summary>
/// Fila de <c>convocatorias.session_quota</c> (Fase 2).
/// </summary>
internal sealed class SessionQuotaData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public required string SessionId { get; set; }
    public required string Name { get; set; }
    public string? Room { get; set; }
    public int? Capacity { get; set; }
    public string AccessMode { get; set; } = SessionAccessMode.Public;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}
