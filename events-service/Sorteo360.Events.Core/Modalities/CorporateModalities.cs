using System.Security.Cryptography;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Modalities;

// 1. Ponderación por antigüedad o desempeño (Tenure / KPI Multiplier) — Ampliado con tramos configurables y desglose
public sealed record TenureTier(double MinYears, int BaseTickets);

public sealed record TenureKpiEntry(
    string FullName,
    string? Email,
    string? EmployeeCode,
    string? Department,
    double YearsOfService,
    double KpiMultiplier = 1.0,
    bool CompletedCompliance = false);

public sealed record TenureKpiBreakdown(
    string FullName,
    string? EmployeeCode,
    double YearsOfService,
    int BaseTickets,
    double AppliedMultiplier,
    int ComplianceBonus,
    int FinalTickets);

public static class TenureKpiCalculator
{
    public static readonly IReadOnlyList<TenureTier> DefaultTiers =
    [
        new(10, 6),
        new(5, 4),
        new(3, 3),
        new(1, 2),
        new(0, 1),
    ];

    public static TenureKpiBreakdown Evaluate(
        TenureKpiEntry entry,
        IReadOnlyList<TenureTier>? customTiers = null,
        int complianceBonusTickets = 1)
    {
        var tiers = (customTiers is { Count: > 0 } ? customTiers : DefaultTiers)
            .OrderByDescending(t => t.MinYears)
            .ToList();

        var matched = tiers.FirstOrDefault(t => entry.YearsOfService >= t.MinYears);
        var baseTickets = Math.Max(1, matched?.BaseTickets ?? 1);
        var safeMultiplier = Math.Clamp(entry.KpiMultiplier, 0.5, 5.0);
        var bonus = entry.CompletedCompliance ? Math.Max(0, complianceBonusTickets) : 0;
        var finalTickets = Math.Max(1, (int)Math.Round(baseTickets * safeMultiplier, MidpointRounding.AwayFromZero) + bonus);

        return new TenureKpiBreakdown(
            entry.FullName.Trim(),
            entry.EmployeeCode?.Trim(),
            entry.YearsOfService,
            baseTickets,
            safeMultiplier,
            bonus,
            finalTickets);
    }

    public static int CalculateTickets(double yearsOfService, double kpiMultiplier = 1.0, bool completedCompliance = false) =>
        Evaluate(new TenureKpiEntry("Empleado", null, null, null, yearsOfService, kpiMultiplier, completedCompliance)).FinalTickets;
}

// 2. Pasaporte de stands / Scavenger Hunt — Ampliado con nombres de estación, progreso individual y estadísticas
public sealed record PassportStation(string Id, string Name);
public sealed record PassportProgress(
    IReadOnlyList<PassportStation> Stations,
    IReadOnlyList<string> VisitedStationIds,
    int VisitedCount,
    int MinStationsRequired,
    bool UnlockedRaffle);

public sealed class BoothPassportTracker
{
    private readonly List<PassportStation> _stations;
    private readonly Dictionary<string, PassportStation> _stationById;
    private readonly Dictionary<string, HashSet<string>> _scansByPerson = new(StringComparer.OrdinalIgnoreCase);

    public int MinStationsRequired { get; }
    public IReadOnlyList<PassportStation> Stations => _stations;
    public int TotalParticipants => _scansByPerson.Count;
    public int CompletedParticipants => _scansByPerson.Values.Count(v => v.Count >= MinStationsRequired);

    public BoothPassportTracker(IEnumerable<string> stationIds, int minStationsRequired)
        : this(stationIds.Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => new PassportStation(s.Trim(), s.Trim())), minStationsRequired)
    {
    }

    public BoothPassportTracker(IEnumerable<PassportStation> stations, int minStationsRequired)
    {
        _stations = stations
            .Where(s => !string.IsNullOrWhiteSpace(s.Id))
            .Select(s => new PassportStation(s.Id.Trim(), string.IsNullOrWhiteSpace(s.Name) ? s.Id.Trim() : s.Name.Trim()))
            .DistinctBy(s => s.Id, StringComparer.OrdinalIgnoreCase)
            .ToList();
        _stationById = _stations.ToDictionary(s => s.Id, StringComparer.OrdinalIgnoreCase);
        MinStationsRequired = Math.Clamp(minStationsRequired, 1, Math.Max(1, _stations.Count));
    }

    /// <summary>Lo que se guarda para sobrevivir a un reinicio.</summary>
    public sealed record State(List<PassportStation> Stations, int MinStationsRequired, Dictionary<string, List<string>> Scans);

    public State Snapshot() => new(
        [.. _stations], MinStationsRequired, _scansByPerson.ToDictionary(kv => kv.Key, kv => kv.Value.ToList(), StringComparer.OrdinalIgnoreCase));

    public static BoothPassportTracker Restore(State state)
    {
        var tracker = new BoothPassportTracker(state.Stations, state.MinStationsRequired);
        foreach (var (person, ids) in state.Scans)
            tracker._scansByPerson[person] = new HashSet<string>(ids, StringComparer.OrdinalIgnoreCase);
        return tracker;
    }

    public PassportProgress GetProgress(string? personKey)
    {
        if (string.IsNullOrWhiteSpace(personKey) || !_scansByPerson.TryGetValue(personKey.Trim().ToLowerInvariant(), out var visited))
        {
            return new PassportProgress(_stations, [], 0, MinStationsRequired, false);
        }

        var list = visited.OrderBy(x => x).ToList();
        return new PassportProgress(_stations, list, list.Count, MinStationsRequired, list.Count >= MinStationsRequired);
    }

    public Result<(int VisitedCount, bool UnlockedRaffle), BaseError> RecordScan(string personKey, string stationId)
    {
        if (string.IsNullOrWhiteSpace(personKey) || string.IsNullOrWhiteSpace(stationId))
            return Result.Failure<(int, bool), BaseError>(new BaseError("Participante y estación son obligatorios.", "PASSPORT_INVALID_SCAN", ErrorKind.Invalid));

        var cleanStation = stationId.Trim();
        if (!_stationById.TryGetValue(cleanStation, out var canonical))
            return Result.Failure<(int, bool), BaseError>(new BaseError("La estación escaneada no existe en este evento.", "PASSPORT_STATION_NOT_FOUND", ErrorKind.NotFound));

        var cleanPerson = personKey.Trim().ToLowerInvariant();
        if (!_scansByPerson.TryGetValue(cleanPerson, out var visited))
        {
            visited = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            _scansByPerson[cleanPerson] = visited;
        }

        visited.Add(canonical.Id);
        return Result.Success<(int, bool), BaseError>((visited.Count, visited.Count >= MinStationsRequired));
    }
}

