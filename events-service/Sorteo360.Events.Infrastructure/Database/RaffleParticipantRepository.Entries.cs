using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Las facturas que suman boletos. Viven aquí porque este repositorio es quien cambia boletos.</summary>
public sealed partial class RaffleParticipantRepository : IRaffleEntryRepository
{
    private const string EntrySource = "api";

    public Task<Result<Maybe<Guid>, BaseError>> ResolveRosterAsync(
        Guid eventId, Guid? apiAccountId, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "resolver el padrón de las entradas", async () =>
        {
            if (apiAccountId is not { } accountId)
                return await RosterOfAsync(eventId, false, cancellationToken) is { } own ? Maybe.From(own) : Maybe<Guid>.None;

            var found = await _context.Events.IgnoreQueryFilters().AsNoTracking()
                .Where(e => e.Id == eventId && e.DeletedAt == null && e.AccountId == accountId)
                .Select(e => new { e.ParentEventId })
                .FirstOrDefaultAsync(cancellationToken);
            return found is null ? Maybe<Guid>.None : Maybe.From(found.ParentEventId ?? eventId);
        });

    public Task<Result<Maybe<EntryRule>, BaseError>> GetRuleAsync(Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "leer la regla de conversión", async () =>
        {
            var row = await _context.EntryRules.AsNoTracking()
                .FirstOrDefaultAsync(r => r.EventId == rosterId, cancellationToken);
            return row is null ? Maybe<EntryRule>.None : Maybe.From(ToRule(row));
        });

    public Task<Result<EntryRule, BaseError>> SaveRuleAsync(
        Guid rosterId, EntryRule rule, Guid userId, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "guardar la regla de conversión", async () =>
        {
            var row = await _context.EntryRules.FirstOrDefaultAsync(r => r.EventId == rosterId, cancellationToken);
            if (row is null)
                _context.EntryRules.Add(row = new EntryRuleData { EventId = rosterId });
            row.AmountPerTicket = rule.AmountPerTicket;
            row.PointsPerTicket = rule.PointsPerTicket;
            row.MaxTicketsPerEntry = rule.MaxTicketsPerEntry;
            row.MaxTicketsPerPerson = rule.MaxTicketsPerPerson;
            row.UpdatedAt = now;
            row.UpdatedById = userId;
            await _context.SaveChangesAsync(cancellationToken);
            return ToRule(row);
        });

    public Task<Result<IReadOnlyList<EntryOutcome>, BaseError>> ApplyAsync(
        Guid rosterId,
        Guid apiKeyId,
        string apiKeyName,
        IReadOnlyList<EntryInput> entries,
        int? maxParticipants,
        DateTimeOffset now,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<EntryOutcome>>(_logger, "registrar las entradas", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            await _context.AcquireRosterLockAsync(rosterId, cancellationToken);

            var outcomes = await ApplyLockedAsync(
                rosterId, apiKeyId, $"API: {apiKeyName}", EntrySource, entries, maxParticipants, now, cancellationToken);

            await transaction.CommitAsync(cancellationToken);
            return outcomes;
        });

