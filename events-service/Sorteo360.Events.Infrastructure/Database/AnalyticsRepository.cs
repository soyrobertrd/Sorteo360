using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Analytics;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class AnalyticsRepository(EventsDbContext db) : IAnalyticsRepository
{
    public async Task<AccountAnalyticsOverview> GetOverviewAsync(CancellationToken cancellationToken)
    {
        var events = await db.Events
            .AsNoTracking()
            .Select(e => new { e.Id, e.Status })
            .ToListAsync(cancellationToken);

        var eventIds = events.Select(e => e.Id).ToList();
        if (eventIds.Count == 0)
        {
            return new AccountAnalyticsOverview(0, 0, 0, 0, 0, 0, 0, []);
        }

        var participants = await db.RaffleParticipants
            .AsNoTracking()
            .Where(p => db.Events.Any(e => e.Id == p.EventId))
            .Select(p => new { p.Source, p.CheckedIn, p.Tickets })
            .ToListAsync(cancellationToken);

        var totalDraws = await db.PrizeDraws
            .AsNoTracking()
            .CountAsync(d => db.Prizes.Any(p => p.Id == d.PrizeId
                && db.RaffleRounds.Any(rr => rr.Id == p.RoundId
                    && db.Raffles.Any(r => r.Id == rr.RaffleId && db.Events.Any(e => e.Id == r.EventId)))), cancellationToken);

        var totalParticipants = participants.Count;
        var checkedIn = participants.Count(p => p.CheckedIn);
        var rate = totalParticipants == 0 ? 0 : Math.Round(checkedIn * 100.0 / totalParticipants, 2);

        var channels = participants
            .GroupBy(p => string.IsNullOrWhiteSpace(p.Source) ? "manual" : p.Source.Trim().ToLowerInvariant())
            .Select(g =>
            {
                var reg = g.Count();
                var chk = g.Count(x => x.CheckedIn);
                return new ChannelConversionItem(
                    Channel: g.Key,
                    RegisteredCount: reg,
                    CheckedInCount: chk,
                    AttendanceRatePercent: reg == 0 ? 0 : Math.Round(chk * 100.0 / reg, 2));
            })
            .OrderByDescending(c => c.RegisteredCount)
            .ToList();

        return new AccountAnalyticsOverview(
            TotalEvents: events.Count,
            ActiveEvents: events.Count(e => !string.Equals(e.Status, "cancelled", StringComparison.OrdinalIgnoreCase)
                                         && !string.Equals(e.Status, "closed", StringComparison.OrdinalIgnoreCase)),
            TotalParticipants: totalParticipants,
            CheckedInParticipants: checkedIn,
            AttendanceRatePercent: rate,
            TotalTickets: participants.Sum(p => Math.Max(1, p.Tickets)),
            TotalPrizesDrawn: totalDraws,
            ByChannel: channels);
    }
}