// 3. Sorteo de beneficios no monetarios (Perks Raffle) — Ampliado con suplentes por beneficio
public sealed record PerkDefinition(string Id, string Name, int Quota, string? Branch = null, int Alternates = 0);
public sealed record PerkApplicant(string Key, string FullName, string? Branch = null);
public sealed record PerkWinner(string PerkId, string PerkName, string WinnerKey, string WinnerName, string? Branch, bool IsAlternate = false);

public static class PerksRaffleEngine
{
    public static IReadOnlyList<PerkWinner> Draw(
        IReadOnlyList<PerkDefinition> perks,
        IReadOnlyList<PerkApplicant> applicants)
    {
        var awardedPrimaries = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var winners = new List<PerkWinner>();

        foreach (var perk in perks.Where(p => p.Quota > 0))
        {
            var pool = applicants
                .Where(a => !awardedPrimaries.Contains(a.Key)
                    && (string.IsNullOrWhiteSpace(perk.Branch)
                        || string.Equals(a.Branch?.Trim(), perk.Branch.Trim(), StringComparison.OrdinalIgnoreCase)))
                .ToArray();

            RandomNumberGenerator.Shuffle(pool);

            var primaries = pool.Take(perk.Quota).ToList();
            foreach (var chosen in primaries)
            {
                awardedPrimaries.Add(chosen.Key);
                winners.Add(new PerkWinner(perk.Id, perk.Name, chosen.Key, chosen.FullName, chosen.Branch, IsAlternate: false));
            }

            if (perk.Alternates > 0)
            {
                foreach (var alt in pool.Skip(perk.Quota).Take(perk.Alternates))
                {
                    winners.Add(new PerkWinner(perk.Id, perk.Name, alt.Key, alt.FullName, alt.Branch, IsAlternate: true));
                }
            }
        }

        return winners;
    }
}

// 4. Trivia en vivo sincronizada tipo Kahoot — Ampliada con racha (streak) y sesión interactiva en vivo
public sealed record SpeedTriviaAnswer(string QuestionId, int ChosenIndex, int ElapsedMs);
public sealed record SpeedTriviaPlayer(string FullName, string? Email, IReadOnlyList<SpeedTriviaAnswer> Answers);
public sealed record SpeedTriviaQuestion(
    string Id,
    int CorrectOptionIndex,
    int TimeLimitMs = 20_000,
    string? Prompt = null,
    IReadOnlyList<string>? Options = null);
public sealed record SpeedTriviaScore(SpeedTriviaPlayer Player, int CorrectCount, int MaxStreak, int Points, int TicketsEarned);

public static class SpeedTriviaScorer
{
    public static SpeedTriviaScore ScorePlayer(
        IReadOnlyList<SpeedTriviaQuestion> questions,
        SpeedTriviaPlayer player)
    {
        var qMap = questions.ToDictionary(q => q.Id, StringComparer.OrdinalIgnoreCase);
        var correct = 0;
        var streak = 0;
        var maxStreak = 0;
        var points = 0;

        foreach (var ans in player.Answers)
        {
            if (!qMap.TryGetValue(ans.QuestionId, out var q))
                continue;
            if (ans.ChosenIndex != q.CorrectOptionIndex || ans.ElapsedMs > q.TimeLimitMs)
            {
                streak = 0;
                continue;
            }

            correct++;
            streak++;
            if (streak > maxStreak)
                maxStreak = streak;

            var limit = Math.Max(1000, q.TimeLimitMs);
            var clamped = Math.Clamp(ans.ElapsedMs, 0, limit);
            var speedBonus = (int)Math.Round(500.0 * (1.0 - (double)clamped / limit));
            var streakBonus = streak >= 2 ? Math.Min(450, (streak - 1) * 150) : 0;
            points += 500 + speedBonus + streakBonus;
        }

        var tickets = correct == 0 ? 0 : Math.Clamp(1 + points / 1000, 1, 15);
        return new SpeedTriviaScore(player, correct, maxStreak, points, tickets);
    }
}