    /// <summary>Suma las entradas dentro de la transacción y el bloqueo del padrón que abre quien llama.</summary>
    private async Task<List<EntryOutcome>> ApplyLockedAsync(
        Guid rosterId,
        Guid apiKeyId,
        string changedBy,
        string source,
        IReadOnlyList<EntryInput> entries,
        int? maxParticipants,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var started = await AllRafflesStartedAsync(rosterId, cancellationToken);
        var ruleRow = await _context.EntryRules.AsNoTracking()
            .FirstOrDefaultAsync(r => r.EventId == rosterId, cancellationToken);
        var rule = ruleRow is null ? null : ToRule(ruleRow);

        // Se cargan una vez y solo si hay que crear a alguien.
        HashSet<string>? ticketNumbers = null;
        HashSet<string>? qrCodes = null;
        var rosterCount = 0;

        var outcomes = new List<EntryOutcome>(entries.Count);
        for (var index = 0; index < entries.Count; index++)
        {
            var input = entries[index];
            EntryOutcome Reject(string code) =>
                new(index, input.Reference?.Trim(), EntryOutcome.Rejected, Code: code);

            var errors = EntryMath.Validate(input);
            if (errors.Count > 0)
            {
                outcomes.Add(Reject(EntryErrors.Invalid) with { Errors = errors });
                continue;
            }

            var reference = input.Reference!.Trim();
            var person = input.Participant!;
            var email = NormalizeNullable(person.Email)?.ToLowerInvariant();
            var code = NormalizeNullable(person.EmployeeCode);
            var identityKey = PersonIdentity.KeyFor(email, code)!;

            // Antes que nada: reenviar una factura ya registrada responde igual aunque el sorteo haya iniciado.
            var previous = await _context.RaffleEntries.AsNoTracking()
                .FirstOrDefaultAsync(e => e.EventId == rosterId && e.Reference == reference, cancellationToken);
            if (previous is not null)
            {
                var same = previous.Amount == input.Amount
                    && previous.Points == input.Points
                    && previous.IdentityKey == identityKey;
                outcomes.Add(previous.VoidedAt is not null ? Reject(EntryErrors.Voided)
                    : !same ? Reject(EntryErrors.ReferenceConflict)
                    : new(index, reference, EntryOutcome.Duplicate, previous.Tickets, previous.Capped));
                continue;
            }

            if (started)
            {
                outcomes.Add(Reject(EntryErrors.RaffleStarted));
                continue;
            }

            if (rule is null || EntryMath.Requested(rule, input.Amount, input.Points) is not { } requested)
            {
                outcomes.Add(Reject(EntryErrors.RuleMissing));
                continue;
            }

            var participant = await FindPersonAsync(rosterId, email, code, cancellationToken);
            var (granted, capped) = EntryMath.Grant(rule, requested, participant?.Tickets ?? 0);

            if (participant is null && granted > 0)
            {
                if (ticketNumbers is null)
                {
                    var used = await _context.RaffleParticipants.AsNoTracking()
                        .Where(p => p.EventId == rosterId)
                        .Select(p => new { p.TicketNumber, p.QrCode })
                        .ToListAsync(cancellationToken);
                    ticketNumbers = used.Select(p => p.TicketNumber).ToHashSet(StringComparer.Ordinal);
                    qrCodes = used.Select(p => p.QrCode).ToHashSet(StringComparer.OrdinalIgnoreCase);
                    rosterCount = used.Count;
                }

                if (maxParticipants is { } limit && rosterCount >= limit)
                {
                    outcomes.Add(Reject(EntryErrors.ParticipantLimit));
                    continue;
                }

                // El correo ya usado por otra persona (con otro ID) no se repite: manda el ID.
                var emailTaken = email is not null && await _context.RaffleParticipants
                    .AnyAsync(p => p.EventId == rosterId && p.EmailNormalized == email, cancellationToken);
                var finalEmail = emailTaken ? null : email;
                participant = new RaffleParticipantData
                {
                    Id = Guid.NewGuid(),
                    EventId = rosterId,
                    FullName = person.FullName!.Trim(),
                    EmailNormalized = finalEmail,
                    IdentityKey = PersonIdentity.KeyFor(finalEmail, code)!,
                    EmployeeCode = code,
                    Phone = NormalizeNullable(person.Phone),
                    QrCode = ResolveUniqueQrCode(null, qrCodes!),
                    TicketNumber = TicketNumberGenerator.NextUnique(ticketNumbers),
                    Tickets = granted,
                    Source = source,
                    CreatedAt = now,
                    UpdatedAt = now,
                };
                _context.RaffleParticipants.Add(participant);
                ticketNumbers.Add(participant.TicketNumber);
                qrCodes!.Add(participant.QrCode);
                rosterCount++;
                AddTicketChange(participant, 0, changedBy, source, now);
            }
            else if (participant is not null && granted > 0)
            {
                var before = participant.Tickets;
                participant.Tickets += granted;
                participant.UpdatedAt = now;
                AddTicketChange(participant, before, changedBy, source, now);
            }

            _context.RaffleEntries.Add(new RaffleEntryData
            {
                Id = Guid.NewGuid(),
                EventId = rosterId,
                ParticipantId = participant?.Id,
                Reference = reference,
                IdentityKey = identityKey,
                Amount = input.Amount,
                Points = input.Points,
                Tickets = granted,
                Capped = capped,
                ApiKeyId = apiKeyId,
                CreatedAt = now,
            });
            // Fila por fila: la siguiente tiene que ver a esta persona y a esta referencia.
            await _context.SaveChangesAsync(cancellationToken);
            outcomes.Add(new(index, reference, EntryOutcome.Accepted, granted, capped));
        }

        return outcomes;
    }

