namespace Sorteo360.Events.Core.Analytics;

public sealed record ChannelConversionItem(
    string Channel,
    int RegisteredCount,
    int CheckedInCount,
    double AttendanceRatePercent);

public sealed record AccountAnalyticsOverview(
    int TotalEvents,
    int ActiveEvents,
    int TotalParticipants,
    int CheckedInParticipants,
    double AttendanceRatePercent,
    int TotalTickets,
    int TotalPrizesDrawn,
    IReadOnlyList<ChannelConversionItem> ByChannel);

public interface IAnalyticsRepository
{
    Task<AccountAnalyticsOverview> GetOverviewAsync(CancellationToken cancellationToken);
}
