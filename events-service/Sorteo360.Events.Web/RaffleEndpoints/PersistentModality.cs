using System.Collections.Concurrent;
using System.Text.Json;
using Sorteo360.Events.Core.Modalities;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// El estado vivo de una dinámica por clave (id del evento o token): el objeto está en memoria, que
/// es donde se bloquea para operar, y cada cambio se guarda en <c>modality_state</c>. Tras un
/// reinicio se reconstruye al primer uso. shortcut: es un caché por proceso, así que con más de una
/// réplica del servicio cada una vería su copia; hoy corre una sola.
/// </summary>
public sealed class PersistentModality<T, TState>(string kind, Func<T, TState> snapshot, Func<TState, T> restore)
    where T : class
{
    private readonly ConcurrentDictionary<string, T> _live = new();
    private readonly ConcurrentDictionary<string, SemaphoreSlim> _writers = new();

    public async Task<T?> GetAsync(IModalityStateStore store, string key, CancellationToken cancellationToken)
    {
        if (_live.TryGetValue(key, out var live))
            return live;

        var json = await store.GetAsync(kind, key, cancellationToken);
        if (json is null)
            return null;
        var state = JsonSerializer.Deserialize<TState>(json);
        return state is null ? null : _live.GetOrAdd(key, _ => restore(state));
    }

    public async Task<T> GetOrCreateAsync(
        IModalityStateStore store, string key, Func<T> create, DateTimeOffset now, CancellationToken cancellationToken)
    {
        if (await GetAsync(store, key, cancellationToken) is { } existing)
            return existing;

        // No persiste aquí: quien llama valida, muta y luego llama SaveAsync. Así un 400/409
        // no deja filas vacías en modality_state ni pisa un PutAsync concurrente.
        _ = now;
        return _live.GetOrAdd(key, _ => create());
    }

    /// <summary>Reemplaza el estado (configurar de nuevo) y lo guarda.</summary>
    public async Task PutAsync(IModalityStateStore store, string key, T value, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var gate = _writers.GetOrAdd(key, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(cancellationToken);
        try
        {
            string json;
            lock (value)
                json = JsonSerializer.Serialize(snapshot(value));
            await store.SaveAsync(kind, key, json, now, CancellationToken.None);
            _live[key] = value;
        }
        finally
        {
            gate.Release();
        }
    }

    /// <summary>Restaura el objeto en memoria si una operación posterior (p. ej. ImportAsync) falló antes de guardar.</summary>
    public void RestoreInMemory(string key, T value) => _live[key] = value;

    /// <summary>Guarda lo que quedó tras operar sobre <paramref name="value"/>.</summary>
    public async Task SaveAsync(IModalityStateStore store, string key, T value, DateTimeOffset now, CancellationToken cancellationToken)
    {
        // Un guardado a la vez por clave y la foto se toma dentro: uno viejo no pisa a uno nuevo.
        // Si un PutAsync concurrente ya reemplazó _live[key], se descarta este guardado obsoleto.
        var gate = _writers.GetOrAdd(key, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(CancellationToken.None);
        try
        {
            if (_live.TryGetValue(key, out var current) && !ReferenceEquals(current, value))
                return;

            string json;
            lock (value)
                json = JsonSerializer.Serialize(snapshot(value));
            await store.SaveAsync(kind, key, json, now, CancellationToken.None);
        }
        finally
        {
            gate.Release();
        }
    }
}
