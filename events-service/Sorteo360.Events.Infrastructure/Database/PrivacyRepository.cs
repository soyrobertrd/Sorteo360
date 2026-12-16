using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Privacy;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class PrivacyRepository(EventsDbContext db) : IPrivacyRepository
{
    public async Task<PersonDataExport> ExportByEmailAsync(
        string normalizedEmail,
        CancellationToken cancellationToken)
    {
        var records = await db.RaffleParticipants
            .AsNoTracking()
            .Where(p => p.EmailNormalized == normalizedEmail && db.Events.Any(e => e.Id == p.EventId))
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => new PersonParticipationRecord(
                p.EventId,
                p.FullName,
                p.EmailNormalized,
                p.Phone,
                p.Company,
                p.TicketNumber,
                p.Tickets,
                p.CreatedAt))
            .ToListAsync(cancellationToken);

        return new PersonDataExport(normalizedEmail, records.Count, records);
    }

    public async Task<PersonErasureResult> EraseByEmailAsync(
        string normalizedEmail,
        CancellationToken cancellationToken)
    {
        var count = await db.RaffleParticipants
            .Where(p => p.EmailNormalized == normalizedEmail && db.Events.Any(e => e.Id == p.EventId))
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.FullName, "Dato eliminado (Ley 172-13)")
                .SetProperty(p => p.FirstName, (string?)null)
                .SetProperty(p => p.LastName, (string?)null)
                .SetProperty(p => p.EmailNormalized, (string?)null)
                .SetProperty(p => p.Phone, (string?)null)
                .SetProperty(p => p.Company, (string?)null)
                .SetProperty(p => p.EmployeeCode, (string?)null)
                .SetProperty(p => p.EmployeeCodeNormalized, (string?)null)
                .SetProperty(p => p.SearchText, "dato eliminado"),
                cancellationToken);

        return new PersonErasureResult(normalizedEmail, count);
    }
}
