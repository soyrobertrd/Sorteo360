using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Files;
using Sorteo360.Events.Core.Invoices;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>El portal público de facturas (S4). Aprobar suma boletos, así que vive con el resto de los boletos.</summary>
public sealed partial class RaffleParticipantRepository : IInvoiceRepository
{
    private const string PortalSource = "portal";

    public Task<Result<Maybe<InvoiceContext>, BaseError>> ResolvePublicAsync(Guid eventId, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "resolver el evento de la promoción", async () =>
        {
            var events = _context.Events.IgnoreQueryFilters().AsNoTracking().Where(e => e.DeletedAt == null);
            var found = await events.Where(e => e.Id == eventId)
                .Select(e => new { e.ParentEventId })
                .FirstOrDefaultAsync(ct);
            if (found is null)
                return Maybe<InvoiceContext>.None;
            var rosterId = found.ParentEventId ?? eventId;
            var owner = await events.Where(e => e.Id == rosterId)
                .Select(e => new { e.AccountId, e.Name })
                .FirstOrDefaultAsync(ct);
            return owner is null
                ? Maybe<InvoiceContext>.None
                : Maybe.From(new InvoiceContext(rosterId, owner.AccountId, owner.Name));
        });

    public Task<Result<Maybe<InvoicePromo>, BaseError>> GetPromoAsync(Guid rosterId, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "leer la promoción", async () =>
        {
            var row = await _context.InvoicePromos.AsNoTracking().FirstOrDefaultAsync(p => p.EventId == rosterId, ct);
            return row is null ? Maybe<InvoicePromo>.None : Maybe.From(ToPromo(row));
        });

    public Task<Result<InvoicePromo, BaseError>> SavePromoAsync(
        Guid rosterId, InvoicePromo promo, Guid userId, DateTimeOffset now, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "guardar la promoción", async () =>
        {
            var row = await _context.InvoicePromos.FirstOrDefaultAsync(p => p.EventId == rosterId, ct);
            if (row is null)
                _context.InvoicePromos.Add(row = new InvoicePromoData { EventId = rosterId });
            row.StartsAt = promo.StartsAt.ToUniversalTime();
            row.EndsAt = promo.EndsAt.ToUniversalTime();
            row.TermsText = promo.TermsText.Trim();
            row.DailyFlagThreshold = promo.DailyFlagThreshold;
            row.HighAmountFlag = promo.HighAmountFlag;
            row.UpdatedAt = now;
            row.UpdatedById = userId;
            await _context.SaveChangesAsync(ct);
            return ToPromo(row);
        });

    public Task<UnitResult<BaseError>> CheckCanSubmitAsync(NewInvoice invoice, CancellationToken ct) =>
        UnitAsync("revisar si la factura se puede recibir", async () =>
        {
            if (await AllRafflesStartedAsync(invoice.RosterId, ct))
                return InvoiceErrors.Closed();
            if (await _context.InvoiceSubmissions.AnyAsync(
                    s => s.EventId == invoice.RosterId && s.Ncf == invoice.Ncf && s.Status != InvoiceStatus.Rejected, ct)
                || await _context.RaffleEntries.AnyAsync(e => e.EventId == invoice.RosterId && e.Reference == invoice.Ncf, ct))
            {
                return InvoiceErrors.Duplicate();
            }

            // shortcut: sin bloqueo; unos envíos simultáneos pueden pasarse del tope por poco.
            if (await _context.InvoiceSubmissions.CountAsync(
                    s => s.EventId == invoice.RosterId && s.Status == InvoiceStatus.Pending, ct) >= InvoiceRules.MaxPendingPerEvent)
            {
                return InvoiceErrors.QueueFull();
            }

            var since = invoice.CreatedAt.AddDays(-1);
            var today = await _context.InvoiceSubmissions.CountAsync(
                s => s.EventId == invoice.RosterId && s.Cedula == invoice.Cedula && s.CreatedAt > since, ct);
            return today >= InvoiceRules.MaxPerDay ? InvoiceErrors.TooMany() : null;
        });

