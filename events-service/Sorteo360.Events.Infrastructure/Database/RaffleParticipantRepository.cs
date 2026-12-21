using System.Security.Cryptography;
using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Errors;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Core.Shared;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Repositorio EF Core para el padrón persistido de participantes de un sorteo.
/// </summary>
public sealed partial class RaffleParticipantRepository : IRaffleParticipantRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<RaffleParticipantRepository> _logger;

    private readonly IPlanLimitGuard _planLimits;

    public RaffleParticipantRepository(
        EventsDbContext context, IPlanLimitGuard planLimits, ILogger<RaffleParticipantRepository> logger)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(planLimits);
        ArgumentNullException.ThrowIfNull(logger);
        _planLimits = planLimits;
        _context = context;
        _logger = logger;
    }

    public Task<Result<Maybe<EventWebhookAccess>, BaseError>> ResolveEventWebhookAsync(
        Guid eventId,
        CancellationToken cancellationToken)
    {
        return DbResult.TryAsync(_logger, "resolver acceso de webhook del evento", async () =>
        {
            var row = await _context.Events
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(e => e.Id == eventId && e.DeletedAt == null)
                .Select(e => new { e.Id, e.AccountId, e.WebhookSecret })
                .FirstOrDefaultAsync(cancellationToken);

            return row is null
                ? Maybe<EventWebhookAccess>.None
                : Maybe.From(new EventWebhookAccess(row.Id, row.AccountId, row.WebhookSecret));
        });
    }

    public Task<Result<IReadOnlyList<RaffleParticipant>, BaseError>> ListByEventIdAsync(
        Guid eventId,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        return DbResult.TryResultAsync<IReadOnlyList<RaffleParticipant>>(_logger, "listar los participantes del sorteo", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter, cancellationToken) is not { } rosterId)
                return Result.Failure<IReadOnlyList<RaffleParticipant>, BaseError>(EventImageErrors.EventNotFound());
            // Los sorteos de un evento comparten su padrón: se lee y se escribe el del padre.
            eventId = rosterId;

            var rows = await _context.RaffleParticipants
                .AsNoTracking()
                .Where(p => p.EventId == eventId)
                .OrderBy(p => p.FullName)
                .ThenBy(p => p.IdentityKey)
                .ToListAsync(cancellationToken);

            return Result.Success<IReadOnlyList<RaffleParticipant>, BaseError>(rows.Select(MapToDomain).ToList());
        });
    }

    public Task<Result<PagedResult<RaffleParticipant>, BaseError>> ListPagedByEventIdAsync(
        Guid eventId,
        int page,
        int pageSize,
        string? search,
        bool? checkedIn,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        return DbResult.TryResultAsync<PagedResult<RaffleParticipant>>(_logger, "listar participantes paginados del sorteo", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter, cancellationToken) is not { } rosterId)
                return Result.Failure<PagedResult<RaffleParticipant>, BaseError>(EventImageErrors.EventNotFound());

            var query = _context.RaffleParticipants
                .AsNoTracking()
                .Where(p => p.EventId == rosterId);

            if (checkedIn.HasValue)
                query = query.Where(p => p.CheckedIn == checkedIn.Value);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var pattern = $"%{EscapeLike(search.Trim())}%";
                query = query.Where(p =>
                    EF.Functions.ILike(p.FullName, pattern, "\\")
                    || (p.EmailNormalized != null && EF.Functions.ILike(p.EmailNormalized, pattern, "\\"))
                    || (p.EmployeeCode != null && EF.Functions.ILike(p.EmployeeCode, pattern, "\\"))
                    || EF.Functions.ILike(p.QrCode, pattern, "\\")
                    || (p.Company != null && EF.Functions.ILike(p.Company, pattern, "\\"))
                    || (p.Department != null && EF.Functions.ILike(p.Department, pattern, "\\"))
                    || (p.Location != null && EF.Functions.ILike(p.Location, pattern, "\\")));
            }

            var total = await query.CountAsync(cancellationToken);
            var rows = await query
                .OrderBy(p => p.FullName)
                .ThenBy(p => p.IdentityKey)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync(cancellationToken);

            return Result.Success<PagedResult<RaffleParticipant>, BaseError>(
                new PagedResult<RaffleParticipant>(rows.Select(MapToDomain).ToList(), total, page, pageSize));
        });
    }

    private static string EscapeLike(string value) =>
        value.Replace("\\", "\\\\", StringComparison.Ordinal)
             .Replace("%", "\\%", StringComparison.Ordinal)
             .Replace("_", "\\_", StringComparison.Ordinal);

    public Task<Result<bool, BaseError>> ExistsByEmailAsync(
        Guid eventId,
        string normalizedEmail,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        return DbResult.TryResultAsync<bool>(_logger, "comprobar si el participante ya existe en el sorteo", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter, cancellationToken) is not { } rosterId)
                return Result.Failure<bool, BaseError>(EventImageErrors.EventNotFound());

            var exists = await _context.RaffleParticipants
                .AsNoTracking()
                .AnyAsync(p => p.EventId == rosterId && p.EmailNormalized == normalizedEmail, cancellationToken);

            return Result.Success<bool, BaseError>(exists);
        });
    }

    public Task<Result<Maybe<RaffleParticipant>, BaseError>> FindByLookupAsync(
        Guid eventId,
        string lookupCode,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        return DbResult.TryResultAsync<Maybe<RaffleParticipant>>(_logger, "buscar participante del sorteo", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter, cancellationToken) is not { } rosterId)
                return Result.Failure<Maybe<RaffleParticipant>, BaseError>(EventImageErrors.EventNotFound());

            var norm = lookupCode.Trim();
            if (string.IsNullOrEmpty(norm))
                return Result.Success<Maybe<RaffleParticipant>, BaseError>(Maybe<RaffleParticipant>.None);

            var row = await FindByLookupAsync(rosterId, norm, cancellationToken);

            return Result.Success<Maybe<RaffleParticipant>, BaseError>(
                row is null ? Maybe<RaffleParticipant>.None : Maybe.From(MapToDomain(row)));
        });
    }

    public Task<Result<IReadOnlyList<RaffleParticipant>, BaseError>> ListEligibleAsync(
        Guid eventId,
        bool requiresCheckIn,
        CancellationToken cancellationToken)
    {
        return DbResult.TryResultAsync<IReadOnlyList<RaffleParticipant>>(_logger, "listar quiénes participan", async () =>
        {
            if (await RosterOfAsync(eventId, false, cancellationToken) is not { } rosterId)
                return Result.Failure<IReadOnlyList<RaffleParticipant>, BaseError>(EventImageErrors.EventNotFound());

            var rule = await _context.Raffles.AsNoTracking()
                .Where(r => r.EventId == eventId)
                .Select(r => new { r.EligibilityMode, r.EligibilityIds, r.EarlyBirdMode, r.EarlyBirdUntil })
                .FirstOrDefaultAsync(cancellationToken);
            var ids = rule?.EligibilityIds ?? [];

            var rows = _context.RaffleParticipants.AsNoTracking().Where(p => p.EventId == rosterId);
            rows = rule?.EligibilityMode switch
            {
                RaffleEligibility.SessionsRegistered => rows.Where(p => _context.SessionRegistrations.Any(
                    r => r.ParticipantId == p.Id && r.CancelledAt == null && ids.Contains(r.SessionId))),
                RaffleEligibility.SessionsCheckedIn => rows.Where(p => _context.CheckIns.Any(
                    c => c.ParticipantId == p.Id && c.UndoneAt == null && c.SessionId != null && ids.Contains(c.SessionId.Value))),
                RaffleEligibility.Doors => rows.Where(p => _context.CheckIns.Any(
                    c => c.ParticipantId == p.Id && c.UndoneAt == null && c.DoorId != null && ids.Contains(c.DoorId.Value))),
                _ => requiresCheckIn ? rows.Where(p => p.CheckedIn) : rows,
            };

            // Puntual: entró por la puerta hasta la hora de corte.
            var until = rule?.EarlyBirdUntil;
            if (rule?.EarlyBirdMode == RaffleEarlyBird.Only)
                rows = rows.Where(p => p.CheckedIn && p.CheckedInAt <= until);

            var list = await rows.OrderBy(p => p.FullName).ThenBy(p => p.IdentityKey).ToListAsync(cancellationToken);
            if (rule?.EarlyBirdMode == RaffleEarlyBird.Double)
                foreach (var row in list.Where(p => p.CheckedIn && p.CheckedInAt <= until))
                    row.Tickets = Math.Min(row.Tickets * 2, RaffleParticipant.MaxTickets); // sin rastreo: no se guarda
            return Result.Success<IReadOnlyList<RaffleParticipant>, BaseError>(list.Select(MapToDomain).ToList());
        });
    }

    public Task<Result<IReadOnlyList<RaffleTicketChange>, BaseError>> ListTicketChangesAsync(
        Guid eventId,
        CancellationToken cancellationToken)
    {
        return DbResult.TryResultAsync<IReadOnlyList<RaffleTicketChange>>(_logger, "listar los cambios de boletos", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter: false, cancellationToken) is not { } rosterId)
                return Result.Failure<IReadOnlyList<RaffleTicketChange>, BaseError>(EventImageErrors.EventNotFound());

            // shortcut: los últimos 200, sin paginar; paginar cuando alguien necesite ver más atrás.
            var rows = await _context.RaffleTicketChanges
                .AsNoTracking()
                .Where(c => c.EventId == rosterId)
                .OrderByDescending(c => c.ChangedAt)
                .ThenBy(c => c.FullName)
                .Take(200)
                .Select(c => new RaffleTicketChange(
                    c.FullName, c.PreviousTickets, c.NewTickets, c.ChangedByName, c.Source, c.ChangedAt))
                .ToListAsync(cancellationToken);

            return Result.Success<IReadOnlyList<RaffleTicketChange>, BaseError>(rows);
        });
    }

    public Task<Result<RaffleParticipantImportResult, BaseError>> ImportAsync(
        Guid eventId,
        IReadOnlyList<RaffleParticipantInput> participants,
        bool replaceExisting,
        bool markCheckedIn,
        string source,
        DateTimeOffset now,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false,
        Guid? changedById = null,
        string? changedByName = null,
        bool allowOverPlanLimit = false,
        bool preserveExisting = false)
    {
        ArgumentNullException.ThrowIfNull(participants);

        return DbResult.TryResultAsync(_logger, "importar participantes del sorteo", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter, cancellationToken) is not { } rosterId)
                return Result.Failure<RaffleParticipantImportResult, BaseError>(EventImageErrors.EventNotFound());
            // Los sorteos de un evento comparten su padrón: se lee y se escribe el del padre.
            eventId = rosterId;

            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            await _context.AcquireRosterLockAsync(rosterId, cancellationToken);

            // Quien tiene facturas vivas no admite reemplazo ni boletos a mano: la anulación restaría de otra cuenta.
            var invoiced = (await _context.RaffleEntries.AsNoTracking()
                    .Where(e => e.EventId == rosterId && e.VoidedAt == null && e.Tickets > 0 && e.ParticipantId != null)
                    .Select(e => e.ParticipantId!.Value)
                    .Distinct()
                    .ToListAsync(cancellationToken))
                .ToHashSet();
            if (replaceExisting && invoiced.Count > 0)
                return Result.Failure<RaffleParticipantImportResult, BaseError>(EntryErrors.RosterHasEntries());

            List<RaffleParticipantData> existing;
            // Al reemplazar el padrón hay que recordar los boletos de antes de borrarlo.
            var ticketsBefore = new Dictionary<string, int>(StringComparer.Ordinal);
            if (replaceExisting)
            {
                ticketsBefore = await _context.RaffleParticipants
                    .Where(p => p.EventId == eventId && p.Tickets != 1)
                    .ToDictionaryAsync(p => p.IdentityKey, p => p.Tickets, StringComparer.Ordinal, cancellationToken);
                await _context.RaffleParticipants
                    .Where(p => p.EventId == eventId)
                    .ExecuteDeleteAsync(cancellationToken);
                existing = [];
            }
            else
            {
                existing = await _context.RaffleParticipants
                    .Where(p => p.EventId == eventId)
                    .ToListAsync(cancellationToken);
            }

            var byEmployeeCode = new Dictionary<string, RaffleParticipantData>(StringComparer.OrdinalIgnoreCase);
            var byEmail = new Dictionary<string, RaffleParticipantData>(StringComparer.Ordinal);
            var usedQrCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var usedTicketNumbers = new HashSet<string>(StringComparer.Ordinal);

            foreach (var row in existing)
            {
                if (row.EmailNormalized is not null)
                    byEmail[row.EmailNormalized] = row;
                usedQrCodes.Add(row.QrCode);
                if (!string.IsNullOrWhiteSpace(row.TicketNumber))
                    usedTicketNumbers.Add(row.TicketNumber);
                if (!string.IsNullOrWhiteSpace(row.EmployeeCode))
                    byEmployeeCode[row.EmployeeCode.Trim()] = row;
            }

            var normalizedSource = string.IsNullOrWhiteSpace(source) ? "manual" : source.Trim().ToLowerInvariant();
            var imported = 0;
            var updated = 0;
            var rejected = new List<RaffleParticipantImportRejection>();
            var weakQrCodes = 0;
            var rowNumber = 0;

            void RecordTickets(RaffleParticipantData row, int previous)
            {
                if (row.Tickets == previous)
                    return;
                _context.RaffleTicketChanges.Add(new RaffleTicketChangeData
                {
                    Id = Guid.NewGuid(),
                    EventId = row.EventId,
                    IdentityKey = row.IdentityKey,
                    FullName = row.FullName,
                    PreviousTickets = previous,
                    NewTickets = row.Tickets,
                    ChangedById = changedById,
                    ChangedByName = changedByName,
                    Source = normalizedSource,
                    ChangedAt = now,
                });
            }

            // A31: desactivar DetectChanges por fila para evitar O(n²) al importar 25.000 participantes.
            var previousAutoDetect = _context.ChangeTracker.AutoDetectChangesEnabled;
            _context.ChangeTracker.AutoDetectChangesEnabled = false;
            try
            {
                foreach (var raw in participants)
            {
                rowNumber++;
                var firstName = NormalizeNullable(raw.FirstName);
                var lastName = NormalizeNullable(raw.LastName);
                var fullName = NormalizeNullable(raw.FullName)
                    ?? NormalizeNullable($"{firstName} {lastName}");
                if (fullName is null)
                    continue;

                var employeeCode = NormalizeNullable(raw.EmployeeCode);
                var email = NormalizeNullable(raw.Email)?.ToLowerInvariant();
                var company = NormalizeNullable(raw.Company);
                var department = NormalizeNullable(raw.Department);
                var location = NormalizeNullable(raw.Location);
                var phone = NormalizeNullable(raw.Phone);
                var requestedQr = NormalizeNullable(raw.QrCode);
                if (requestedQr is not null && QrCodeStrength.IsWeak(requestedQr))
                    weakQrCodes++;

                // Sin correo ni ID no hay cómo reconocer a la persona: la fila se informa y el lote sigue.
                if (email is null && employeeCode is null)
                {
                    rejected.Add(new RaffleParticipantImportRejection(rowNumber, RaffleParticipantImportRejection.MissingEmailAndId));
                    continue;
                }

                if (raw.Tickets is < 1 or > RaffleParticipant.MaxTickets)
                {
                    rejected.Add(new RaffleParticipantImportRejection(rowNumber, RaffleParticipantImportRejection.InvalidTickets));
                    continue;
                }

                RaffleParticipantData? match = null;
                if (employeeCode is not null)
                    byEmployeeCode.TryGetValue(employeeCode, out match);
                // El correo solo une si no contradice el código: dos empleados con código distinto y
                // el mismo correo son dos personas, no una fusión que borra a la primera.
                if (match is null && email is not null
                    && byEmail.TryGetValue(email, out var byMail)
                    && (employeeCode is null || string.IsNullOrWhiteSpace(byMail.EmployeeCode)))
                    match = byMail;

                if (match is not null && preserveExisting)
                {
                    var before = match.Tickets;
                    var raise = raw.Tickets > before && !invoiced.Contains(match.Id);
                    var checkIn = raw.CheckedIn == true && !match.CheckedIn;
                    if (raise)
                        match.Tickets = raw.Tickets!.Value;
                    if (checkIn)
                    {
                        match.CheckedIn = true;
                        match.CheckedInAt = now;
                    }
                    if (raise || checkIn)
                    {
                        match.UpdatedAt = now;
                        RecordTickets(match, before);
                        updated++;
                    }
                    continue;
                }

                if (match is not null)
                {
                    if (raw.Tickets is { } requested && requested != match.Tickets && invoiced.Contains(match.Id))
                        return Result.Failure<RaffleParticipantImportResult, BaseError>(EntryErrors.RosterHasEntries());

                    match.FullName = fullName;
                    if (firstName is not null)
                        match.FirstName = firstName;
                    if (lastName is not null)
                        match.LastName = lastName;
                    if (company is not null)
                        match.Company = company;
                    if (department is not null)
                        match.Department = department;
                    if (location is not null)
                        match.Location = location;
                    if (phone is not null)
                        match.Phone = phone;
                    // Sin dato se conservan: una recarga sin la columna no borra los boletos.
                    var previousTickets = match.Tickets;
                    if (raw.Tickets is { } tickets)
                        match.Tickets = tickets;

                    if (employeeCode is not null && !string.Equals(match.EmployeeCode, employeeCode, StringComparison.OrdinalIgnoreCase))
                    {
                        if (!string.IsNullOrWhiteSpace(match.EmployeeCode))
                            byEmployeeCode.Remove(match.EmployeeCode.Trim());
                        match.EmployeeCode = employeeCode;
                        byEmployeeCode[employeeCode] = match;
                    }

                    if (email is not null && !string.Equals(match.EmailNormalized, email, StringComparison.Ordinal) && !byEmail.ContainsKey(email))
                    {
                        if (match.EmailNormalized is not null)
                            byEmail.Remove(match.EmailNormalized);
                        match.EmailNormalized = email;
                        byEmail[email] = match;
                    }

                    // La clave sigue al correo y al ID; una fila vieja sin ninguno conserva la suya.
                    match.IdentityKey = PersonIdentity.KeyFor(match.EmailNormalized, match.EmployeeCode) ?? match.IdentityKey;

                    if (requestedQr is not null
                        && !string.Equals(match.QrCode, requestedQr, StringComparison.OrdinalIgnoreCase)
                        && !usedQrCodes.Contains(requestedQr))
                    {
                        usedQrCodes.Remove(match.QrCode);
                        match.QrCode = requestedQr;
                        usedQrCodes.Add(requestedQr);
                    }

                    if (raw.CheckedIn.HasValue || markCheckedIn)
                    {
                        var nextCheckedIn = raw.CheckedIn ?? markCheckedIn;
                        match.CheckedIn = nextCheckedIn;
                        match.CheckedInAt = nextCheckedIn ? (match.CheckedInAt ?? now) : null;
                        if (nextCheckedIn)
                            match.InsideEvent = true;
                    }

                    var normalizedType = NormalizeNullable(raw.ParticipantType)?.ToLowerInvariant();
                    if (normalizedType is not null)
                        match.ParticipantType = normalizedType.Length > 40 ? normalizedType[..40] : normalizedType;

                    if (string.IsNullOrWhiteSpace(match.TicketNumber))
                    {
                        match.TicketNumber = TicketNumberGenerator.NextUnique(usedTicketNumbers);
                        usedTicketNumbers.Add(match.TicketNumber);
                    }

                    match.Source = normalizedSource;
                    match.UpdatedAt = now;
                    RecordTickets(match, previousTickets);
                    updated++;
                    continue;
                }

                // Un correo compartido (buzón de área, relleno como na@na.com) no puede tumbar la carga
                // por el índice único: el ID manda y el segundo entra sin ese correo.
                var finalEmail = email is not null && !byEmail.ContainsKey(email) ? email : null;
                var identityKey = PersonIdentity.KeyFor(finalEmail, employeeCode)!;
                var finalQrCode = ResolveUniqueQrCode(requestedQr, usedQrCodes);
                var ticketNumber = TicketNumberGenerator.NextUnique(usedTicketNumbers);
                var checkedIn = raw.CheckedIn ?? markCheckedIn;
                var participantType = NormalizeNullable(raw.ParticipantType)?.ToLowerInvariant();
                if (participantType is { Length: > 40 })
                    participantType = participantType[..40];

                var created = new RaffleParticipantData
                {
                    Id = Guid.NewGuid(),
                    EventId = eventId,
                    FullName = fullName,
                    FirstName = firstName,
                    LastName = lastName,
                    EmailNormalized = finalEmail,
                    IdentityKey = identityKey,
                    Company = company,
                    Department = department,
                    Location = location,
                    EmployeeCode = employeeCode,
                    Phone = phone,
                    QrCode = finalQrCode,
                    TicketNumber = ticketNumber,
                    Tickets = raw.Tickets ?? 1,
                    CheckedIn = checkedIn,
                    CheckedInAt = checkedIn ? now : null,
                    InsideEvent = checkedIn,
                    ParticipantType = participantType,
                    Source = normalizedSource,
                    CreatedAt = now,
                    UpdatedAt = now,
                };

                _context.RaffleParticipants.Add(created);
                RecordTickets(created, ticketsBefore.GetValueOrDefault(created.IdentityKey, 1));
                existing.Add(created);
                if (created.EmailNormalized is not null)
                    byEmail[created.EmailNormalized] = created;
                usedQrCodes.Add(created.QrCode);
                usedTicketNumbers.Add(created.TicketNumber);
                if (created.EmployeeCode is not null)
                    byEmployeeCode[created.EmployeeCode] = created;

                imported++;
                }

                _context.ChangeTracker.DetectChanges();
                await _context.SaveChangesAsync(cancellationToken);
            }
            finally
            {
                _context.ChangeTracker.AutoDetectChangesEnabled = previousAutoDetect;
            }

            // El cupo del plan se cuenta bajo el candado del padrón. Actualizar a quien ya está no suma.
            // Sin confirmar, la transacción deshace lo escrito.
            if (!allowOverPlanLimit && imported > 0)
            {
                var room = await _planLimits.CheckParticipantLimitAsync(
                    rosterId, existing.Count, existing.Count - imported, cancellationToken);
                if (room.IsFailure)
                    return Result.Failure<RaffleParticipantImportResult, BaseError>(room.Error);
                if (!room.Value.Allowed && room.Value.Limit is { } limit)
                    return Result.Failure<RaffleParticipantImportResult, BaseError>(
                        AccountErrors.PlanParticipantLimit(limit, room.Value.Remaining ?? 0));
            }

            await transaction.CommitAsync(cancellationToken);

            var domainList = existing
                .OrderBy(p => p.FullName, StringComparer.OrdinalIgnoreCase)
                .ThenBy(p => p.IdentityKey, StringComparer.Ordinal)
                .Select(MapToDomain)
                .ToList();

            return Result.Success<RaffleParticipantImportResult, BaseError>(
                new RaffleParticipantImportResult(imported, updated, domainList.Count, domainList, rejected, weakQrCodes));
        });
    }

    public Task<Result<Maybe<RaffleParticipant>, BaseError>> SetCheckInAsync(
        Guid eventId,
        string lookupCode,
        bool checkedIn,
        DateTimeOffset now,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false,
        string? doorName = null)
    {
        ArgumentNullException.ThrowIfNull(lookupCode);

        return DbResult.TryResultAsync<Maybe<RaffleParticipant>>(_logger, "registrar el check-in del participante", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter, cancellationToken) is not { } rosterId)
                return Result.Failure<Maybe<RaffleParticipant>, BaseError>(EventImageErrors.EventNotFound());
            // Los sorteos de un evento comparten su padrón: se lee y se escribe el del padre.
            eventId = rosterId;

            var normalized = lookupCode.Trim();
            if (normalized.Length == 0)
                return Result.Success<Maybe<RaffleParticipant>, BaseError>(Maybe<RaffleParticipant>.None);

            var target = await FindByLookupAsync(eventId, normalized, cancellationToken);
            if (target is null)
                return Result.Success<Maybe<RaffleParticipant>, BaseError>(Maybe<RaffleParticipant>.None);

            target.CheckedIn = checkedIn;
            if (checkedIn && target.CheckedInAt is null && !string.IsNullOrWhiteSpace(doorName))
                target.CheckedInDoorName = doorName.Trim().Length > 60 ? doorName.Trim()[..60] : doorName.Trim();
            if (!checkedIn)
                target.CheckedInDoorName = null;
            target.CheckedInAt = checkedIn ? (target.CheckedInAt ?? now) : null;
            target.UpdatedAt = now;

            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<Maybe<RaffleParticipant>, BaseError>(Maybe.From(MapToDomain(target)));
        });
    }

    public async Task<UnitResult<BaseError>> BulkSetCheckInAsync(
        Guid eventId,
        bool checkedIn,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var result = await DbResult.TryResultAsync<bool>(_logger, "actualizar check-in masivo del sorteo", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter: false, cancellationToken) is not { } rosterId)
                return Result.Failure<bool, BaseError>(EventImageErrors.EventNotFound());
            // Los sorteos de un evento comparten su padrón: se lee y se escribe el del padre.
            eventId = rosterId;

            // Un solo UPDATE en la base: no trae los 25.000 participantes a memoria.
            DateTimeOffset? checkedInAt = checkedIn ? now : null;
            await _context.RaffleParticipants
                .Where(p => p.EventId == eventId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(p => p.CheckedIn, checkedIn)
                    .SetProperty(p => p.CheckedInAt, p => checkedIn ? (p.CheckedInAt ?? checkedInAt) : null)
                    .SetProperty(p => p.UpdatedAt, now),
                    cancellationToken);

            return Result.Success<bool, BaseError>(true);
        });

        return result.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Error);
    }

    public async Task<UnitResult<BaseError>> RemoveAsync(
        Guid eventId,
        string emailOrCode,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(emailOrCode);

        var result = await DbResult.TryResultAsync<bool>(_logger, "quitar participante del sorteo", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter: false, cancellationToken) is not { } rosterId)
                return Result.Failure<bool, BaseError>(EventImageErrors.EventNotFound());
            // Los sorteos de un evento comparten su padrón: se lee y se escribe el del padre.
            eventId = rosterId;

            var normalized = emailOrCode.Trim();
            if (normalized.Length == 0)
                return Result.Success<bool, BaseError>(true);

            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            await _context.AcquireRosterLockAsync(rosterId, cancellationToken);

            var target = await FindByLookupAsync(eventId, normalized, cancellationToken);
            if (target is not null)
            {
                var removedAt = DateTimeOffset.UtcNow;
                await _context.RaffleEntries
                    .Where(e => e.ParticipantId == target.Id && e.VoidedAt == null)
                    .ExecuteUpdateAsync(
                        s => s.SetProperty(e => e.VoidedAt, removedAt).SetProperty(e => e.VoidReason, "participant_removed"),
                        cancellationToken);
                _context.RaffleParticipants.Remove(target);
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
            }

            return Result.Success<bool, BaseError>(true);
        });

        return result.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(result.Error);
    }

    /// <summary>
    /// El evento dueño del padrón: el padre si este es uno de sus sorteos, o el mismo. Nulo si el
    /// evento no existe (o es de otra cuenta).
    /// </summary>
    private async Task<Guid?> RosterOfAsync(Guid eventId, bool bypassAccountFilter, CancellationToken cancellationToken)
    {
        var events = bypassAccountFilter
            ? _context.Events.IgnoreQueryFilters().Where(e => e.DeletedAt == null)
            : _context.Events;
        var found = await events.AsNoTracking()
            .Where(e => e.Id == eventId)
            .Select(e => new { e.ParentEventId })
            .FirstOrDefaultAsync(cancellationToken);
        return found is null ? null : found.ParentEventId ?? eventId;
    }

    /// <inheritdoc />
    public Task<Result<int, BaseError>> CountByEventIdAsync(
        Guid eventId,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false) =>
        DbResult.TryAsync(_logger, "contar los participantes del sorteo", async () =>
        {
            if (await RosterOfAsync(eventId, bypassAccountFilter, cancellationToken) is not { } rosterId)
                return 0;

            return await _context.RaffleParticipants
                .AsNoTracking()
                .CountAsync(p => p.EventId == rosterId, cancellationToken);
        });

    /// <inheritdoc />
    public Task<Result<int, BaseError>> AddTicketsAsync(
        Guid eventId,
        string normalizedEmail,
        string fullName,
        string department,
        int deltaTickets,
        string source,
        DateTimeOffset now,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false,
        bool allowOverPlanLimit = false) =>
        DbResult.TryResultAsync(_logger, "sumar boletos al participante", async () =>
        {
            if (deltaTickets < 1)
                return Result.Failure<int, BaseError>(new BaseError("La cantidad de boletos a sumar debe ser positiva.", "TICKETS_INVALID", ErrorKind.Invalid));

            if (await RosterOfAsync(eventId, bypassAccountFilter, cancellationToken) is not { } rosterId)
                return Result.Failure<int, BaseError>(EventImageErrors.EventNotFound());

            var cleanEmail = normalizedEmail.Trim().ToLowerInvariant();

            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
            await _context.AcquireRosterLockAsync(rosterId, cancellationToken);

            var existing = await _context.RaffleParticipants
                .FirstOrDefaultAsync(p => p.EventId == rosterId && p.EmailNormalized == cleanEmail, cancellationToken);

            if (existing is not null)
            {
                var hasLiveEntries = await _context.RaffleEntries.AsNoTracking()
                    .AnyAsync(e => e.EventId == rosterId && e.ParticipantId == existing.Id && e.VoidedAt == null && e.Tickets > 0, cancellationToken);
                if (hasLiveEntries)
                    return Result.Failure<int, BaseError>(EntryErrors.RosterHasEntries());

                var previous = existing.Tickets;
                var next = Math.Min(previous + deltaTickets, RaffleParticipant.MaxTickets);
                if (next != previous)
                {
                    existing.Tickets = next;
                    existing.UpdatedAt = now;
                    _context.RaffleTicketChanges.Add(new RaffleTicketChangeData
                    {
                        Id = Guid.NewGuid(),
                        EventId = existing.EventId,
                        IdentityKey = existing.IdentityKey,
                        FullName = existing.FullName,
                        PreviousTickets = previous,
                        NewTickets = next,
                        Source = string.IsNullOrWhiteSpace(source) ? "manual" : source.Trim().ToLowerInvariant(),
                        ChangedAt = now,
                    });
                    await _context.SaveChangesAsync(cancellationToken);
                }

                await transaction.CommitAsync(cancellationToken);
                return Result.Success<int, BaseError>(next);
            }

            // Inserta dentro de la misma transacción con AcquireRosterLockAsync: dos peticiones
            // concurrentes para un correo nuevo se serializan y acumulan boletos sin pisarse.
            var initialTickets = Math.Min(deltaTickets, RaffleParticipant.MaxTickets);
            var normalizedSource = string.IsNullOrWhiteSpace(source) ? "manual" : source.Trim().ToLowerInvariant();
            var usedQrCodes = (await _context.RaffleParticipants.AsNoTracking()
                    .Where(p => p.EventId == rosterId)
                    .Select(p => p.QrCode)
                    .ToListAsync(cancellationToken))
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            var usedTicketNumbers = (await _context.RaffleParticipants.AsNoTracking()
                    .Where(p => p.EventId == rosterId && p.TicketNumber != null)
                    .Select(p => p.TicketNumber!)
                    .ToListAsync(cancellationToken))
                .ToHashSet(StringComparer.Ordinal);

            if (!allowOverPlanLimit)
            {
                var count = await _context.RaffleParticipants.CountAsync(p => p.EventId == rosterId, cancellationToken);
                var room = await _planLimits.CheckParticipantLimitAsync(rosterId, count + 1, count, cancellationToken);
                if (room.IsFailure)
                    return Result.Failure<int, BaseError>(room.Error);
                if (!room.Value.Allowed && room.Value.Limit is { } limit)
                    return Result.Failure<int, BaseError>(AccountErrors.PlanParticipantLimit(limit, room.Value.Remaining ?? 0));
            }

            var identityKey = PersonIdentity.KeyFor(cleanEmail, null)!;
            var created = new RaffleParticipantData
            {
                Id = Guid.NewGuid(),
                EventId = rosterId,
                FullName = fullName.Trim(),
                EmailNormalized = cleanEmail,
                IdentityKey = identityKey,
                Department = NormalizeNullable(department),
                QrCode = ResolveUniqueQrCode(null, usedQrCodes),
                TicketNumber = TicketNumberGenerator.NextUnique(usedTicketNumbers),
                Tickets = initialTickets,
                CheckedIn = true,
                CheckedInAt = now,
                Source = normalizedSource,
                CreatedAt = now,
                UpdatedAt = now,
            };
            _context.RaffleParticipants.Add(created);
            if (initialTickets != 1)
            {
                _context.RaffleTicketChanges.Add(new RaffleTicketChangeData
                {
                    Id = Guid.NewGuid(),
                    EventId = rosterId,
                    IdentityKey = identityKey,
                    FullName = created.FullName,
                    PreviousTickets = 0,
                    NewTickets = initialTickets,
                    Source = normalizedSource,
                    ChangedAt = now,
                });
            }

            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return Result.Success<int, BaseError>(initialTickets);
        });

    /// <summary>Busca por identificador, código QR, código de empleado o correo normalizado.</summary>
    private async Task<RaffleParticipantData?> FindByLookupAsync(
        Guid eventId,
        string normalizedLookup,
        CancellationToken cancellationToken)
    {
        var lower = normalizedLookup.ToLowerInvariant();
        var upper = normalizedLookup.ToUpperInvariant();
        var hasGuid = Guid.TryParse(normalizedLookup, out var participantId);

        var candidates = await _context.RaffleParticipants
            .Where(p => p.EventId == eventId && (
                (hasGuid && p.Id == participantId)
                || p.EmailNormalized == lower
                || p.QrCode == normalizedLookup
                || p.TicketNumber == normalizedLookup
                || p.EmployeeCode == normalizedLookup))
            .ToListAsync(cancellationToken);

        if (candidates.Count > 0)
            return candidates[0];

        // Sin distinguir mayúsculas, resuelto en SQL (upper/trim): antes cada QR desconocido en la
        // puerta traía el padrón entero a memoria.
        return await _context.RaffleParticipants
            .Where(p => p.EventId == eventId && (
                p.QrCode.ToUpper() == upper
                || p.TicketNumber.ToUpper() == upper
                || (p.EmployeeCode != null && p.EmployeeCode.Trim().ToUpper() == upper)))
            .FirstOrDefaultAsync(cancellationToken);
    }

    private static string ResolveUniqueQrCode(string? requestedQr, HashSet<string> usedQrCodes)
    {
        if (requestedQr is not null && !usedQrCodes.Contains(requestedQr))
            return requestedQr;

        string generated;
        do
        {
            generated = $"QR-{Convert.ToHexString(RandomNumberGenerator.GetBytes(8))}";
        }
        while (usedQrCodes.Contains(generated));

        return generated;
    }

    private static string? NormalizeNullable(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;
        return value.Trim();
    }

    private static RaffleParticipant MapToDomain(RaffleParticipantData data) => new(
        id: data.Id,
        eventId: data.EventId,
        fullName: data.FullName,
        email: data.EmailNormalized,
        company: data.Company,
        department: data.Department,
        employeeCode: data.EmployeeCode,
        phone: data.Phone,
        qrCode: data.QrCode,
        checkedIn: data.CheckedIn,
        checkedInAt: data.CheckedInAt,
        source: data.Source,
        createdAt: data.CreatedAt,
        updatedAt: data.UpdatedAt,
        ticketNumber: data.TicketNumber,
        firstName: data.FirstName,
        lastName: data.LastName,
        location: data.Location,
        identityKey: data.IdentityKey)
    {
        CheckedInDoorName = data.CheckedInDoorName,
        CheckedInByName = data.CheckedInByName,
        Tickets = data.Tickets,
        InsideEvent = data.InsideEvent,
        ParticipantType = data.ParticipantType,
    };
}

