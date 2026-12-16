using System.Security.Cryptography;
using System.Text;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Modalities;

// 5. Álbum coleccionable / Misiones («Completa las N piezas») — Ampliado con tablero de progreso y etiquetas
public sealed record AlbumPieceInfo(string Id, string Label);
public sealed record AlbumProgressView(
    IReadOnlyList<AlbumPieceInfo> Pieces,
    IReadOnlyList<string> CollectedIds,
    int CollectedCount,
    int TotalPieces,
    int ProgressPercent,
    bool Completed);

public sealed class CollectibleAlbumTracker
{
    private readonly List<AlbumPieceInfo> _pieces;
    private readonly Dictionary<string, AlbumPieceInfo> _pieceById;
    private readonly Dictionary<string, HashSet<string>> _collected = new(StringComparer.OrdinalIgnoreCase);

    public int TotalPieces => _pieces.Count;
    public int CompletedCollectors => _collected.Values.Count(s => TotalPieces > 0 && s.Count == TotalPieces);

    public CollectibleAlbumTracker(IEnumerable<string> pieces)
        : this(pieces.Where(p => !string.IsNullOrWhiteSpace(p)).Select(p => new AlbumPieceInfo(p.Trim(), p.Trim())))
    {
    }

    public CollectibleAlbumTracker(IEnumerable<AlbumPieceInfo> pieces)
    {
        _pieces = pieces
            .Where(p => !string.IsNullOrWhiteSpace(p.Id))
            .Select(p => new AlbumPieceInfo(p.Id.Trim(), string.IsNullOrWhiteSpace(p.Label) ? p.Id.Trim() : p.Label.Trim()))
            .DistinctBy(p => p.Id, StringComparer.OrdinalIgnoreCase)
            .ToList();
        _pieceById = _pieces.ToDictionary(p => p.Id, StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>Lo que se guarda para sobrevivir a un reinicio.</summary>
    public sealed record State(List<AlbumPieceInfo> Pieces, Dictionary<string, List<string>> Collected);

    public State Snapshot() => new(
        [.. _pieces], _collected.ToDictionary(kv => kv.Key, kv => kv.Value.ToList(), StringComparer.OrdinalIgnoreCase));

    public static CollectibleAlbumTracker Restore(State state)
    {
        var album = new CollectibleAlbumTracker(state.Pieces);
        foreach (var (member, ids) in state.Collected)
            album._collected[member] = new HashSet<string>(ids, StringComparer.OrdinalIgnoreCase);
        return album;
    }

    public AlbumProgressView GetBoard(string? memberKey)
    {
        if (string.IsNullOrWhiteSpace(memberKey) || !_collected.TryGetValue(memberKey.Trim().ToLowerInvariant(), out var set))
        {
            return new AlbumProgressView(_pieces, [], 0, TotalPieces, 0, false);
        }

        var list = set.OrderBy(x => x).ToList();
        var pct = TotalPieces == 0 ? 0 : (int)Math.Round(list.Count * 100.0 / TotalPieces);
        return new AlbumProgressView(_pieces, list, list.Count, TotalPieces, pct, TotalPieces > 0 && list.Count == TotalPieces);
    }

    public Result<(int CollectedCount, int TotalPieces, bool Completed), BaseError> ClaimPiece(string memberKey, string pieceId)
    {
        if (string.IsNullOrWhiteSpace(memberKey) || string.IsNullOrWhiteSpace(pieceId))
            return Result.Failure<(int, int, bool), BaseError>(new BaseError("Participante y pieza son obligatorios.", "ALBUM_INVALID_CLAIM", ErrorKind.Invalid));

        if (!_pieceById.TryGetValue(pieceId.Trim(), out var canonical))
            return Result.Failure<(int, int, bool), BaseError>(new BaseError("Esa pieza no pertenece al álbum.", "ALBUM_PIECE_NOT_FOUND", ErrorKind.NotFound));

        var key = memberKey.Trim().ToLowerInvariant();
        if (!_collected.TryGetValue(key, out var set))
        {
            set = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            _collected[key] = set;
        }

        set.Add(canonical.Id);
        return Result.Success<(int, int, bool), BaseError>((set.Count, TotalPieces, TotalPieces > 0 && set.Count == TotalPieces));
    }
}

// 6. Pozo acumulado (Jackpot / Rollover) — Ampliado con reclamo de pozo y reinicio a monto base
public sealed record JackpotRolloverEntry(
    int RoundNumber,
    string Action,
    decimal AmountDelta,
    decimal ResultingPool,
    string Detail,
    DateTimeOffset CreatedAt);

public sealed class JackpotPool
{
    private readonly List<JackpotRolloverEntry> _history = [];
    public decimal BaseAmount { get; }
    public string Currency { get; }
    public decimal CurrentAmount { get; private set; }
    public IReadOnlyList<JackpotRolloverEntry> History => _history;

    public JackpotPool(decimal baseAmount, string currency = "DOP")
    {
        BaseAmount = Math.Max(0, baseAmount);
        CurrentAmount = BaseAmount;
        Currency = string.IsNullOrWhiteSpace(currency) ? "DOP" : currency.Trim().ToUpperInvariant();
    }

    /// <summary>Lo que se guarda para sobrevivir a un reinicio.</summary>
    public sealed record State(
        decimal BaseAmount, string Currency, decimal CurrentAmount, IReadOnlyList<JackpotRolloverEntry> History);

    public State Snapshot() => new(BaseAmount, Currency, CurrentAmount, [.. _history]);

    public static JackpotPool Restore(State state)
    {
        var pool = new JackpotPool(state.BaseAmount, state.Currency) { CurrentAmount = state.CurrentAmount };
        pool._history.AddRange(state.History);
        return pool;
    }

    public decimal Rollover(decimal unclaimedAmount, string reason, DateTimeOffset now)
    {
        var safe = Math.Max(0, unclaimedAmount);
        CurrentAmount += safe;
        _history.Add(new JackpotRolloverEntry(
            _history.Count + 1,
            "rollover",
            safe,
            CurrentAmount,
            string.IsNullOrWhiteSpace(reason) ? "Ganador ausente" : reason.Trim(),
            now));
        return CurrentAmount;
    }

    public decimal Claim(string winnerName, DateTimeOffset now)
    {
        var paid = CurrentAmount;
        CurrentAmount = BaseAmount;
        _history.Add(new JackpotRolloverEntry(
            _history.Count + 1,
            "claimed",
            -paid,
            CurrentAmount,
            $"Entregado a {winnerName.Trim()}",
            now));
        return paid;
    }
}

// 7. Códigos únicos preimpresos bajo tapa / empaque — Ampliado con prefijo de lote, tope por persona y métricas
public sealed record PromoPinStats(int TotalMinted, int RedeemedCount, int RemainingCount, double RedemptionRatePercent, int MaxPerPerson);

public sealed class PromoPinVault
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Sin 0, O, 1, I
    private readonly Dictionary<string, string?> _redeemedByHash = new(StringComparer.Ordinal);
    private readonly Dictionary<string, int> _redemptionsPerPerson = new(StringComparer.OrdinalIgnoreCase);

    public int MaxPinsPerPerson { get; set; } = 25;

    /// <summary>Lo que se guarda para sobrevivir a un reinicio: solo hashes de PIN, nunca el PIN.</summary>
    public sealed record State(
        int MaxPinsPerPerson,
        Dictionary<string, string?> RedeemedByHash,
        Dictionary<string, int> RedemptionsPerPerson);

    public State Snapshot() => new(
        MaxPinsPerPerson, new Dictionary<string, string?>(_redeemedByHash), new Dictionary<string, int>(_redemptionsPerPerson));

    public static PromoPinVault Restore(State state)
    {
        var vault = new PromoPinVault { MaxPinsPerPerson = state.MaxPinsPerPerson };
        foreach (var (hash, owner) in state.RedeemedByHash)
            vault._redeemedByHash[hash] = owner;
        foreach (var (person, count) in state.RedemptionsPerPerson)
            vault._redemptionsPerPerson[person] = count;
        return vault;
    }

    public PromoPinStats Stats()
    {
        var total = _redeemedByHash.Count;
        var redeemed = _redeemedByHash.Values.Count(v => v is not null);
        var rate = total == 0 ? 0 : Math.Round(redeemed * 100.0 / total, 2);
        return new PromoPinStats(total, redeemed, total - redeemed, rate, MaxPinsPerPerson);
    }

    public IReadOnlyList<string> MintBatch(int count, string? prefix = null)
    {
        var safeCount = Math.Clamp(count, 1, 5000);
        var cleanPrefix = string.IsNullOrWhiteSpace(prefix)
            ? null
            : new string(prefix.Trim().ToUpperInvariant().Where(char.IsLetterOrDigit).Take(6).ToArray());

        var minted = new List<string>(safeCount);
        while (minted.Count < safeCount)
        {
            var chars = new char[9];
            for (var i = 0; i < 9; i++)
                chars[i] = i == 4 ? '-' : Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)];

            var body = new string(chars);
            var pin = string.IsNullOrEmpty(cleanPrefix) ? body : $"{cleanPrefix}-{body}";
            var hash = HashPin(pin);
            if (_redeemedByHash.TryAdd(hash, null))
                minted.Add(pin);
        }