    public Task<Result<int, BaseError>> VoidAsync(
        Guid rosterId, string apiKeyName, string reference, string? reason, DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryResultAsync<int>(_logger, "anular la entrada", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            await _context.AcquireRosterLockAsync(rosterId, cancellationToken);

            var entry = await _context.RaffleEntries
                .FirstOrDefaultAsync(e => e.EventId == rosterId && e.Reference == reference, cancellationToken);
            if (entry is null)
                return Result.Failure<int, BaseError>(EntryErrors.NotFound());
            if (entry.VoidedAt is not null)
                return Result.Success<int, BaseError>(entry.Tickets);
            if (await AllRafflesStartedAsync(rosterId, cancellationToken))
                return Result.Failure<int, BaseError>(EntryErrors.Started());

            var participant = entry.ParticipantId is { } id
                ? await _context.RaffleParticipants.FirstOrDefaultAsync(p => p.Id == id, cancellationToken)
                : null;
            if (participant is not null && entry.Tickets > 0)
            {
                var before = participant.Tickets;
                var left = Math.Max(0, before - entry.Tickets);
                participant.Tickets = left;
                participant.UpdatedAt = now;
                AddTicketChange(participant, before, $"API: {apiKeyName}", "api_void", now);
                // Sin boletos la persona solo estaba por sus facturas: sale del padrón.
                if (left == 0)
                    _context.RaffleParticipants.Remove(participant);
            }

            entry.VoidedAt = now;
            entry.VoidReason = NormalizeNullable(reason) is { } text ? text[..Math.Min(text.Length, 200)] : null;
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return Result.Success<int, BaseError>(entry.Tickets);
        });

    public Task<Result<IReadOnlyList<EntryHistoryItem>, BaseError>> ListEntriesAsync(
        Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<EntryHistoryItem>>(_logger, "listar las entradas", async () =>
        {
            // shortcut: las últimas 200, sin paginar; paginar cuando alguien necesite conciliar más atrás.
            return await (
                from entry in _context.RaffleEntries.AsNoTracking()
                where entry.EventId == rosterId
                orderby entry.CreatedAt descending, entry.Reference
                select new EntryHistoryItem(
                    entry.Reference,
                    entry.Amount,
                    entry.Points,
                    entry.Tickets,
                    entry.Capped,
                    _context.RaffleParticipants.Where(p => p.Id == entry.ParticipantId).Select(p => p.FullName).FirstOrDefault(),
                    entry.CreatedAt,
                    entry.VoidedAt,
                    entry.VoidReason)).Take(200).ToListAsync(cancellationToken);
        });

    /// <summary>Hay sorteos del padrón y ninguno sigue en borrador.</summary>
    private async Task<bool> AllRafflesStartedAsync(Guid rosterId, CancellationToken cancellationToken)
    {
        var states = await (
            from raffle in _context.Raffles.AsNoTracking()
            join e in _context.Events.IgnoreQueryFilters() on raffle.EventId equals e.Id
            where e.DeletedAt == null && (e.Id == rosterId || e.ParentEventId == rosterId)
            select raffle.State).ToListAsync(cancellationToken);
        return states.Count > 0 && states.All(s => s != RaffleState.Draft);
    }

    /// <summary>Por ID y, si no contradice el ID, por correo: la misma regla que la carga del padrón.</summary>
    private async Task<RaffleParticipantData?> FindPersonAsync(
        Guid rosterId, string? email, string? code, CancellationToken cancellationToken)
    {
        if (code is not null)
        {
            var upper = code.ToUpperInvariant();
            var byCode = await _context.RaffleParticipants.FirstOrDefaultAsync(
                p => p.EventId == rosterId && p.EmployeeCode != null && p.EmployeeCode.Trim().ToUpper() == upper,
                cancellationToken);
            if (byCode is not null)
                return byCode;
        }

        if (email is null)
            return null;

        var byMail = await _context.RaffleParticipants.FirstOrDefaultAsync(
            p => p.EventId == rosterId && p.EmailNormalized == email, cancellationToken);
        return byMail is not null && (code is null || string.IsNullOrWhiteSpace(byMail.EmployeeCode)) ? byMail : null;
    }

    private void AddTicketChange(
        RaffleParticipantData row, int previous, string changedBy, string source, DateTimeOffset now) =>
        _context.RaffleTicketChanges.Add(new RaffleTicketChangeData
        {
            Id = Guid.NewGuid(),
            EventId = row.EventId,
            IdentityKey = row.IdentityKey,
            FullName = row.FullName,
            PreviousTickets = previous,
            NewTickets = row.Tickets,
            ChangedByName = changedBy,
            Source = source,
            ChangedAt = now,
        });

    private static EntryRule ToRule(EntryRuleData r) =>
        new(r.AmountPerTicket, r.PointsPerTicket, r.MaxTicketsPerEntry, r.MaxTicketsPerPerson);
}
