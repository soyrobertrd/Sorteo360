using System.Security.Cryptography;
using System.Text;
using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Files;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Vendors;

/// <summary>
/// Proveedores del evento: quienes trabajan en él pero no participan en los sorteos (banquete,
/// sonido, montaje). Viven en tablas propias, así que nunca caen en un bombo; entran y salen por
/// las puertas que les tocan, en sus franjas.
/// </summary>
public static class VendorStatus
{
    public const string Invited = "invited";
    public const string Submitted = "submitted";
    public const string Approved = "approved";
    public const string Rejected = "rejected";

    public static bool IsDecision(string? s) => s is Approved or Rejected;
}

public static class VendorStaffStatus
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
    public const string Revoked = "revoked";

    public static bool IsDecision(string? s) => s is Approved or Rejected or Revoked or Pending;
}

public static class VendorAccessResult
{
    public const string Allowed = "allowed";
    public const string DeniedWindow = "denied_window";
    public const string DeniedDoor = "denied_door";
    public const string DeniedStatus = "denied_status";
    public const string Override = "override";
    public const string NotFound = "not_found";
}

public static class VendorDirection
{
    public const string In = "in";
    public const string Out = "out";
}

public sealed record Vendor(
    Guid Id,
    Guid EventId,
    string Name,
    string? TaxId,
    string? ServiceType,
    string? ContactName,
    string? ContactPhone,
    string? ContactEmail,
    string? Notes,
    string Status,
    int MaxStaff,
    DateTimeOffset? RegistrationDeadline,
    DateTimeOffset? PortalTokenExpiresAt,
    IReadOnlyList<Guid> WindowIds,
    DateTimeOffset CreatedAt);

public sealed record VendorWithCounts(Vendor Vendor, int Staff, int Approved, int Inside);

public sealed record VendorStaff(
    Guid Id,
    Guid VendorId,
    string FullName,
    string? IdNumber,
    string? Position,
    string? Phone,
    string? Plate,
    string Status,
    string CredentialCode,
    IReadOnlyList<Guid>? WindowIds,
    string? Note,
    Guid? PhotoFileId = null);

/// <summary>Un documento del proveedor (seguro, permiso, licencia) con su vencimiento.</summary>
public sealed record VendorDocument(
    Guid Id,
    Guid VendorId,
    string Name,
    DateOnly? ExpiresOn,
    Guid StoredFileId,
    string FileName,
    string ContentType,
    DateTimeOffset CreatedAt);

/// <summary>Un archivo que llega por HTTP: el contenido debe poder rebobinarse.</summary>
public sealed record VendorUpload(Stream Content, string FileName, string ContentType);

/// <summary>Un archivo del proveedor listo para servir sin sesión (el portal).</summary>
public sealed record VendorFile(string StorageKey, string FileName, string ContentType, string Checksum);

public sealed record VendorWindow(Guid Id, Guid EventId, string Name, DateTimeOffset StartsAt, DateTimeOffset EndsAt, IReadOnlyList<Guid> DoorIds);

public sealed record VendorAccessEntry(
    Guid Id,
    Guid EventId,
    Guid StaffId,
    string StaffName,
    Guid VendorId,
    string VendorName,
    Guid? DoorId,
    string? DoorName,
    string Direction,
    DateTimeOffset At,
    Guid ById,
    string? ByName,
    string Result,
    string? Note);

public sealed record VendorInput(
    string? Name,
    string? TaxId,
    string? ServiceType,
    string? ContactName,
    string? ContactPhone,
    string? ContactEmail,
    string? Notes,
    int? MaxStaff,
    DateTimeOffset? RegistrationDeadline,
    IReadOnlyList<Guid>? WindowIds);

public sealed record VendorStaffInput(string? FullName, string? IdNumber, string? Position, string? Phone, string? Plate);

/// <summary>El alta de un proveedor: el enlace del portal solo se ve esta vez (se guarda su hash).</summary>
public sealed record VendorCreated(Vendor Vendor, string PortalToken, bool Emailed = false);

/// <summary>Un enlace nuevo del portal y si salió por correo al contacto.</summary>
public sealed record VendorLink(string PortalToken, bool Emailed);

/// <summary>
/// Manda el enlace del portal al correo del contacto. Nunca lanza: devuelve <c>false</c> si el
/// correo no salió, y el organizador todavía tiene el enlace para copiarlo.
/// </summary>
public interface IVendorPortalNotifier
{
    Task<bool> SendPortalLinkAsync(Vendor vendor, string eventName, string portalToken, CancellationToken ct);
}

