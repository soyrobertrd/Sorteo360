using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Raffles;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class SponsorReportRepository(EventsDbContext db) : ISponsorReportRepository
{
    public async Task<SponsorReport?> BuildAsync(Guid eventId, CancellationToken cancellationToken)
    {
        var eventExists = await db.Events.AnyAsync(e => e.Id == eventId, cancellationToken);
        if (!eventExists)
            return null;

        var participants = await db.RaffleParticipants
            .AsNoTracking()
            .Where(p => p.EventId == eventId)
            .Select(p => new { p.CheckedIn, p.Tickets })
            .ToListAsync(cancellationToken);

        var raffleId = await db.Raffles
            .AsNoTracking()
            .Where(r => r.EventId == eventId)
            .Select(r => (Guid?)r.Id)
            .FirstOrDefaultAsync(cancellationToken);

        var prizes = raffleId is null
            ? []
            : await db.Prizes
                .AsNoTracking()
                .Where(p => db.RaffleRounds.Any(rr => rr.Id == p.RoundId && rr.RaffleId == raffleId.Value))
                .OrderBy(p => p.Name)
                .Select(p => new
                {
                    p.Id,
                    p.Name,
                    DrawCount = db.PrizeDraws.Count(d => d.PrizeId == p.Id),
                    Delivered = db.PrizeHandovers.Any(h => db.PrizeDraws.Any(d => d.PrizeId == p.Id && d.Id == h.PrizeDrawId)),
                })
                .ToListAsync(cancellationToken);

        var summaries = prizes
            .Select(p => new SponsorPrizeSummary(p.Id, p.Name, p.DrawCount > 0 ? "drawn" : "undrawn", p.DrawCount, p.Delivered))
            .ToList();

        return new SponsorReport(
            EventId: eventId,
            TotalParticipants: participants.Count,
            CheckedInParticipants: participants.Count(p => p.CheckedIn),
            TotalTickets: participants.Sum(p => Math.Max(1, p.Tickets)),
            TotalPrizes: summaries.Count,
            DrawnPrizes: summaries.Count(p => p.DrawCount > 0),
            DeliveredPrizes: summaries.Count(p => p.Delivered),
            Prizes: summaries);
    }
}