    public Task<UnitResult<BaseError>> AddAsync(NewInvoice invoice, Guid accountId, StoredFile file, CancellationToken ct) =>
        UnitAsync("registrar la factura", async () =>
        {
            var stored = StoredFileMapper.ToData(file);
            // El portal no tiene sesión: el archivo es de la cuenta dueña del evento.
            stored.AccountId = accountId;
            _context.StoredFiles.Add(stored);
            _context.InvoiceSubmissions.Add(new InvoiceSubmissionData
            {
                Id = invoice.Id,
                EventId = invoice.RosterId,
                TrackingCode = invoice.TrackingCode,
                Ncf = invoice.Ncf,
                Amount = invoice.Amount,
                FullName = invoice.FullName,
                Cedula = invoice.Cedula,
                Phone = invoice.Phone,
                Email = invoice.Email,
                Status = InvoiceStatus.Pending,
                FileId = file.Id,
                CreatedAt = invoice.CreatedAt,
            });
            await _context.SaveChangesAsync(ct);
            return null;
        });

    public Task<Result<Maybe<InvoiceStatusView>, BaseError>> GetStatusAsync(
        Guid rosterId, string trackingCode, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "consultar la factura", async () =>
        {
            var row = await _context.InvoiceSubmissions.AsNoTracking()
                .FirstOrDefaultAsync(s => s.EventId == rosterId && s.TrackingCode == trackingCode, ct);
            if (row is null)
                return Maybe<InvoiceStatusView>.None;
            var number = row.Status == InvoiceStatus.Approved
                ? await (
                    from entry in _context.RaffleEntries
                    join person in _context.RaffleParticipants on entry.ParticipantId equals (Guid?)person.Id
                    where entry.EventId == rosterId && entry.Reference == row.Ncf && entry.VoidedAt == null
                    select person.TicketNumber).FirstOrDefaultAsync(ct)
                : null;
            return Maybe.From(new InvoiceStatusView(
                row.TrackingCode, row.Ncf, row.Amount, row.Status, row.RejectReason, row.Tickets, number, row.CreatedAt));
        });