/// <summary>Lo que ve el portal del proveedor: su ficha, su personal y sus franjas.</summary>
public sealed record VendorPortalView(
    Vendor Vendor, string EventName, IReadOnlyList<VendorStaff> Staff, IReadOnlyList<VendorWindow> Windows, bool Editable,
    IReadOnlyList<VendorDocument>? Documents = null);

public sealed record VendorAccessOutcome(
    string Result,
    string? Direction,
    VendorStaff? Staff,
    Vendor? Vendor,
    string? WindowName,
    string Message,
    Guid? EntryId,
    IReadOnlyList<VendorWindow> Windows);

/// <summary>Quién de un proveedor está adentro; <c>OutsideWindow</c>, quienes siguen adentro sin una franja suya en curso.</summary>
public sealed record VendorInsideRow(Guid VendorId, string VendorName, IReadOnlyList<string> People, IReadOnlyList<string> OutsideWindow);

public static class VendorErrors
{
    public static BaseError Invalid(string message) => new(message, "VENDOR_INVALID", ErrorKind.Invalid);
    public static BaseError NotFound() => new("Ese proveedor no existe.", "VENDOR_NOT_FOUND", ErrorKind.NotFound);
    public static BaseError StaffNotFound() => new("Esa persona no es del proveedor.", "VENDOR_STAFF_NOT_FOUND", ErrorKind.NotFound);
    public static BaseError WindowNotFound() => new("Esa franja no existe.", "VENDOR_WINDOW_NOT_FOUND", ErrorKind.NotFound);
    public static BaseError PortalClosed() => new(
        "El enlace venció o el registro ya cerró. Pide uno nuevo al organizador.", "VENDOR_PORTAL_CLOSED", ErrorKind.NotFound);
    public static BaseError TooManyStaff(int max) => new(
        $"El proveedor puede registrar hasta {max} personas.", "VENDOR_STAFF_LIMIT", ErrorKind.Invalid);
    public static BaseError DocumentNotFound() => new("Ese documento no existe.", "VENDOR_DOCUMENT_NOT_FOUND", ErrorKind.NotFound);
    public static BaseError TooManyDocuments(int max) => new(
        $"El proveedor puede subir hasta {max} documentos.", "VENDOR_DOCUMENT_LIMIT", ErrorKind.Invalid);
    public static BaseError StorageQuotaExceeded(long maxBytes) => new(
        $"El proveedor alcanzó el tope de espacio ({maxBytes / (1024 * 1024)} MB).", "VENDOR_STORAGE_LIMIT", ErrorKind.Invalid);
    public static BaseError DuplicateId(string id) => new(
        $"El ID {id} ya está registrado en este evento.", "VENDOR_STAFF_DUPLICATE_ID", ErrorKind.Conflict);
}

/// <summary>Las reglas de la puerta para el personal de un proveedor, sin base de datos.</summary>
public static class VendorAccess
{
    /// <summary>Las franjas que valen para la persona: las suyas si tiene, si no las del proveedor.</summary>
    public static IReadOnlyList<VendorWindow> WindowsOf(VendorStaff staff, Vendor vendor, IReadOnlyList<VendorWindow> all)
    {
        var ids = staff.WindowIds is { Count: > 0 } own ? own : vendor.WindowIds;
        return all.Where(w => ids.Contains(w.Id)).OrderBy(w => w.StartsAt).ToList();
    }

