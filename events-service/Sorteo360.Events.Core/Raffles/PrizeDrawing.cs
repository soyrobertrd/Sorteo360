using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Errors;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// Lo que decide el sorteo de un premio bajo el bloqueo del sorteo (spec 02 §2): si se puede, a quién
/// le toca y qué queda escrito. Puro: no lee nada, no mira la hora y no elige al azar por su cuenta.
/// </summary>
public static class PrizeDrawing
{
    /// <summary>
    /// El sorteo del premio, sobre el sorteo, los asistentes congelados y los sorteos tal como se leen
    /// bajo el bloqueo. En este orden: <c>RAFFLE_NOT_IN_PROGRESS</c> o <c>RAFFLE_COMPLETED</c> según
    /// el estado, <c>PRIZE_ALREADY_DRAWN</c> si el premio ya tiene uno vivo, y
    /// <c>RAFFLE_POOL_EXHAUSTED</c> si no queda nadie.
    /// </summary>
    /// <param name="pick">
    /// Dado el total de boletos de los candidatos (o la cantidad de grupos), un índice. En producción es
    /// <c>RandomNumberGenerator.GetInt32</c>; un test pasa uno fijo.
    /// </param>
    /// <param name="segment">
    /// El segmento de la ronda del premio, si tiene. Solo rige con <see cref="Raffle.SegmentedRounds"/>.
    /// </param>
    public static Result<PrizeDraw, BaseError> Draw(
        Raffle raffle,
        Prize prize,
        IReadOnlyList<RaffleAttendee> attendees,
        IReadOnlyList<PrizeDraw> raffleDraws,
        Func<int, int> pick,
        Guid drawnById,
        DateTimeOffset now,
        string redemptionCode,
        PoolSegment? segment = null)
    {
        ArgumentNullException.ThrowIfNull(raffle);
        ArgumentNullException.ThrowIfNull(prize);
        ArgumentNullException.ThrowIfNull(raffleDraws);
        ArgumentNullException.ThrowIfNull(pick);
        ArgumentNullException.ThrowIfNull(redemptionCode);

        var inProgress = raffle.EnsureInProgress();
        if (inProgress.IsFailure)
            return Result.Failure<PrizeDraw, BaseError>(inProgress.Error);

        var liveDraw = raffleDraws.FirstOrDefault(d => d.PrizeId == prize.Id && d.IsLive);
        if (liveDraw is not null)
            return Result.Failure<PrizeDraw, BaseError>(new PrizeAlreadyDrawnError(liveDraw));

        var pool = EligiblePool.For(
            attendees, raffleDraws, raffle.OnePrizePerCompany, raffle.SegmentedRounds ? segment : null);
        if (pool.Count == 0)
            return Result.Failure<PrizeDraw, BaseError>(new PoolExhaustedError(pool));

        var groupField = raffle.GroupPrizes && prize.GroupField is { } field && RaffleGroupField.All.Contains(field)
            ? field
            : null;

        // Quiénes pueden salir: todo el bombo, o en un premio grupal los integrantes de los grupos que
        // todavía no ganaron un premio grupal por el mismo campo.
        var candidates = groupField is null ? pool.Members : GroupCandidates(pool.Members, raffleDraws, groupField);
        if (candidates.Count == 0)
            return Result.Failure<PrizeDraw, BaseError>(new PoolExhaustedError(pool));

        RaffleAttendee winner;
        IReadOnlyList<RaffleAttendee> sameGroup;
        var fromAlternate = false;
        var promoted = raffle.AlternatesPerPrize > 0 ? PromotableAlternates(prize, raffleDraws, candidates) : [];

        if (promoted.Count > 0)
        {
            // El ganador anterior se anuló: el premio pasa a su primer suplente que siga elegible, sin girar.
            winner = promoted[0];
            fromAlternate = true;
            sameGroup = groupField is null
                ? candidates
                : candidates.Where(c => SameGroup(c, winner, groupField)).ToList();
        }
        else if (groupField is null)
        {
            winner = PickByTickets(candidates, pick);
            sameGroup = candidates;
        }
        else
        {
            // Cada grupo tiene la misma probabilidad, sea del tamaño que sea; después, un integrante al azar.
            var groups = candidates
                .GroupBy(c => RaffleGroupField.KeyOf(c, groupField).Value, StringComparer.Ordinal)
                .OrderBy(g => g.Key, StringComparer.Ordinal)
                .Select(g => (IReadOnlyList<RaffleAttendee>)g.ToList())
                .ToList();
            sameGroup = groups[pick(groups.Count)];
            winner = PickByTickets(sameGroup, pick);
        }

        var alternates = fromAlternate
            // shortcut: los suplentes restantes no se completan con nuevos; si se agotan, el próximo sorteo gira.
            ? promoted.Skip(1).ToList()
            : PickAlternates(sameGroup, winner, raffle.AlternatesPerPrize, pick);

        return new PrizeDraw(
            Id: Guid.NewGuid(),
            PrizeId: prize.Id,
            WinnerAttendeeId: winner.Id,
            WinnerName: winner.DisplayName,
            WinnerCompany: winner.Company,
            WinnerIdentityKey: winner.IdentityKey,
            DrawnAt: now,
            DrawnById: drawnById,
            EligiblePoolSize: pool.Count,
            OnePrizePerPerson: true,
            OnePrizePerCompany: raffle.OnePrizePerCompany,
            RedemptionCode: redemptionCode,
            VoidCode: null,
            VoidNote: null,
            VoidedAt: null,
            VoidedById: null)
        {
            WinnerGroupField = groupField,
            WinnerGroup = groupField is null ? null : RaffleGroupField.ValueOf(winner, groupField)?.Trim(),
            AlternateAttendeeIds = alternates.Select(a => a.Id).ToList(),
            AlternateNames = alternates.Select(a => a.DisplayName).ToList(),
            FromAlternate = fromAlternate,
            WinnerTickets = winner.Tickets,
            PoolTickets = pool.Tickets,
        };
    }