        return minted;
    }

    public UnitResult<BaseError> Redeem(string? pin, string redeemerKey)
    {
        if (string.IsNullOrWhiteSpace(pin) || string.IsNullOrWhiteSpace(redeemerKey))
            return UnitResult.Failure(new BaseError("Debe ingresar un código PIN válido.", "PIN_INVALID", ErrorKind.Invalid));

        var person = redeemerKey.Trim().ToLowerInvariant();
        if (_redemptionsPerPerson.GetValueOrDefault(person) >= MaxPinsPerPerson)
        {
            return UnitResult.Failure(new BaseError(
                $"Alcanzó el máximo de {MaxPinsPerPerson} códigos canjeables por participante.",
                "PIN_PERSON_LIMIT_REACHED",
                ErrorKind.Conflict));
        }

        var hash = HashPin(pin);
        if (!_redeemedByHash.TryGetValue(hash, out var owner))
            return UnitResult.Failure(new BaseError("Código promocional inválido.", "PIN_NOT_FOUND", ErrorKind.NotFound));

        if (owner is not null)
            return UnitResult.Failure(new BaseError("Este código promocional ya fue canjeado.", "PIN_ALREADY_REDEEMED", ErrorKind.Conflict));

        _redeemedByHash[hash] = person;
        _redemptionsPerPerson[person] = _redemptionsPerPerson.GetValueOrDefault(person) + 1;
        return UnitResult.Success<BaseError>();
    }

    private static string HashPin(string pin)
    {
        var normalized = pin.Trim().Replace("-", "").Replace(" ", "").ToUpperInvariant();
        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(normalized)));
    }
}

