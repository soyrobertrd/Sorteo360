using Microsoft.Extensions.Caching.Memory;
using Sorteo360.Events.Core.Raffles;

namespace Sorteo360.Events.Infrastructure.Keycloak;

/// <summary>
/// Los nombres de los operadores para las respuestas del sorteo, guardados en memoria: diez minutos
/// un nombre, treinta segundos un "no se sabe" (así un Keycloak caído no cobra reintentos en cada
/// giro, y vuelve a probar pronto). Nunca para el acta, que lee en vivo.
/// </summary>
public sealed class CachedRaffleOperatorNames : IRaffleOperatorNames
{
    private static readonly TimeSpan NameTtl = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan UnknownTtl = TimeSpan.FromSeconds(30);

    private readonly IRaffleOperatorDirectory _directory;
    private readonly IMemoryCache _cache;

    public CachedRaffleOperatorNames(IRaffleOperatorDirectory directory, IMemoryCache cache)
    {
        ArgumentNullException.ThrowIfNull(directory);
        ArgumentNullException.ThrowIfNull(cache);
        _directory = directory;
        _cache = cache;
    }

    public async Task<IReadOnlyDictionary<Guid, string?>> ResolveNamesAsync(
        IReadOnlyCollection<Guid> userIds,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(userIds);

        var names = new Dictionary<Guid, string?>();
        var missing = new List<Guid>();
        foreach (var id in userIds.Distinct())
        {
            if (_cache.TryGetValue(Key(id), out string? name))
                names[id] = name;
            else
                missing.Add(id);
        }

        if (missing.Count == 0)
            return names;

        foreach (var (id, name) in await _directory.ResolveNamesAsync(missing, cancellationToken))
        {
            _cache.Set(Key(id), name, name is null ? UnknownTtl : NameTtl);
            names[id] = name;
        }

        return names;
    }

    private static string Key(Guid userId) => $"raffle-operator-name:{userId:D}";
}