    /// <summary>Un boleto al azar de todos los de <paramref name="from"/>; gana su dueño.</summary>
    private static RaffleAttendee PickByTickets(IReadOnlyList<RaffleAttendee> from, Func<int, int> pick)
    {
        var ticket = pick(from.Sum(a => a.Tickets));
        foreach (var attendee in from)
        {
            ticket -= attendee.Tickets;
            if (ticket < 0)
                return attendee;
        }

        throw new ArgumentOutOfRangeException(nameof(pick), "El índice sorteado excede el total de boletos.");
    }

    private static bool SameGroup(RaffleAttendee a, RaffleAttendee b, string field) =>
        RaffleGroupField.KeyOf(a, field).GetValueOrDefault() == RaffleGroupField.KeyOf(b, field).GetValueOrDefault();

    private static List<RaffleAttendee> GroupCandidates(
        IReadOnlyList<RaffleAttendee> members, IReadOnlyList<PrizeDraw> raffleDraws, string field)
    {
        var wonGroups = raffleDraws
            .Where(d => d.IsLive && d.WinnerGroupField == field)
            .Select(d => CompanyKey.Normalize(d.WinnerGroup))
            .Where(k => k.HasValue)
            .Select(k => k.Value)
            .ToHashSet(StringComparer.Ordinal);

        return members
            .Where(m => RaffleGroupField.KeyOf(m, field) is { HasValue: true } key && !wonGroups.Contains(key.Value))
            .ToList();
    }

    /// <summary>
    /// Los suplentes del último sorteo anulado del premio que siguen pudiendo ganar, en su orden. Vacío
    /// si el premio nunca se anuló o ninguno de sus suplentes sigue elegible.
    /// </summary>
    private static List<RaffleAttendee> PromotableAlternates(
        Prize prize, IReadOnlyList<PrizeDraw> raffleDraws, IReadOnlyList<RaffleAttendee> candidates)
    {
        var lastVoided = raffleDraws
            .Where(d => d.PrizeId == prize.Id && !d.IsLive)
            .MaxBy(d => d.VoidedAt);
        if (lastVoided is null || lastVoided.AlternateAttendeeIds.Count == 0)
            return [];

        var byId = candidates.ToDictionary(c => c.Id);
        return lastVoided.AlternateAttendeeIds
            .Where(byId.ContainsKey)
            .Select(id => byId[id])
            .ToList();
    }

    private static List<RaffleAttendee> PickAlternates(
        IReadOnlyList<RaffleAttendee> from, RaffleAttendee winner, int count, Func<int, int> pick)
    {
        var remaining = from.Where(a => a.Id != winner.Id).ToList();
        var picked = new List<RaffleAttendee>(count);
        while (picked.Count < count && remaining.Count > 0)
        {
            var next = PickByTickets(remaining, pick);
            picked.Add(next);
            remaining.Remove(next);
        }

        return picked;
    }
}
