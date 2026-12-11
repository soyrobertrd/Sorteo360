using Microsoft.EntityFrameworkCore;

namespace Sorteo360.Events.Infrastructure.Database;

internal static class RosterLock
{
    /// <summary>
    /// Ordena dentro de la transacción todo lo que cambia boletos de un padrón (facturas, cargas,
    /// bajas) contra el arranque de sus sorteos.
    /// </summary>
    public static Task AcquireRosterLockAsync(this EventsDbContext context, Guid rosterId, CancellationToken cancellationToken)
    {
        var key = $"roster:{rosterId}";
        return context.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({key}, 0))", cancellationToken);
    }
}