    /// <summary>
    /// Decide entrada o salida. Sin dirección pedida, alterna según el último registro permitido. Una
    /// salida se registra siempre (sacar a alguien nunca se bloquea); la entrada revisa estado,
    /// franja y puerta, en ese orden.
    /// </summary>
    public static (string Result, string Direction, VendorWindow? Window, string Message) Decide(
        VendorStaff staff,
        Vendor vendor,
        IReadOnlyList<VendorWindow> windows,
        Guid? doorId,
        IReadOnlyDictionary<Guid, string> doorNames,
        DateTimeOffset now,
        string? lastDirection,
        string? requested)
    {
        var direction = requested is VendorDirection.In or VendorDirection.Out
            ? requested
            : lastDirection == VendorDirection.In ? VendorDirection.Out : VendorDirection.In;
        var mine = WindowsOf(staff, vendor, windows);
        var current = mine.FirstOrDefault(w => w.StartsAt <= now && now < w.EndsAt);

        if (direction == VendorDirection.Out)
            return (VendorAccessResult.Allowed, direction, current, "Salida registrada.");

        if (vendor.Status != VendorStatus.Approved || staff.Status != VendorStaffStatus.Approved)
        {
            var why = staff.Status == VendorStaffStatus.Revoked ? "Credencial revocada."
                : vendor.Status != VendorStatus.Approved ? "El proveedor no está aprobado."
                : "La persona no está aprobada.";
            return (VendorAccessResult.DeniedStatus, direction, null, why);
        }
        if (current is null)
        {
            // Las horas de sus franjas van aparte en la respuesta: la puerta las muestra en su zona.
            return (VendorAccessResult.DeniedWindow, direction, null,
                mine.Count == 0 ? "Fuera de horario: no tiene franjas asignadas." : "Fuera de horario.");
        }
        if (doorId is { } door && current.DoorIds.Count > 0 && !current.DoorIds.Contains(door))
        {
            var puertas = string.Join(", ", current.DoorIds.Select(d => doorNames.TryGetValue(d, out var n) ? n : "?"));
            return (VendorAccessResult.DeniedDoor, direction, current, $"Puerta no permitida. Puede entrar por: {puertas}.");
        }
        return (VendorAccessResult.Allowed, direction, current, $"{vendor.Name} · {current.Name} · entrada");
    }

    /// <summary>Agrupa a quienes están adentro por proveedor y marca a quien no tiene una franja suya en curso.</summary>
    public static IReadOnlyList<VendorInsideRow> Inside(
        IReadOnlyList<(VendorStaff Staff, Vendor Vendor)> people, IReadOnlyList<VendorWindow> windows, DateTimeOffset now) =>
        people.GroupBy(p => p.Vendor.Id)
            .Select(g => new VendorInsideRow(
                g.Key,
                g.First().Vendor.Name,
                g.Select(p => p.Staff.FullName).OrderBy(n => n).ToList(),
                g.Where(p => !WindowsOf(p.Staff, p.Vendor, windows).Any(w => w.StartsAt <= now && now < w.EndsAt))
                    .Select(p => p.Staff.FullName).OrderBy(n => n).ToList()))
            .OrderBy(r => r.VendorName)
            .ToList();

    public static string NewCredentialCode()
    {
        // Sin letras que se confundan (0/O, 1/I) para teclearlo si el QR no lee.
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var bytes = RandomNumberGenerator.GetBytes(10);
        var chars = bytes.Select(b => alphabet[b % alphabet.Length]).ToArray();
        return "V-" + new string(chars);
    }

    public static string NewPortalToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(24)).Replace('+', '-').Replace('/', '_').TrimEnd('=');

    public static string HashToken(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}

public interface IVendorRepository
{
    Task<Result<Maybe<(Guid RosterId, string EventName)>, BaseError>> RosterOfAsync(Guid eventId, CancellationToken ct);
    Task<Result<IReadOnlyList<VendorWithCounts>, BaseError>> ListAsync(Guid rosterId, CancellationToken ct);
    Task<Result<Maybe<Vendor>, BaseError>> GetAsync(Guid rosterId, Guid vendorId, CancellationToken ct);
    Task<Result<Vendor, BaseError>> AddAsync(Vendor vendor, string tokenHash, CancellationToken ct);
    Task<Result<Vendor, BaseError>> UpdateAsync(Vendor vendor, CancellationToken ct);
    Task<UnitResult<BaseError>> SetTokenAsync(Guid vendorId, string tokenHash, DateTimeOffset expiresAt, CancellationToken ct);
    Task<Result<bool, BaseError>> DeleteAsync(Guid rosterId, Guid vendorId, CancellationToken ct);

    /// <summary>El proveedor del enlace, sin filtro de cuenta: el portal no tiene sesión.</summary>
    Task<Result<Maybe<(Vendor Vendor, string EventName)>, BaseError>> FindByTokenAsync(string tokenHash, CancellationToken ct);

    Task<Result<IReadOnlyList<VendorStaff>, BaseError>> ListStaffAsync(Guid vendorId, CancellationToken ct);

    /// <summary>¿Ese ID ya es de alguien de otro proveedor del mismo evento?</summary>
    Task<Result<IReadOnlyList<string>, BaseError>> IdsTakenElsewhereAsync(Guid rosterId, Guid vendorId, IReadOnlyList<string> normalizedIds, CancellationToken ct);