    public Task<Result<InvoiceQueue, BaseError>> ListAsync(Guid rosterId, string filter, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "listar las facturas", async () =>
        {
            var promo = await _context.InvoicePromos.AsNoTracking().FirstOrDefaultAsync(p => p.EventId == rosterId, ct);
            var all = _context.InvoiceSubmissions.AsNoTracking().Where(s => s.EventId == rosterId);
            var counts = await all.GroupBy(s => s.Status)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(g => g.Key, g => g.Count, ct);

            // shortcut: las alertas se calculan en memoria sobre hasta 2,000 pendientes; pasar a SQL si una cola no baja de ahí.
            var pending = await all.Where(s => s.Status == InvoiceStatus.Pending)
                .OrderBy(s => s.CreatedAt).Take(2_000).ToListAsync(ct);
            var reviewed = filter is InvoiceStatus.Approved or InvoiceStatus.Rejected;
            var shown = reviewed
                ? await all.Where(s => s.Status == filter).OrderByDescending(s => s.CreatedAt).Take(500).ToListAsync(ct)
                : pending;

            var cedulas = pending.Select(s => s.Cedula).Distinct().ToList();
            var ncfs = pending.Select(s => s.Ncf).Distinct().ToList();
            var history = await all.Where(s => cedulas.Contains(s.Cedula))
                .Select(s => new { s.Cedula, s.CreatedAt }).ToListAsync(ct);
            var rejected = (await all.Where(s => s.Status == InvoiceStatus.Rejected && ncfs.Contains(s.Ncf))
                .Select(s => s.Ncf).ToListAsync(ct)).ToHashSet(StringComparer.Ordinal);
            var registered = (await _context.RaffleEntries.AsNoTracking()
                .Where(e => e.EventId == rosterId && ncfs.Contains(e.Reference))
                .Select(e => e.Reference).ToListAsync(ct)).ToHashSet(StringComparer.Ordinal);

            // Quién más usa esas cédulas: el padrón y las otras facturas no rechazadas.
            var emails = pending.Select(s => s.Email).Distinct().ToList();
            var holders = await _context.RaffleParticipants.AsNoTracking()
                .Where(p => p.EventId == rosterId
                    && (cedulas.Contains(p.EmployeeCode!) || emails.Contains(p.EmailNormalized!)))
                .Select(p => new { p.EmployeeCode, p.FullName, p.EmailNormalized })
                .ToListAsync(ct);
            var senders = await all.Where(s => s.Status != InvoiceStatus.Rejected && cedulas.Contains(s.Cedula))
                .Select(s => new { s.Cedula, s.FullName, s.Email }).ToListAsync(ct);

            bool Mismatch(InvoiceSubmissionData s) =>
                holders.Any(h => (h.EmployeeCode == s.Cedula || (string.IsNullOrWhiteSpace(h.EmployeeCode) && h.EmailNormalized == s.Email))
                    && !InvoiceRules.SamePerson(h.FullName, h.EmailNormalized, s.FullName, s.Email))
                || senders.Any(o => o.Cedula == s.Cedula && !InvoiceRules.SamePerson(o.FullName, o.Email, s.FullName, s.Email));

            List<string> Flags(InvoiceSubmissionData s)
            {
                var flags = new List<string>();
                if (s.Status != InvoiceStatus.Pending)
                    return flags;
                if (promo?.HighAmountFlag is { } high && s.Amount > high)
                    flags.Add(InvoiceFlags.HighAmount);
                if (promo?.DailyFlagThreshold is { } limit && history.Count(h =>
                        h.Cedula == s.Cedula && h.CreatedAt > s.CreatedAt.AddDays(-1) && h.CreatedAt <= s.CreatedAt) > limit)
                {
                    flags.Add(InvoiceFlags.ManyToday);
                }

                if (registered.Contains(s.Ncf) || rejected.Contains(s.Ncf))
                    flags.Add(InvoiceFlags.RepeatedNcf);
                if (Mismatch(s))
                    flags.Add(InvoiceFlags.HolderMismatch);
                return flags;
            }

            InvoiceQueueItem Item(InvoiceSubmissionData s) => new(
                s.Id, s.Ncf, s.Amount, s.FullName, s.Cedula, s.Phone, s.Email, s.Status, s.RejectReason, s.Tickets,
                s.CreatedAt, Flags(s));

            var suspicious = pending.Count(s => Flags(s).Count > 0);
            var items = shown.Select(Item);
            if (filter == "suspicious")
                items = items.Where(i => i.Flags.Count > 0);

            return new InvoiceQueue(
                counts.GetValueOrDefault(InvoiceStatus.Pending),
                counts.GetValueOrDefault(InvoiceStatus.Approved),
                counts.GetValueOrDefault(InvoiceStatus.Rejected),
                suspicious,
                items.ToList());
        });

    public Task<Result<Maybe<Guid>, BaseError>> GetFileIdAsync(Guid rosterId, Guid invoiceId, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "buscar la foto de la factura", async () =>
        {
            var id = await _context.InvoiceSubmissions.AsNoTracking()
                .Where(s => s.EventId == rosterId && s.Id == invoiceId && s.Status != InvoiceStatus.Rejected)
                .Select(s => (Guid?)s.FileId)
                .FirstOrDefaultAsync(ct);
            return id is { } file ? Maybe.From(file) : Maybe<Guid>.None;
        });

