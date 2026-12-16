using System.Security.Cryptography;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Modalities;

// 12. Sorteo para fuerza de ventas / corredores — Ampliado con resumen por zona y bonos por hito
public sealed record SellerRankItem(string SellerCode, string SellerName, string Zone, int UnitsSold, int MilestoneBonusTickets, int TicketsEarned);
public sealed record ZoneSalesSummary(string Zone, int ActiveSellers, int TotalUnitsSold, string TopSellerName);

public sealed class SellOutIncentiveBoard
{
    private readonly record struct SaleRecord(string SellerCode, string SellerName, string Zone, int Units);
    private readonly List<SaleRecord> _sales = [];
    public int UnitsPerTicket { get; }
    public int MilestoneEveryUnits { get; }

    /// <summary>Lo que se guarda para sobrevivir a un reinicio.</summary>
    public sealed record SaleState(string SellerCode, string SellerName, string Zone, int Units);

    public sealed record State(int UnitsPerTicket, int MilestoneEveryUnits, List<SaleState> Sales);

    public State Snapshot() => new(
        UnitsPerTicket, MilestoneEveryUnits, [.. _sales.Select(s => new SaleState(s.SellerCode, s.SellerName, s.Zone, s.Units))]);

    public static SellOutIncentiveBoard Restore(State state)
    {
        var board = new SellOutIncentiveBoard(state.UnitsPerTicket, state.MilestoneEveryUnits);
        board._sales.AddRange(state.Sales.Select(s => new SaleRecord(s.SellerCode, s.SellerName, s.Zone, s.Units)));
        return board;
    }

    public SellOutIncentiveBoard(int unitsPerTicket = 1, int milestoneEveryUnits = 0)
    {
        UnitsPerTicket = Math.Max(1, unitsPerTicket);
        MilestoneEveryUnits = Math.Max(0, milestoneEveryUnits);
    }

    public SellerRankItem RecordSale(string sellerCode, string sellerName, string zone, int units)
    {
        var code = sellerCode.Trim().ToUpperInvariant();
        var cleanZone = string.IsNullOrWhiteSpace(zone) ? "General" : zone.Trim();
        _sales.Add(new SaleRecord(code, sellerName.Trim(), cleanZone, Math.Max(1, units)));

        var sellerSales = _sales.Where(s => s.SellerCode == code).ToList();
        var totalUnits = sellerSales.Sum(s => s.Units);
        var milestoneBonus = MilestoneEveryUnits > 0 ? totalUnits / MilestoneEveryUnits : 0;
        var tickets = Math.Max(1, totalUnits / UnitsPerTicket) + milestoneBonus;
        return new SellerRankItem(code, sellerSales[^1].SellerName, cleanZone, totalUnits, milestoneBonus, tickets);
    }

