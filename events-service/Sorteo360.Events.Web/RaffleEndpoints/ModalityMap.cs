using System.Collections.Concurrent;
using System.Text.Json;
using Sorteo360.Events.Core.Modalities;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>Un estado de dinámica por evento que sabe exportarse e importarse como JSON.</summary>
public interface IModalityRegistration
{
    string Kind { get; }
    bool Has(Guid eventId);
    string? Export(Guid eventId);
    void Import(Guid eventId, string json);
}

/// <summary>Las dinámicas registradas: las recorre <see cref="ModalityPersistenceFilter"/>.</summary>
public static class ModalityRegistry
{
    private static readonly List<IModalityRegistration> Items = [];

    public static IReadOnlyList<IModalityRegistration> All
    {
        get { lock (Items) return [.. Items]; }
    }

    internal static void Add(IModalityRegistration registration)
    {
        lock (Items) Items.Add(registration);
    }
}

/// <summary>
/// El diccionario por evento de una dinámica, con la misma forma que <see cref="ConcurrentDictionary{TKey,TValue}"/>
/// que usan sus rutas, pero registrado para guardarse y recuperarse (ver <see cref="ModalityPersistenceFilter"/>).
/// </summary>
public sealed class ModalityMap<T, TState> : IModalityRegistration where T : class
{
    private readonly ConcurrentDictionary<Guid, T> _items = new();
    private readonly Func<T, TState> _snapshot;
    private readonly Func<TState, T> _restore;

    public ModalityMap(string kind, Func<T, TState> snapshot, Func<TState, T> restore)
    {
        Kind = kind;
        _snapshot = snapshot;
        _restore = restore;
        ModalityRegistry.Add(this);
    }

    public string Kind { get; }

    public bool TryGetValue(Guid eventId, out T value) => _items.TryGetValue(eventId, out value!);

    public T this[Guid eventId]
    {
        set => _items[eventId] = value;
    }

    public T GetOrAdd(Guid eventId, Func<Guid, T> create) => _items.GetOrAdd(eventId, create);

    public bool Has(Guid eventId) => _items.ContainsKey(eventId);

    public string? Export(Guid eventId)
    {
        if (!_items.TryGetValue(eventId, out var item))
            return null;
        lock (item)
            return JsonSerializer.Serialize(_snapshot(item));
    }

    public void Import(Guid eventId, string json)
    {
        var state = JsonSerializer.Deserialize<TState>(json);
        if (state is not null)
            _items.GetOrAdd(eventId, _ => _restore(state));
    }
}

/// <summary>
/// Hace que las dinámicas con estado en memoria sobrevivan al reinicio sin tocar cada ruta: antes de la
/// primera petición de un evento carga lo guardado, y tras cada petición que escribe (POST, PUT, DELETE)
/// que salió bien guarda lo que cambió. shortcut: un caché por proceso, con una sola réplica del servicio;
/// y el estado se guarda al terminar la petición, así que un corte justo entonces pierde ese último cambio.
/// </summary>
public sealed class ModalityPersistenceFilter(
    IServiceScopeFactory scopeFactory,
    TimeProvider clock,
    ILogger<ModalityPersistenceFilter>? logger = null) : IEndpointFilter
{
    private static readonly ConcurrentDictionary<Guid, Lazy<Task>> Hydrated = new();
    private static readonly ConcurrentDictionary<(string Kind, Guid EventId), string> LastSaved = new();
    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> SaveLocks = new();

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        if (http.Request.RouteValues["eventId"] is not string raw || !Guid.TryParse(raw, out var eventId))
            return await next(context);

        // La carga compartida usa su propio scope DI y CancellationToken.None: si la primera
        // petición se cancela, su scope puede cerrarse sin tumbar la carga para otras peticiones.
        var hydrate = Hydrated.GetOrAdd(eventId, id => new Lazy<Task>(() => HydrateAsync(id, CancellationToken.None)));
        try
        {
            await hydrate.Value.WaitAsync(http.RequestAborted);
        }
        catch
        {
            if (hydrate.Value.IsFaulted || hydrate.Value.IsCanceled)
                Hydrated.TryRemove(KeyValuePair.Create(eventId, hydrate));
            throw;
        }

        var result = await next(context);
        // Solo escribe lo que cambió tras una respuesta exitosa; una petición fallida (4xx/5xx)
        // no persiste mutaciones parciales, y el guardado no se aborta si el cliente corta tarde.
        if (!HttpMethods.IsGet(http.Request.Method)
            && result is not IStatusCodeHttpResult { StatusCode: >= 400 })
        {
            await SaveChangedAsync(eventId, CancellationToken.None);
        }
        return result;
    }

    private async Task HydrateAsync(Guid eventId, CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var store = scope.ServiceProvider.GetRequiredService<IModalityStateStore>();
        foreach (var registration in ModalityRegistry.All)
        {
            if (registration.Has(eventId))
                continue;
            var json = await store.GetAsync(registration.Kind, eventId.ToString(), cancellationToken);
            if (json is null)
                continue;
            try
            {
                registration.Import(eventId, json);
            }
            catch (Exception ex) when (ex is JsonException or ArgumentException or NullReferenceException)
            {
                // Un estado dañado no debe tumbar todas las rutas del evento: se trata como vacío.
                logger?.LogWarning(ex, "Estado dañado ignorado para dinámica {Kind} del evento {EventId}", registration.Kind, eventId);
                continue;
            }

            LastSaved[(registration.Kind, eventId)] = json;
        }
    }

    private async Task SaveChangedAsync(Guid eventId, CancellationToken cancellationToken)
    {
        var gate = SaveLocks.GetOrAdd(eventId, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(cancellationToken);
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var store = scope.ServiceProvider.GetRequiredService<IModalityStateStore>();
            foreach (var registration in ModalityRegistry.All)
            {
                var json = registration.Export(eventId);
                if (json is null || LastSaved.TryGetValue((registration.Kind, eventId), out var last) && last == json)
                    continue;
                await store.SaveAsync(registration.Kind, eventId.ToString(), json, clock.GetUtcNow(), cancellationToken);
                LastSaved[(registration.Kind, eventId)] = json;
            }
        }
        finally
        {
            gate.Release();
        }
    }
}
