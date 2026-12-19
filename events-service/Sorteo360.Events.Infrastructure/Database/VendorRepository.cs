using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Core.Files;
using Sorteo360.Events.Core.Vendors;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Proveedores del evento. Todo se busca a partir del evento (que pasa el filtro de cuenta); el
/// portal entra por el hash de su enlace, sin sesión.
/// </summary>
public sealed class VendorRepository : IVendorRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<VendorRepository> _logger;

    public VendorRepository(EventsDbContext context, ILogger<VendorRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    private static Vendor Map(VendorData v) => new(
        v.Id, v.EventId, v.Name, v.TaxId, v.ServiceType, v.ContactName, v.ContactPhone, v.ContactEmail, v.Notes,
        v.Status, v.MaxStaff, v.RegistrationDeadline, v.PortalTokenExpiresAt, v.WindowIds, v.CreatedAt);

    private static VendorStaff Map(VendorStaffData s) => new(
        s.Id, s.VendorId, s.FullName, s.IdNumber, s.Position, s.Phone, s.Plate, s.Status, s.CredentialCode, s.WindowIds, s.Note, s.PhotoFileId);

    private static VendorWindow Map(VendorWindowData w) => new(w.Id, w.EventId, w.Name, w.StartsAt, w.EndsAt, w.DoorIds);

    public Task<Result<Maybe<(Guid RosterId, string EventName)>, BaseError>> RosterOfAsync(Guid eventId, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<(Guid, string)>>(_logger, "resolver el evento del proveedor", async () =>
        {
            var found = await _context.Events.AsNoTracking().Where(e => e.Id == eventId)
                .Select(e => new { e.ParentEventId, e.Name }).FirstOrDefaultAsync(ct);
            if (found is null)
                return Maybe<(Guid, string)>.None;
            if (found.ParentEventId is not { } parent)
                return Maybe.From((eventId, found.Name));
            var parentName = await _context.Events.AsNoTracking().Where(e => e.Id == parent).Select(e => e.Name).FirstOrDefaultAsync(ct);
            return Maybe.From((parent, parentName ?? found.Name));
        });

    /// <summary>El último registro que cuenta (permitido o pasado de todos modos) de cada persona.</summary>
    private IQueryable<VendorAccessLogData> LastValid(Guid rosterId) =>
        _context.VendorAccessLog.AsNoTracking()
            .Where(l => l.EventId == rosterId && (l.Result == VendorAccessResult.Allowed || l.Result == VendorAccessResult.Override))
            .Where(l => !_context.VendorAccessLog.Any(o => o.StaffId == l.StaffId
                && (o.Result == VendorAccessResult.Allowed || o.Result == VendorAccessResult.Override)
                && o.At > l.At));

    public Task<Result<IReadOnlyList<VendorWithCounts>, BaseError>> ListAsync(Guid rosterId, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<VendorWithCounts>>(_logger, "listar los proveedores", async () =>
        {
            var vendors = await _context.Vendors.AsNoTracking().Where(v => v.EventId == rosterId).OrderBy(v => v.Name).ToListAsync(ct);
            var staff = await _context.VendorStaff.AsNoTracking().Where(s => s.EventId == rosterId)
                .GroupBy(s => s.VendorId)
                .Select(g => new { g.Key, Total = g.Count(), Approved = g.Count(s => s.Status == VendorStaffStatus.Approved) })
                .ToDictionaryAsync(x => x.Key, ct);
            var inside = await LastValid(rosterId).Where(l => l.Direction == VendorDirection.In)
                .GroupBy(l => l.VendorId).Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count, ct);
            return vendors.Select(v => new VendorWithCounts(
                Map(v),
                staff.TryGetValue(v.Id, out var s) ? s.Total : 0,
                staff.TryGetValue(v.Id, out var a) ? a.Approved : 0,
                inside.GetValueOrDefault(v.Id))).ToList();
        });

    public Task<Result<Maybe<Vendor>, BaseError>> GetAsync(Guid rosterId, Guid vendorId, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<Vendor>>(_logger, "leer el proveedor", async () =>
        {
            var v = await _context.Vendors.AsNoTracking().FirstOrDefaultAsync(x => x.EventId == rosterId && x.Id == vendorId, ct);
            return v is null ? Maybe<Vendor>.None : Maybe.From(Map(v));
        });

    public Task<Result<Vendor, BaseError>> AddAsync(Vendor vendor, string tokenHash, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "crear el proveedor", async () =>
        {
            var data = new VendorData { Id = vendor.Id, EventId = vendor.EventId, PortalTokenHash = tokenHash, CreatedAt = vendor.CreatedAt };
            Copy(vendor, data);
            _context.Vendors.Add(data);
            await _context.SaveChangesAsync(ct);
            return Map(data);
        });

    private static void Copy(Vendor v, VendorData d)
    {
        d.Name = v.Name;
        d.TaxId = v.TaxId;
        d.ServiceType = v.ServiceType;
        d.ContactName = v.ContactName;
        d.ContactPhone = v.ContactPhone;
        d.ContactEmail = v.ContactEmail;
        d.Notes = v.Notes;
        d.Status = v.Status;
        d.MaxStaff = v.MaxStaff;
        d.RegistrationDeadline = v.RegistrationDeadline;
        d.PortalTokenExpiresAt = v.PortalTokenExpiresAt;
        d.WindowIds = v.WindowIds.ToList();
    }

    public Task<Result<Vendor, BaseError>> UpdateAsync(Vendor vendor, CancellationToken ct) =>
        DbResult.TryResultAsync(_logger, "actualizar el proveedor", async () =>
        {
            var data = await _context.Vendors.FirstOrDefaultAsync(v => v.Id == vendor.Id, ct);
            if (data is null)
                return Result.Failure<Vendor, BaseError>(VendorErrors.NotFound());
            Copy(vendor, data);
            await _context.SaveChangesAsync(ct);
            return Result.Success<Vendor, BaseError>(Map(data));
        });

    public async Task<UnitResult<BaseError>> SetTokenAsync(Guid vendorId, string tokenHash, DateTimeOffset expiresAt, CancellationToken ct)
    {
        var r = await DbResult.TryAsync(_logger, "renovar el enlace del proveedor", () =>
            _context.Vendors.Where(v => v.Id == vendorId).ExecuteUpdateAsync(s => s
                .SetProperty(v => v.PortalTokenHash, tokenHash)
                .SetProperty(v => v.PortalTokenExpiresAt, expiresAt), ct));
        return r.IsFailure ? UnitResult.Failure(r.Error) : UnitResult.Success<BaseError>();
    }

    public Task<Result<bool, BaseError>> DeleteAsync(Guid rosterId, Guid vendorId, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "borrar el proveedor", async () =>
            await _context.Vendors.Where(v => v.EventId == rosterId && v.Id == vendorId).ExecuteDeleteAsync(ct) > 0);

    public Task<Result<Maybe<(Vendor Vendor, string EventName)>, BaseError>> FindByTokenAsync(string tokenHash, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<(Vendor, string)>>(_logger, "abrir el portal del proveedor", async () =>
        {
            var found = await (
                from v in _context.Vendors.AsNoTracking()
                join e in _context.Events.IgnoreQueryFilters().AsNoTracking() on v.EventId equals e.Id
                where v.PortalTokenHash == tokenHash && e.DeletedAt == null
                select new { v, e.Name }).FirstOrDefaultAsync(ct);
            return found is null ? Maybe<(Vendor, string)>.None : Maybe.From((Map(found.v), found.Name));
        });

    public Task<Result<IReadOnlyList<VendorStaff>, BaseError>> ListStaffAsync(Guid vendorId, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<VendorStaff>>(_logger, "listar el personal del proveedor", async () =>
            (await _context.VendorStaff.AsNoTracking().Where(s => s.VendorId == vendorId).OrderBy(s => s.FullName).ToListAsync(ct))
            .Select(Map).ToList());

    public Task<Result<IReadOnlyList<string>, BaseError>> IdsTakenElsewhereAsync(
        Guid rosterId, Guid vendorId, IReadOnlyList<string> normalizedIds, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<string>>(_logger, "revisar IDs repetidos", async () =>
            await _context.VendorStaff.AsNoTracking()
                .Where(s => s.EventId == rosterId && s.VendorId != vendorId && s.IdNormalized != null && normalizedIds.Contains(s.IdNormalized))
                .Select(s => s.IdNumber ?? s.IdNormalized!)
                .ToListAsync(ct));

    public Task<Result<IReadOnlyList<VendorStaff>, BaseError>> ReplaceStaffAsync(
        Guid rosterId, Guid vendorId, IReadOnlyList<VendorStaffInput> staff, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<VendorStaff>>(_logger, "guardar el personal del proveedor", async () =>
        {
            var current = await _context.VendorStaff.Where(s => s.VendorId == vendorId).ToListAsync(ct);
            var byId = current.Where(s => s.IdNormalized != null).GroupBy(s => s.IdNormalized!).ToDictionary(g => g.Key, g => g.First());
            var keep = new HashSet<Guid>();
            foreach (var row in staff)
            {
                var norm = PersonText.NormalizeId(row.IdNumber);
                if (norm is not null && byId.TryGetValue(norm, out var existing))
                {
                    // Otro nombre en un aprobado es otra persona: se vuelve a revisar.
                    if (existing.Status == VendorStaffStatus.Approved && existing.FullName != row.FullName)
                        existing.Status = VendorStaffStatus.Pending;
                    existing.FullName = row.FullName!;
                    existing.IdNumber = row.IdNumber;
                    existing.Position = row.Position;
                    existing.Phone = row.Phone;
                    existing.Plate = row.Plate;
                    keep.Add(existing.Id);
                    continue;
                }
                var added = new VendorStaffData
                {
                    Id = Guid.NewGuid(),
                    VendorId = vendorId,
                    EventId = rosterId,
                    FullName = row.FullName!,
                    IdNumber = row.IdNumber,
                    IdNormalized = norm,
                    Position = row.Position,
                    Phone = row.Phone,
                    Plate = row.Plate,
                    Status = VendorStaffStatus.Pending,
                    CredentialCode = VendorAccess.NewCredentialCode(),
                    CreatedAt = DateTimeOffset.UtcNow,
                };
                _context.VendorStaff.Add(added);
                keep.Add(added.Id);
            }
            // Solo se quita a quien no se decidió aún: a un aprobado lo revoca el organizador.
            _context.VendorStaff.RemoveRange(current.Where(s => !keep.Contains(s.Id) && s.Status == VendorStaffStatus.Pending));
            await _context.SaveChangesAsync(ct);
            return (await _context.VendorStaff.AsNoTracking().Where(s => s.VendorId == vendorId).OrderBy(s => s.FullName).ToListAsync(ct))
                .Select(Map).ToList();
        });

    public Task<Result<Maybe<VendorStaff>, BaseError>> SetStaffStatusAsync(Guid vendorId, Guid staffId, string status, string? note, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<VendorStaff>>(_logger, "decidir sobre una persona del proveedor", async () =>
        {
            var s = await _context.VendorStaff.FirstOrDefaultAsync(x => x.VendorId == vendorId && x.Id == staffId, ct);
            if (s is null)
                return Maybe<VendorStaff>.None;
            s.Status = status;
            s.Note = note;
            await _context.SaveChangesAsync(ct);
            return Maybe.From(Map(s));
        });

    public Task<Result<Maybe<VendorStaff>, BaseError>> SetStaffWindowsAsync(Guid vendorId, Guid staffId, IReadOnlyList<Guid>? windowIds, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<VendorStaff>>(_logger, "cambiar las franjas de una persona del proveedor", async () =>
        {
            var s = await _context.VendorStaff.FirstOrDefaultAsync(x => x.VendorId == vendorId && x.Id == staffId, ct);
            if (s is null)
                return Maybe<VendorStaff>.None;
            s.WindowIds = windowIds?.ToList();
            await _context.SaveChangesAsync(ct);
            return Maybe.From(Map(s));
        });

    public async Task<UnitResult<BaseError>> ApprovePendingStaffAsync(Guid vendorId, CancellationToken ct)
    {
        var r = await DbResult.TryAsync(_logger, "aprobar el personal pendiente", () =>
            _context.VendorStaff.Where(s => s.VendorId == vendorId && s.Status == VendorStaffStatus.Pending)
                .ExecuteUpdateAsync(x => x.SetProperty(s => s.Status, VendorStaffStatus.Approved), ct));
        return r.IsFailure ? UnitResult.Failure(r.Error) : UnitResult.Success<BaseError>();
    }

    public Task<Result<IReadOnlyList<VendorWindow>, BaseError>> ListWindowsAsync(Guid rosterId, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<VendorWindow>>(_logger, "listar las franjas", async () =>
            (await _context.VendorWindows.AsNoTracking().Where(w => w.EventId == rosterId).OrderBy(w => w.StartsAt).ToListAsync(ct))
            .Select(Map).ToList());

    public Task<Result<VendorWindow, BaseError>> AddWindowAsync(VendorWindow window, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "crear la franja", async () =>
        {
            var data = new VendorWindowData
            {
                Id = window.Id,
                EventId = window.EventId,
                Name = window.Name,
                StartsAt = window.StartsAt,
                EndsAt = window.EndsAt,
                DoorIds = window.DoorIds.ToList(),
            };
            _context.VendorWindows.Add(data);
            await _context.SaveChangesAsync(ct);
            return Map(data);
        });

    public Task<Result<bool, BaseError>> DeleteWindowAsync(Guid rosterId, Guid windowId, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "borrar la franja", async () =>
            await _context.VendorWindows.Where(w => w.EventId == rosterId && w.Id == windowId).ExecuteDeleteAsync(ct) > 0);

    public Task<Result<Maybe<(VendorStaff Staff, Vendor Vendor)>, BaseError>> FindStaffAsync(Guid rosterId, string code, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<(VendorStaff, Vendor)>>(_logger, "buscar personal de proveedor", async () =>
        {
            var upper = code.Trim().ToUpperInvariant();
            var norm = PersonText.NormalizeId(code);
            var found = await (
                from s in _context.VendorStaff.AsNoTracking()
                join v in _context.Vendors.AsNoTracking() on s.VendorId equals v.Id
                where s.EventId == rosterId && (s.CredentialCode == upper || (norm != null && s.IdNormalized == norm))
                select new { s, v }).Take(2).ToListAsync(ct);
            // Un ID repetido entre proveedores no debería existir; si existe, no se adivina.
            return found.Count == 1 ? Maybe.From((Map(found[0].s), Map(found[0].v))) : Maybe<(VendorStaff, Vendor)>.None;
        });

    public Task<Result<string?, BaseError>> LastDirectionAsync(Guid staffId, CancellationToken ct) =>
        DbResult.TryAsync<string?>(_logger, "leer el último acceso", async () =>
            await _context.VendorAccessLog.AsNoTracking()
                .Where(l => l.StaffId == staffId && (l.Result == VendorAccessResult.Allowed || l.Result == VendorAccessResult.Override))
                .OrderByDescending(l => l.At).Select(l => l.Direction).FirstOrDefaultAsync(ct));

    public Task<Result<Guid, BaseError>> AddEntryAsync(VendorAccessEntry e, CancellationToken ct) =>
        DbResult.TryAsync(_logger, "registrar el acceso del proveedor", async () =>
        {
            _context.VendorAccessLog.Add(new VendorAccessLogData
            {
                Id = e.Id,
                EventId = e.EventId,
                StaffId = e.StaffId,
                VendorId = e.VendorId,
                DoorId = e.DoorId,
                DoorName = e.DoorName,
                Direction = e.Direction,
                At = e.At,
                ById = e.ById,
                ByName = e.ByName,
                Result = e.Result,
                Note = e.Note,
            });
            await _context.SaveChangesAsync(ct);
            return e.Id;
        });

    public Task<Result<IReadOnlyList<VendorAccessEntry>, BaseError>> LogAsync(Guid rosterId, Guid? vendorId, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<VendorAccessEntry>>(_logger, "leer los accesos de proveedores", async () =>
            await (
                from l in _context.VendorAccessLog.AsNoTracking()
                join s in _context.VendorStaff.AsNoTracking() on l.StaffId equals s.Id
                join v in _context.Vendors.AsNoTracking() on l.VendorId equals v.Id
                where l.EventId == rosterId && (vendorId == null || l.VendorId == vendorId)
                orderby l.At descending
                select new VendorAccessEntry(l.Id, l.EventId, l.StaffId, s.FullName, l.VendorId, v.Name, l.DoorId, l.DoorName,
                    l.Direction, l.At, l.ById, l.ByName, l.Result, l.Note))
            .Take(5000).ToListAsync(ct));

    public Task<Result<IReadOnlyList<(VendorStaff Staff, Vendor Vendor)>, BaseError>> InsideAsync(Guid rosterId, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<(VendorStaff Staff, Vendor Vendor)>>(_logger, "ver quién está adentro", async () =>
        {
            var rows = await (
                from l in LastValid(rosterId)
                join s in _context.VendorStaff.AsNoTracking() on l.StaffId equals s.Id
                join v in _context.Vendors.AsNoTracking() on l.VendorId equals v.Id
                where l.Direction == VendorDirection.In
                select new { s, v }).ToListAsync(ct);
            return rows.Select(r => (Map(r.s), Map(r.v))).ToList();
        });

    public Task<Result<(int Count, IReadOnlyList<string> PhotoKeys), BaseError>> PurgePersonalDataAsync(DateOnly cutoff, CancellationToken ct) =>
        DbResult.TryAsync<(int, IReadOnlyList<string>)>(_logger, "borrar datos personales de proveedores", async () =>
        {
            var due = _context.VendorStaff.Where(s => s.PurgedAt == null
                && _context.Events.IgnoreQueryFilters().Any(e => e.Id == s.EventId && e.EndDate < cutoff));
            var keys = await (
                from s in due
                join f in _context.StoredFiles.IgnoreQueryFilters() on s.PhotoFileId equals f.Id
                select f.StorageKey).ToListAsync(ct);
            var count = await due.ExecuteUpdateAsync(x => x
                .SetProperty(s => s.IdNumber, (string?)null)
                .SetProperty(s => s.IdNormalized, (string?)null)
                .SetProperty(s => s.Phone, (string?)null)
                .SetProperty(s => s.Plate, (string?)null)
                .SetProperty(s => s.PhotoFileId, (Guid?)null)
                .SetProperty(s => s.PurgedAt, DateTimeOffset.UtcNow), ct);
            return (count, keys);
        });

    /// <summary>La cuenta del evento: el portal no tiene sesión y el archivo tiene que quedar en la cuenta correcta.</summary>
    private Task<Guid> AccountOfVendorAsync(Guid vendorId, CancellationToken ct) =>
        (from v in _context.Vendors
         join e in _context.Events.IgnoreQueryFilters() on v.EventId equals e.Id
         where v.Id == vendorId
         select e.AccountId).FirstAsync(ct);

    private async Task AddFileAsync(Guid vendorId, StoredFile file, CancellationToken ct)
    {
        var data = StoredFileMapper.ToData(file);
        data.AccountId = await AccountOfVendorAsync(vendorId, ct);
        _context.StoredFiles.Add(data);
    }

    public Task<Result<Maybe<(VendorStaff Staff, string? ReplacedPhotoStorageKey)>, BaseError>> SetStaffPhotoAsync(
        Guid vendorId, Guid staffId, StoredFile? photo, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<(VendorStaff, string?)>>(_logger, "poner la foto de una persona del proveedor", async () =>
        {
            var s = await _context.VendorStaff.FirstOrDefaultAsync(x => x.VendorId == vendorId && x.Id == staffId, ct);
            if (s is null)
                return Maybe<(VendorStaff, string?)>.None;
            string? previousKey = null;
            if (s.PhotoFileId is { } prevId)
            {
                previousKey = await _context.StoredFiles.IgnoreQueryFilters().AsNoTracking()
                    .Where(f => f.Id == prevId)
                    .Select(f => f.StorageKey)
                    .FirstOrDefaultAsync(ct);
            }
            if (photo is not null)
                await AddFileAsync(vendorId, photo, ct);
            s.PhotoFileId = photo?.Id;
            await _context.SaveChangesAsync(ct);
            return Maybe.From((Map(s), previousKey));
        });

    public Task<Result<long, BaseError>> StorageUsedBytesAsync(Guid vendorId, CancellationToken ct) =>
        DbResult.TryAsync<long>(_logger, "calcular el espacio ocupado por un proveedor", async () =>
        {
            var photoBytes = await (
                from s in _context.VendorStaff.AsNoTracking()
                join f in _context.StoredFiles.IgnoreQueryFilters().AsNoTracking() on s.PhotoFileId equals f.Id
                where s.VendorId == vendorId
                select (long?)f.SizeBytes).SumAsync(ct) ?? 0L;
            var docBytes = await (
                from d in _context.VendorDocuments.AsNoTracking()
                join f in _context.StoredFiles.IgnoreQueryFilters().AsNoTracking() on d.StoredFileId equals f.Id
                where d.VendorId == vendorId
                select (long?)f.SizeBytes).SumAsync(ct) ?? 0L;
            return photoBytes + docBytes;
        });

    public Task<Result<IReadOnlyList<VendorDocument>, BaseError>> ListDocumentsAsync(Guid vendorId, CancellationToken ct) =>
        DbResult.TryAsync<IReadOnlyList<VendorDocument>>(_logger, "listar los documentos del proveedor", async () =>
            (await (
                from d in _context.VendorDocuments.AsNoTracking()
                join f in _context.StoredFiles.IgnoreQueryFilters().AsNoTracking() on d.StoredFileId equals f.Id
                where d.VendorId == vendorId
                orderby d.CreatedAt
                select new { d, f.FileName, f.ContentType }).ToListAsync(ct))
            .Select(x => new VendorDocument(x.d.Id, x.d.VendorId, x.d.Name, x.d.ExpiresOn, x.d.StoredFileId, x.FileName, x.ContentType, x.d.CreatedAt))
            .ToList());

    public async Task<UnitResult<BaseError>> AddDocumentAsync(VendorDocument document, StoredFile file, CancellationToken ct)
    {
        var r = await DbResult.TryAsync(_logger, "agregar un documento del proveedor", async () =>
        {
            await AddFileAsync(document.VendorId, file, ct);
            _context.VendorDocuments.Add(new VendorDocumentData
            {
                Id = document.Id,
                VendorId = document.VendorId,
                Name = document.Name,
                ExpiresOn = document.ExpiresOn,
                StoredFileId = document.StoredFileId,
                CreatedAt = document.CreatedAt,
            });
            return await _context.SaveChangesAsync(ct);
        });
        return r.IsFailure ? UnitResult.Failure(r.Error) : UnitResult.Success<BaseError>();
    }

    public Task<Result<Maybe<string>, BaseError>> DeleteDocumentAsync(Guid vendorId, Guid documentId, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<string>>(_logger, "borrar un documento del proveedor", async () =>
        {
            var document = _context.VendorDocuments.Where(d => d.VendorId == vendorId && d.Id == documentId);
            var key = await document
                .Join(_context.StoredFiles.IgnoreQueryFilters(), d => d.StoredFileId, f => f.Id, (_, f) => f.StorageKey)
                .FirstOrDefaultAsync(ct);
            return await document.ExecuteDeleteAsync(ct) > 0 && key is not null ? Maybe.From(key) : Maybe<string>.None;
        });

    public Task<Result<Maybe<VendorFile>, BaseError>> FindVendorFileAsync(Guid vendorId, Guid fileId, CancellationToken ct) =>
        DbResult.TryAsync<Maybe<VendorFile>>(_logger, "abrir un archivo del proveedor", async () =>
        {
            var owned = await _context.VendorStaff.AnyAsync(s => s.VendorId == vendorId && s.PhotoFileId == fileId, ct)
                || await _context.VendorDocuments.AnyAsync(d => d.VendorId == vendorId && d.StoredFileId == fileId, ct);
            if (!owned)
                return Maybe<VendorFile>.None;
            var f = await _context.StoredFiles.IgnoreQueryFilters().AsNoTracking().FirstOrDefaultAsync(x => x.Id == fileId, ct);
            return f is null ? Maybe<VendorFile>.None : Maybe.From(new VendorFile(f.StorageKey, f.FileName, f.ContentType, f.Checksum));
        });
}