    public Task<Result<int, BaseError>> ApproveAsync(
        Guid rosterId, Guid invoiceId, string ncf, decimal amount, bool confirmHolder, Guid userId, string userName,
        int? maxParticipants, DateTimeOffset now, CancellationToken ct) =>
        DbResult.TryResultAsync<int>(_logger, "aprobar la factura", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(ct);
            await _context.AcquireRosterLockAsync(rosterId, ct);

            var row = await _context.InvoiceSubmissions.FirstOrDefaultAsync(s => s.EventId == rosterId && s.Id == invoiceId, ct);
            if (row is null)
                return Result.Failure<int, BaseError>(InvoiceErrors.NotFound());
            if (row.Status != InvoiceStatus.Pending)
                return Result.Failure<int, BaseError>(InvoiceErrors.AlreadyReviewed());
            if (ncf != row.Ncf && await _context.InvoiceSubmissions.AnyAsync(
                    s => s.EventId == rosterId && s.Id != invoiceId && s.Ncf == ncf && s.Status != InvoiceStatus.Rejected, ct))
            {
                return Result.Failure<int, BaseError>(InvoiceErrors.Duplicate());
            }

            // La misma búsqueda que decide a quién se le suman: si es otra persona, lo confirma quien revisa.
            var holder = await FindPersonAsync(rosterId, row.Email, row.Cedula, ct);
            if (!confirmHolder && holder is not null
                && !InvoiceRules.SamePerson(holder.FullName, holder.EmailNormalized, row.FullName, row.Email))
            {
                return Result.Failure<int, BaseError>(InvoiceErrors.HolderMismatch(holder.FullName, holder.EmailNormalized));
            }

            var input = new EntryInput(ncf, amount, null, new EntryPerson(row.FullName, row.Email, row.Cedula, row.Phone));
            var outcome = (await ApplyLockedAsync(
                rosterId, Guid.Empty, $"Portal: {userName}", PortalSource, [input], maxParticipants, now, ct))[0];
            // "duplicate" es otra fuente (la API) con el mismo comprobante: tampoco suma dos veces.
            if (outcome.Status != EntryOutcome.Accepted)
                return Result.Failure<int, BaseError>(EntryRejection(outcome.Code));

            row.Ncf = ncf;
            row.Amount = amount;
            row.Status = InvoiceStatus.Approved;
            row.Tickets = outcome.Tickets;
            row.ReviewedAt = now;
            row.ReviewedById = userId;
            await _context.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return Result.Success<int, BaseError>(outcome.Tickets);
        });

    public Task<Result<string, BaseError>> RejectAsync(
        Guid rosterId, Guid invoiceId, string reason, Guid userId, DateTimeOffset now, CancellationToken ct) =>
        DbResult.TryResultAsync<string>(_logger, "rechazar la factura", async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(ct);
            await _context.AcquireRosterLockAsync(rosterId, ct);

            var row = await _context.InvoiceSubmissions.FirstOrDefaultAsync(s => s.EventId == rosterId && s.Id == invoiceId, ct);
            if (row is null)
                return Result.Failure<string, BaseError>(InvoiceErrors.NotFound());
            if (row.Status != InvoiceStatus.Pending)
                return Result.Failure<string, BaseError>(InvoiceErrors.AlreadyReviewed());
            row.Status = InvoiceStatus.Rejected;
            row.RejectReason = reason;
            row.ReviewedAt = now;
            row.ReviewedById = userId;
            await _context.SaveChangesAsync(ct);
            var key = await _context.StoredFiles.IgnoreQueryFilters()
                .Where(f => f.Id == row.FileId).Select(f => f.StorageKey).SingleAsync(ct);
            await transaction.CommitAsync(ct);
            return Result.Success<string, BaseError>(key);
        });

    /// <summary><c>DbResult</c> para operaciones sin valor: el delegado devuelve el error o nulo.</summary>
    private async Task<UnitResult<BaseError>> UnitAsync(string operation, Func<Task<BaseError?>> action)
    {
        var result = await DbResult.TryResultAsync<bool>(_logger, operation, async () =>
            await action() is { } error
                ? Result.Failure<bool, BaseError>(error)
                : Result.Success<bool, BaseError>(true));
        return result.IsFailure ? UnitResult.Failure(result.Error) : UnitResult.Success<BaseError>();
    }

    private static BaseError EntryRejection(string? code) => code switch
    {
        EntryErrors.RaffleStarted => EntryErrors.Started(),
        EntryErrors.RuleMissing => new("Falta la regla de boletos por monto en este evento.", code, ErrorKind.Conflict),
        EntryErrors.ParticipantLimit => new("El padrón llegó al tope de participantes del plan.", code, ErrorKind.Conflict),
        EntryErrors.Invalid => new("Los datos de la factura no son válidos.", code, ErrorKind.Invalid),
        _ => new("Esa factura ya está registrada en los boletos del evento.", EntryErrors.ReferenceConflict, ErrorKind.Conflict),
    };

    private static InvoicePromo ToPromo(InvoicePromoData p) =>
        new(p.StartsAt, p.EndsAt, p.TermsText, p.DailyFlagThreshold, p.HighAmountFlag);
}