    /// <summary>Reemplaza la lista del portal: conserva a quien sigue (por ID), agrega y quita a los pendientes.</summary>
    Task<Result<IReadOnlyList<VendorStaff>, BaseError>> ReplaceStaffAsync(Guid rosterId, Guid vendorId, IReadOnlyList<VendorStaffInput> staff, CancellationToken ct);

    Task<Result<Maybe<VendorStaff>, BaseError>> SetStaffStatusAsync(Guid vendorId, Guid staffId, string status, string? note, CancellationToken ct);

    /// <summary>Las franjas propias de la persona; <c>null</c> vuelve a las del proveedor.</summary>
    Task<Result<Maybe<VendorStaff>, BaseError>> SetStaffWindowsAsync(Guid vendorId, Guid staffId, IReadOnlyList<Guid>? windowIds, CancellationToken ct);

    /// <summary>Al aprobar al proveedor se aprueba a su personal pendiente.</summary>
    Task<UnitResult<BaseError>> ApprovePendingStaffAsync(Guid vendorId, CancellationToken ct);

    Task<Result<IReadOnlyList<VendorWindow>, BaseError>> ListWindowsAsync(Guid rosterId, CancellationToken ct);
    Task<Result<VendorWindow, BaseError>> AddWindowAsync(VendorWindow window, CancellationToken ct);
    Task<Result<bool, BaseError>> DeleteWindowAsync(Guid rosterId, Guid windowId, CancellationToken ct);

    /// <summary>La persona por su credencial (<c>V-…</c>) o su ID, con su proveedor.</summary>
    Task<Result<Maybe<(VendorStaff Staff, Vendor Vendor)>, BaseError>> FindStaffAsync(Guid rosterId, string code, CancellationToken ct);

    Task<Result<string?, BaseError>> LastDirectionAsync(Guid staffId, CancellationToken ct);
    Task<Result<Guid, BaseError>> AddEntryAsync(VendorAccessEntry entry, CancellationToken ct);
    Task<Result<IReadOnlyList<VendorAccessEntry>, BaseError>> LogAsync(Guid rosterId, Guid? vendorId, CancellationToken ct);

    /// <summary>Quién está adentro (su último registro permitido es una entrada), con su proveedor.</summary>
    Task<Result<IReadOnlyList<(VendorStaff Staff, Vendor Vendor)>, BaseError>> InsideAsync(Guid rosterId, CancellationToken ct);

    /// <summary>
    /// Borra IDs, teléfonos, placas y el enlace a la foto del personal de eventos que terminaron antes
    /// de <paramref name="cutoff"/>. Devuelve cuántas personas y las claves de las fotos, para borrar sus bytes.
    /// </summary>
    Task<Result<(int Count, IReadOnlyList<string> PhotoKeys), BaseError>> PurgePersonalDataAsync(DateOnly cutoff, CancellationToken ct);

    /// <summary>Pone (o quita, con <c>null</c>) la foto de una persona; el archivo nuevo se da de alta en la misma transacción y devuelve la clave de la foto reemplazada si había.</summary>
    Task<Result<Maybe<(VendorStaff Staff, string? ReplacedPhotoStorageKey)>, BaseError>> SetStaffPhotoAsync(Guid vendorId, Guid staffId, StoredFile? photo, CancellationToken ct);

    /// <summary>Espacio ocupado (en bytes) por las fotos del personal y los documentos activos del proveedor.</summary>
    Task<Result<long, BaseError>> StorageUsedBytesAsync(Guid vendorId, CancellationToken ct);

    Task<Result<IReadOnlyList<VendorDocument>, BaseError>> ListDocumentsAsync(Guid vendorId, CancellationToken ct);
    Task<UnitResult<BaseError>> AddDocumentAsync(VendorDocument document, StoredFile file, CancellationToken ct);
    /// <summary>Devuelve la clave de almacenamiento del archivo del documento borrado.</summary>
    Task<Result<Maybe<string>, BaseError>> DeleteDocumentAsync(Guid vendorId, Guid documentId, CancellationToken ct);

    /// <summary>Un archivo que es foto de alguien del proveedor o uno de sus documentos; sin filtro de cuenta (portal).</summary>
    Task<Result<Maybe<VendorFile>, BaseError>> FindVendorFileAsync(Guid vendorId, Guid fileId, CancellationToken ct);
}
