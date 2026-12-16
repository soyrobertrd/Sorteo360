using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Modalities;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Estado de las dinámicas en <c>events.modality_state</c>. Sin filtro de cuenta: la clave lleva el id
/// del evento (o el token), y quien llama ya validó que el evento es suyo.
/// </summary>
public sealed class ModalityStateStore(EventsDbContext context) : IModalityStateStore
{
    public async Task<string?> GetAsync(string kind, string key, CancellationToken cancellationToken) =>
        await context.ModalityStates.AsNoTracking()
            .Where(s => s.Kind == kind && s.Key == key)
            .Select(s => s.State)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task SaveAsync(string kind, string key, string json, DateTimeOffset now, CancellationToken cancellationToken) =>
        await context.Database.ExecuteSqlInterpolatedAsync(
            $"""
            INSERT INTO events.modality_state (kind, key, state, updated_at)
            VALUES ({kind}, {key}, {json}::jsonb, {now})
            ON CONFLICT (kind, key) DO UPDATE SET state = EXCLUDED.state, updated_at = EXCLUDED.updated_at
            """,
            cancellationToken);

    public async Task DeleteAsync(string kind, string key, CancellationToken cancellationToken) =>
        await context.ModalityStates.Where(s => s.Kind == kind && s.Key == key).ExecuteDeleteAsync(cancellationToken);
}
