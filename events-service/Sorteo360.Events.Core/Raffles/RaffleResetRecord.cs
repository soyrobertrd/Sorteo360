namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// Registro de un reinicio del sorteo en curso (<c>POST …/raffle/reset</c>) para la bitácora.
/// </summary>
public sealed record RaffleResetRecord(
    Guid Id,
    Guid RaffleId,
    DateTimeOffset ResetAt,
    Guid ResetById,
    int DrawsCleared,
    bool KeptExclusions);
