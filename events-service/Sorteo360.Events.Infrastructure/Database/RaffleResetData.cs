namespace Sorteo360.Events.Infrastructure.Database;

internal sealed class RaffleResetData
{
    public Guid Id { get; set; }
    public Guid RaffleId { get; set; }
    public DateTimeOffset ResetAt { get; set; }
    public Guid ResetById { get; set; }
    public int DrawsCleared { get; set; }
    public bool KeptExclusions { get; set; }
}