// 8. Multiplicadores dinámicos por producto patrocinador o BIN — Ampliado con desglose auditable
public sealed record PurchaseMultiplierRule(
    decimal UnitAmount,
    IReadOnlySet<string> AlliedCardBins,
    int AlliedCardMultiplier,
    IReadOnlySet<string> SponsorSkus,
    int SponsorSkuBonusTickets,
    int MaxTicketsPerPurchase = 50);

public sealed record PurchaseCalculationBreakdown(
    int BaseTickets,
    bool BinMatched,
    int AfterBinMultiplier,
    int MatchedSponsorSkus,
    int SponsorBonusTickets,
    bool Capped,
    int FinalTickets);

/// <summary>La regla como se guarda: las listas, sin el comparador, que <see cref="Restore"/> vuelve a poner.</summary>
public sealed record PurchaseMultiplierRuleState(
    decimal UnitAmount,
    List<string> AlliedCardBins,
    int AlliedCardMultiplier,
    List<string> SponsorSkus,
    int SponsorSkuBonusTickets,
    int MaxTicketsPerPurchase)
{
    public static PurchaseMultiplierRuleState From(PurchaseMultiplierRule rule) => new(
        rule.UnitAmount, [.. rule.AlliedCardBins], rule.AlliedCardMultiplier,
        [.. rule.SponsorSkus], rule.SponsorSkuBonusTickets, rule.MaxTicketsPerPurchase);

    public static PurchaseMultiplierRule Restore(PurchaseMultiplierRuleState s) => new(
        s.UnitAmount,
        new HashSet<string>(s.AlliedCardBins, StringComparer.OrdinalIgnoreCase),
        s.AlliedCardMultiplier,
        new HashSet<string>(s.SponsorSkus, StringComparer.OrdinalIgnoreCase),
        s.SponsorSkuBonusTickets,
        s.MaxTicketsPerPurchase);
}

public static class PurchaseMultiplierEngine
{
    public static PurchaseCalculationBreakdown Evaluate(
        PurchaseMultiplierRule rule,
        decimal purchaseAmount,
        string? cardBin,
        IReadOnlyList<string>? purchasedSkus)
    {
        if (rule.UnitAmount <= 0 || purchaseAmount < rule.UnitAmount)
            return new PurchaseCalculationBreakdown(0, false, 0, 0, 0, false, 0);

        var baseTickets = (int)Math.Floor(purchaseAmount / rule.UnitAmount);
        var cleanBin = cardBin?.Trim() ?? "";
        var binMatched = cleanBin.Length >= 6
            && rule.AlliedCardBins.Any(b => cleanBin.StartsWith(b, StringComparison.OrdinalIgnoreCase));

        var multiplied = binMatched ? baseTickets * Math.Max(1, rule.AlliedCardMultiplier) : baseTickets;

        var sponsorMatches = (purchasedSkus ?? [])
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count(s => rule.SponsorSkus.Contains(s));

        var skuBonus = sponsorMatches * Math.Max(0, rule.SponsorSkuBonusTickets);
        var uncapped = multiplied + skuBonus;
        var cap = Math.Max(1, rule.MaxTicketsPerPurchase);
        var final = Math.Min(cap, uncapped);

        return new PurchaseCalculationBreakdown(
            baseTickets,
            binMatched,
            multiplied,
            sponsorMatches,
            skuBonus,
            uncapped > cap,
            final);
    }

    public static int CalculateTickets(
        PurchaseMultiplierRule rule,
        decimal purchaseAmount,
        string? cardBin,
        IReadOnlyList<string>? purchasedSkus) =>
        Evaluate(rule, purchaseAmount, cardBin, purchasedSkus).FinalTickets;
}