    public IReadOnlyList<SellerRankItem> Leaderboard(string? zoneFilter = null) =>
        _sales
            .GroupBy(s => s.SellerCode)
            .Select(g =>
            {
                var last = g.Last();
                var units = g.Sum(x => x.Units);
                var bonus = MilestoneEveryUnits > 0 ? units / MilestoneEveryUnits : 0;
                return new SellerRankItem(g.Key, last.SellerName, last.Zone, units, bonus, Math.Max(1, units / UnitsPerTicket) + bonus);
            })
            .Where(x => string.IsNullOrWhiteSpace(zoneFilter) || string.Equals(x.Zone, zoneFilter.Trim(), StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(x => x.UnitsSold)
            .ToList();

    public IReadOnlyList<ZoneSalesSummary> ZoneSummaries() =>
        Leaderboard()
            .GroupBy(x => x.Zone, StringComparer.OrdinalIgnoreCase)
            .Select(g => new ZoneSalesSummary(
                Zone: g.Key,
                ActiveSellers: g.Count(),
                TotalUnitsSold: g.Sum(x => x.UnitsSold),
                TopSellerName: g.OrderByDescending(x => x.UnitsSold).First().SellerName))
            .OrderByDescending(z => z.TotalUnitsSold)
            .ToList();
}

// 13. Subasta silenciosa con boletos (Raffle Basket / Chinese Auction) — Ampliada con vista pública de urnas e historial
public sealed record BasketAllocation(string BasketId, int Tickets);
public sealed record BasketPublicStatus(string Id, string Name, string? Description, int TotalTicketsInUrn, int ParticipantsCount, BasketWinner? Winner);
public sealed record BasketWinner(string BasketId, string BasketName, string WinnerKey, string WinnerName, int TicketsInBasket, int TotalBasketTickets);

public sealed class RaffleBasketUrns
{
    private readonly Dictionary<string, (string Name, string? Description)> _baskets = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, (string FullName, Dictionary<string, int> ByBasket)> _allocationsByPerson =
        new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, BasketWinner> _winners = new(StringComparer.OrdinalIgnoreCase);

    public RaffleBasketUrns(IEnumerable<(string Id, string Name)> baskets)
        : this(baskets.Select(b => (b.Id, b.Name, (string?)null)))
    {
    }

    public RaffleBasketUrns(IEnumerable<(string Id, string Name, string? Description)> baskets)
    {
        foreach (var (id, name, desc) in baskets)
        {
            if (!string.IsNullOrWhiteSpace(id) && !string.IsNullOrWhiteSpace(name))
                _baskets[id.Trim()] = (name.Trim(), desc?.Trim());
        }
    }

    /// <summary>Lo que se guarda para sobrevivir a un reinicio.</summary>
    public sealed record BasketState(string Id, string Name, string? Description);

    public sealed record PersonState(string FullName, Dictionary<string, int> ByBasket);

    public sealed record State(
        List<BasketState> Baskets, Dictionary<string, PersonState> Allocations, Dictionary<string, BasketWinner> Winners);

    public State Snapshot() => new(
        [.. _baskets.Select(b => new BasketState(b.Key, b.Value.Name, b.Value.Description))],
        _allocationsByPerson.ToDictionary(
            p => p.Key, p => new PersonState(p.Value.FullName, new Dictionary<string, int>(p.Value.ByBasket, StringComparer.OrdinalIgnoreCase)),
            StringComparer.OrdinalIgnoreCase),
        new Dictionary<string, BasketWinner>(_winners, StringComparer.OrdinalIgnoreCase));

    public static RaffleBasketUrns Restore(State state)
    {
        var urns = new RaffleBasketUrns(state.Baskets.Select(b => (b.Id, b.Name, b.Description)));
        foreach (var (person, entry) in state.Allocations)
            urns._allocationsByPerson[person] = (entry.FullName, new Dictionary<string, int>(entry.ByBasket, StringComparer.OrdinalIgnoreCase));
        foreach (var (basket, winner) in state.Winners)
            urns._winners[basket] = winner;
        return urns;
    }

    public IReadOnlyList<BasketPublicStatus> GetUrnsStatus() =>
        _baskets.Select(kvp =>
        {
            var id = kvp.Key;
            var depositors = _allocationsByPerson.Values
                .Where(v => v.ByBasket.TryGetValue(id, out var t) && t > 0)
                .ToList();
            var total = depositors.Sum(v => v.ByBasket[id]);
            _winners.TryGetValue(id, out var winner);
            return new BasketPublicStatus(id, kvp.Value.Name, kvp.Value.Description, total, depositors.Count, winner);
        }).ToList();

    public IReadOnlyDictionary<string, int> PersonAllocations(string? personKey) =>
        !string.IsNullOrWhiteSpace(personKey) && _allocationsByPerson.TryGetValue(personKey.Trim().ToLowerInvariant(), out var entry)
            ? entry.ByBasket
            : new Dictionary<string, int>();

    public UnitResult<BaseError> Allocate(
        string personKey,
        string fullName,
        int availableTickets,
        IReadOnlyList<BasketAllocation> allocations)
    {
        if (string.IsNullOrWhiteSpace(personKey) || allocations is null || allocations.Count == 0)
            return UnitResult.Failure(new BaseError("Debe asignar al menos 1 boleto a una urna.", "BASKET_EMPTY_ALLOCATION", ErrorKind.Invalid));

        var totalRequested = 0;
        var map = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

        foreach (var item in allocations)
        {
            if (item.Tickets < 0)
                return UnitResult.Failure(new BaseError("No se permiten boletos negativos.", "BASKET_NEGATIVE_TICKETS", ErrorKind.Invalid));
            if (item.Tickets == 0)
                continue;
            var bid = item.BasketId.Trim();
            if (!_baskets.ContainsKey(bid))
                return UnitResult.Failure(new BaseError($"La urna «{item.BasketId}» no existe.", "BASKET_NOT_FOUND", ErrorKind.NotFound));
            if (_winners.ContainsKey(bid))
                return UnitResult.Failure(new BaseError($"La urna «{item.BasketId}» ya fue sorteada.", "BASKET_ALREADY_DRAWN", ErrorKind.Conflict));

            totalRequested += item.Tickets;
            map[bid] = map.GetValueOrDefault(bid) + item.Tickets;
        }

        if (totalRequested == 0)
            return UnitResult.Failure(new BaseError("Debe asignar al menos 1 boleto.", "BASKET_EMPTY_ALLOCATION", ErrorKind.Invalid));

        if (totalRequested > availableTickets)
        {
            return UnitResult.Failure(new BaseError(
                $"Intentó asignar {totalRequested} boletos, pero solo dispone de {availableTickets}.",
                "BASKET_EXCEEDS_AVAILABLE_TICKETS",
                ErrorKind.Conflict));
        }

        _allocationsByPerson[personKey.Trim().ToLowerInvariant()] = (fullName.Trim(), map);
        return UnitResult.Success<BaseError>();
    }

    public Result<BasketWinner, BaseError> DrawBasket(string basketId)
    {
        var cleanId = basketId.Trim();
        if (!_baskets.TryGetValue(cleanId, out var basket))
            return Result.Failure<BasketWinner, BaseError>(new BaseError("La urna no existe.", "BASKET_NOT_FOUND", ErrorKind.NotFound));

        var entries = _allocationsByPerson
            .Where(kvp => kvp.Value.ByBasket.TryGetValue(cleanId, out var t) && t > 0)
            .Select(kvp => (Key: kvp.Key, kvp.Value.FullName, Tickets: kvp.Value.ByBasket[cleanId]))
            .ToList();

        if (entries.Count == 0)
            return Result.Failure<BasketWinner, BaseError>(new BaseError("Esta urna no tiene boletos depositados.", "BASKET_EMPTY", ErrorKind.Conflict));

        var totalTickets = entries.Sum(e => e.Tickets);
        var pick = RandomNumberGenerator.GetInt32(totalTickets);
        var cursor = 0;

        foreach (var entry in entries)
        {
            cursor += entry.Tickets;
            if (pick < cursor)
            {
                var w = new BasketWinner(cleanId, basket.Name, entry.Key, entry.FullName, entry.Tickets, totalTickets);
                _winners[cleanId] = w;
                return Result.Success<BasketWinner, BaseError>(w);
            }
        }

        var last = entries[^1];
        var fallback = new BasketWinner(cleanId, basket.Name, last.Key, last.FullName, last.Tickets, totalTickets);
        _winners[cleanId] = fallback;
        return Result.Success<BasketWinner, BaseError>(fallback);
    }
}
