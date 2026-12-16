namespace Sorteo360.Events.Core.Raffles;

public sealed record SponsorPrizeSummary(
    Guid PrizeId,
    string PrizeName,
    string State,
    int DrawCount,
    bool Delivered);

public sealed record SponsorReport(
    Guid EventId,
    int TotalParticipants,
    int CheckedInParticipants,
    int TotalTickets,
    int TotalPrizes,
    int DrawnPrizes,
    int DeliveredPrizes,
    IReadOnlyList<SponsorPrizeSummary> Prizes);

public interface ISponsorReportRepository
{
    Task<SponsorReport?> BuildAsync(Guid eventId, CancellationToken cancellationToken);
}
