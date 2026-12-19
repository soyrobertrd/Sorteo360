using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Core.Errors;
using Sorteo360.Events.Core.Files;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.Files;

namespace Sorteo360.Events.Core.Vendors;

public sealed class VendorService
{
    public const int MaxStaffLimit = 500;

    /// <summary>El enlace del portal vale hasta la fecha límite más estos días (o 30 días sin fecha).</summary>
    public static readonly TimeSpan TokenGrace = TimeSpan.FromDays(3);

    private readonly IVendorRepository _repository;
    private readonly IDoorRepository _doors;
    private readonly TimeProvider _clock;
    private readonly IVendorPortalNotifier? _notifier;
    private readonly IFileStore? _fileStore;
    private readonly IUploadPolicy? _uploads;

    public const int MaxDocuments = 10;

    public VendorService(
        IVendorRepository repository,
        IDoorRepository doors,
        TimeProvider clock,
        IVendorPortalNotifier? notifier = null,
        IFileStore? fileStore = null,
        IUploadPolicy? uploads = null)
    {
        _repository = repository;
        _doors = doors;
        _clock = clock;
        _notifier = notifier;
        _fileStore = fileStore;
        _uploads = uploads;
    }

    /// <summary>Sin correo de contacto o sin notificador no se intenta: el enlace se copia a mano.</summary>
    private async Task<bool> EmailLinkAsync(bool sendEmail, Vendor vendor, string eventName, string token, CancellationToken ct) =>
        sendEmail && _notifier is not null && !string.IsNullOrWhiteSpace(vendor.ContactEmail)
        && await _notifier.SendPortalLinkAsync(vendor, eventName, token, ct);

    private async Task<Result<(Guid RosterId, string EventName), BaseError>> RosterAsync(Guid eventId, CancellationToken ct)
    {
        var roster = await _repository.RosterOfAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<(Guid, string), BaseError>(roster.Error);
        return roster.Value.HasValue
            ? roster.Value.Value
            : Result.Failure<(Guid, string), BaseError>(new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound));
    }

    private static string? Clean(string? s, int max) => string.IsNullOrWhiteSpace(s) ? null : s.Trim().Length > max ? s.Trim()[..max] : s.Trim();

    private DateTimeOffset TokenExpiry(DateTimeOffset? deadline) => (deadline ?? _clock.GetUtcNow().AddDays(27)) + TokenGrace;

    private static UnitResult<BaseError> Validate(VendorInput input)
    {
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 120)
            return UnitResult.Failure(VendorErrors.Invalid("El nombre del proveedor va de 1 a 120 caracteres."));
        if (input.MaxStaff is < 1 or > MaxStaffLimit)
            return UnitResult.Failure(VendorErrors.Invalid($"El máximo de personas va de 1 a {MaxStaffLimit}."));
        if (!string.IsNullOrWhiteSpace(input.ContactEmail) && !input.ContactEmail.Contains('@'))
            return UnitResult.Failure(VendorErrors.Invalid("El correo del contacto no es válido."));
        return UnitResult.Success<BaseError>();
    }

    public async Task<Result<IReadOnlyList<VendorWithCounts>, BaseError>> ListAsync(Guid eventId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        return roster.IsFailure ? Result.Failure<IReadOnlyList<VendorWithCounts>, BaseError>(roster.Error) : await _repository.ListAsync(roster.Value.RosterId, ct);
    }

    public async Task<Result<VendorCreated, BaseError>> CreateAsync(Guid eventId, VendorInput input, CancellationToken ct, bool sendEmail = false)
    {
        var valid = Validate(input);
        if (valid.IsFailure)
            return Result.Failure<VendorCreated, BaseError>(valid.Error);
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<VendorCreated, BaseError>(roster.Error);
        var token = VendorAccess.NewPortalToken();
        var vendor = new Vendor(
            Guid.NewGuid(), roster.Value.RosterId, input.Name!.Trim(), Clean(input.TaxId, 30), Clean(input.ServiceType, 60),
            Clean(input.ContactName, 120), Clean(input.ContactPhone, 30), Clean(input.ContactEmail, 200), Clean(input.Notes, 500),
            VendorStatus.Invited, input.MaxStaff ?? 20, input.RegistrationDeadline, TokenExpiry(input.RegistrationDeadline),
            input.WindowIds ?? [], _clock.GetUtcNow());
        var added = await _repository.AddAsync(vendor, VendorAccess.HashToken(token), ct);
        if (added.IsFailure)
            return Result.Failure<VendorCreated, BaseError>(added.Error);
        return new VendorCreated(added.Value, token, await EmailLinkAsync(sendEmail, added.Value, roster.Value.EventName, token, ct));
    }

    private async Task<Result<(Guid RosterId, Vendor Vendor, string EventName), BaseError>> FindAsync(Guid eventId, Guid vendorId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<(Guid, Vendor, string), BaseError>(roster.Error);
        var vendor = await _repository.GetAsync(roster.Value.RosterId, vendorId, ct);
        if (vendor.IsFailure)
            return Result.Failure<(Guid, Vendor, string), BaseError>(vendor.Error);
        return vendor.Value.HasValue
            ? (roster.Value.RosterId, vendor.Value.Value, roster.Value.EventName)
            : Result.Failure<(Guid, Vendor, string), BaseError>(VendorErrors.NotFound());
    }

    public async Task<Result<Vendor, BaseError>> UpdateAsync(Guid eventId, Guid vendorId, VendorInput input, CancellationToken ct)
    {
        var valid = Validate(input);
        if (valid.IsFailure)
            return Result.Failure<Vendor, BaseError>(valid.Error);
        var found = await FindAsync(eventId, vendorId, ct);
        if (found.IsFailure)
            return Result.Failure<Vendor, BaseError>(found.Error);
        var v = found.Value.Vendor;
        return await _repository.UpdateAsync(v with
        {
            Name = input.Name!.Trim(),
            TaxId = Clean(input.TaxId, 30),
            ServiceType = Clean(input.ServiceType, 60),
            ContactName = Clean(input.ContactName, 120),
            ContactPhone = Clean(input.ContactPhone, 30),
            ContactEmail = Clean(input.ContactEmail, 200),
            Notes = Clean(input.Notes, 500),
            MaxStaff = input.MaxStaff ?? v.MaxStaff,
            RegistrationDeadline = input.RegistrationDeadline,
            WindowIds = input.WindowIds ?? v.WindowIds,
        }, ct);
    }

    public async Task<UnitResult<BaseError>> DeleteAsync(Guid eventId, Guid vendorId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return UnitResult.Failure(roster.Error);
        var deleted = await _repository.DeleteAsync(roster.Value.RosterId, vendorId, ct);
        if (deleted.IsFailure)
            return UnitResult.Failure(deleted.Error);
        return deleted.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(VendorErrors.NotFound());
    }

    /// <summary>Un enlace nuevo: el anterior deja de servir.</summary>
    public async Task<Result<VendorLink, BaseError>> RegenerateTokenAsync(Guid eventId, Guid vendorId, CancellationToken ct, bool sendEmail = false)
    {
        var found = await FindAsync(eventId, vendorId, ct);
        if (found.IsFailure)
            return Result.Failure<VendorLink, BaseError>(found.Error);
        var token = VendorAccess.NewPortalToken();
        var set = await _repository.SetTokenAsync(vendorId, VendorAccess.HashToken(token), TokenExpiry(found.Value.Vendor.RegistrationDeadline), ct);
        if (set.IsFailure)
            return Result.Failure<VendorLink, BaseError>(set.Error);
        return new VendorLink(token, await EmailLinkAsync(sendEmail, found.Value.Vendor, found.Value.EventName, token, ct));
    }

    public async Task<Result<Vendor, BaseError>> DecideAsync(Guid eventId, Guid vendorId, string? status, CancellationToken ct)
    {
        if (!VendorStatus.IsDecision(status))
            return Result.Failure<Vendor, BaseError>(VendorErrors.Invalid("El proveedor se aprueba o se rechaza."));
        var found = await FindAsync(eventId, vendorId, ct);
        if (found.IsFailure)
            return Result.Failure<Vendor, BaseError>(found.Error);
        var updated = await _repository.UpdateAsync(found.Value.Vendor with { Status = status! }, ct);
        if (updated.IsSuccess && status == VendorStatus.Approved)
        {
            var approved = await _repository.ApprovePendingStaffAsync(vendorId, ct);
            if (approved.IsFailure)
                return Result.Failure<Vendor, BaseError>(approved.Error);
        }
        return updated;
    }

    public async Task<Result<IReadOnlyList<VendorStaff>, BaseError>> ListStaffAsync(Guid eventId, Guid vendorId, CancellationToken ct)
    {
        var found = await FindAsync(eventId, vendorId, ct);
        return found.IsFailure ? Result.Failure<IReadOnlyList<VendorStaff>, BaseError>(found.Error) : await _repository.ListStaffAsync(vendorId, ct);
    }

    public async Task<Result<VendorStaff, BaseError>> DecideStaffAsync(
        Guid eventId, Guid vendorId, Guid staffId, string? status, string? note, CancellationToken ct)
    {
        if (!VendorStaffStatus.IsDecision(status))
            return Result.Failure<VendorStaff, BaseError>(VendorErrors.Invalid("La persona se aprueba, se rechaza o se revoca."));
        var found = await FindAsync(eventId, vendorId, ct);
        if (found.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(found.Error);
        var set = await _repository.SetStaffStatusAsync(vendorId, staffId, status!, Clean(note, 300), ct);
        if (set.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(set.Error);
        return set.Value.HasValue ? set.Value.Value : Result.Failure<VendorStaff, BaseError>(VendorErrors.StaffNotFound());
    }

    /// <summary>Cambia las franjas de una persona; sin ninguna, vuelve a las de su proveedor.</summary>
    public async Task<Result<VendorStaff, BaseError>> SetStaffWindowsAsync(
        Guid eventId, Guid vendorId, Guid staffId, IReadOnlyList<Guid>? windowIds, CancellationToken ct)
    {
        var found = await FindAsync(eventId, vendorId, ct);
        if (found.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(found.Error);
        var ids = windowIds?.Distinct().ToList() ?? [];
        if (ids.Count > 0)
        {
            var windows = await _repository.ListWindowsAsync(found.Value.RosterId, ct);
            if (windows.IsFailure)
                return Result.Failure<VendorStaff, BaseError>(windows.Error);
            if (ids.Any(id => windows.Value.All(w => w.Id != id)))
                return Result.Failure<VendorStaff, BaseError>(VendorErrors.WindowNotFound());
        }
        var set = await _repository.SetStaffWindowsAsync(vendorId, staffId, ids.Count == 0 ? null : ids, ct);
        if (set.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(set.Error);
        return set.Value.HasValue ? set.Value.Value : Result.Failure<VendorStaff, BaseError>(VendorErrors.StaffNotFound());
    }

    public async Task<Result<IReadOnlyList<VendorWindow>, BaseError>> ListWindowsAsync(Guid eventId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        return roster.IsFailure ? Result.Failure<IReadOnlyList<VendorWindow>, BaseError>(roster.Error) : await _repository.ListWindowsAsync(roster.Value.RosterId, ct);
    }

    public async Task<Result<VendorWindow, BaseError>> AddWindowAsync(
        Guid eventId, string? name, DateTimeOffset startsAt, DateTimeOffset endsAt, IReadOnlyList<Guid>? doorIds, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Trim().Length > 60 || endsAt <= startsAt)
            return Result.Failure<VendorWindow, BaseError>(VendorErrors.Invalid("La franja necesita nombre (hasta 60) y un fin después del inicio."));
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<VendorWindow, BaseError>(roster.Error);
        return await _repository.AddWindowAsync(
            new VendorWindow(Guid.NewGuid(), roster.Value.RosterId, name.Trim(), startsAt, endsAt, doorIds ?? []), ct);
    }

    public async Task<UnitResult<BaseError>> DeleteWindowAsync(Guid eventId, Guid windowId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return UnitResult.Failure(roster.Error);
        var deleted = await _repository.DeleteWindowAsync(roster.Value.RosterId, windowId, ct);
        if (deleted.IsFailure)
            return UnitResult.Failure(deleted.Error);
        return deleted.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(VendorErrors.WindowNotFound());
    }

    // ---- Portal público ----

    private async Task<Result<(Vendor Vendor, string EventName), BaseError>> PortalAsync(string? token, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > 100)
            return Result.Failure<(Vendor, string), BaseError>(VendorErrors.PortalClosed());
        var found = await _repository.FindByTokenAsync(VendorAccess.HashToken(token.Trim()), ct);
        if (found.IsFailure)
            return Result.Failure<(Vendor, string), BaseError>(found.Error);
        if (found.Value.HasNoValue || found.Value.Value.Vendor.PortalTokenExpiresAt < _clock.GetUtcNow())
            return Result.Failure<(Vendor, string), BaseError>(VendorErrors.PortalClosed());
        return found.Value.Value;
    }

    private bool Editable(Vendor v) =>
        v.Status is not (VendorStatus.Approved or VendorStatus.Rejected)
        && (v.RegistrationDeadline is null || _clock.GetUtcNow() <= v.RegistrationDeadline);

    public async Task<Result<VendorPortalView, BaseError>> PortalViewAsync(string? token, CancellationToken ct)
    {
        var portal = await PortalAsync(token, ct);
        if (portal.IsFailure)
            return Result.Failure<VendorPortalView, BaseError>(portal.Error);
        var (vendor, eventName) = portal.Value;
        var staff = await _repository.ListStaffAsync(vendor.Id, ct);
        if (staff.IsFailure)
            return Result.Failure<VendorPortalView, BaseError>(staff.Error);
        var windows = await _repository.ListWindowsAsync(vendor.EventId, ct);
        if (windows.IsFailure)
            return Result.Failure<VendorPortalView, BaseError>(windows.Error);
        // Las del proveedor y las propias de alguien de su personal, para que cada credencial muestre las suyas.
        var ids = vendor.WindowIds.Concat(staff.Value.SelectMany(s => s.WindowIds ?? [])).ToHashSet();
        var documents = await _repository.ListDocumentsAsync(vendor.Id, ct);
        if (documents.IsFailure)
            return Result.Failure<VendorPortalView, BaseError>(documents.Error);
        return new VendorPortalView(
            vendor, eventName, staff.Value, windows.Value.Where(w => ids.Contains(w.Id)).ToList(), Editable(vendor), documents.Value);
    }

    /// <summary>
    /// La lista del portal: cada fila con nombre e ID; el ID no se repite en la lista ni en otro
    /// proveedor del evento. Con <paramref name="submit"/> pasa a "enviado para aprobación".
    /// </summary>
    public async Task<Result<VendorPortalView, BaseError>> PortalSaveAsync(
        string? token, IReadOnlyList<VendorStaffInput>? staff, bool submit, CancellationToken ct)
    {
        var portal = await PortalAsync(token, ct);
        if (portal.IsFailure)
            return Result.Failure<VendorPortalView, BaseError>(portal.Error);
        var vendor = portal.Value.Vendor;
        if (!Editable(vendor))
            return Result.Failure<VendorPortalView, BaseError>(VendorErrors.PortalClosed());

        var rows = staff ?? [];
        if (rows.Count > vendor.MaxStaff)
            return Result.Failure<VendorPortalView, BaseError>(VendorErrors.TooManyStaff(vendor.MaxStaff));
        var cleaned = new List<VendorStaffInput>();
        var seen = new HashSet<string>();
        foreach (var (row, i) in rows.Select((r, i) => (r, i + 1)))
        {
            var name = Clean(row.FullName, 120);
            var id = Clean(row.IdNumber, 30);
            if (name is null || id is null)
                return Result.Failure<VendorPortalView, BaseError>(VendorErrors.Invalid($"Fila {i}: faltan el nombre o el ID."));
            if (PersonText.NormalizeId(id) is not { } normalizedId)
                return Result.Failure<VendorPortalView, BaseError>(VendorErrors.Invalid($"Fila {i}: el ID no tiene letras ni números."));
            if (!seen.Add(normalizedId))
                return Result.Failure<VendorPortalView, BaseError>(VendorErrors.DuplicateId(id));
            cleaned.Add(new VendorStaffInput(name, id, Clean(row.Position, 60), Clean(row.Phone, 30), Clean(row.Plate, 15)));
        }
        var taken = await _repository.IdsTakenElsewhereAsync(vendor.EventId, vendor.Id, seen.ToList(), ct);
        if (taken.IsFailure)
            return Result.Failure<VendorPortalView, BaseError>(taken.Error);
        if (taken.Value.Count > 0)
            return Result.Failure<VendorPortalView, BaseError>(VendorErrors.DuplicateId(taken.Value[0]));

        var replaced = await _repository.ReplaceStaffAsync(vendor.EventId, vendor.Id, cleaned, ct);
        if (replaced.IsFailure)
            return Result.Failure<VendorPortalView, BaseError>(replaced.Error);
        if (submit)
        {
            if (cleaned.Count == 0)
                return Result.Failure<VendorPortalView, BaseError>(VendorErrors.Invalid("Agrega al menos una persona antes de enviar."));
            var updated = await _repository.UpdateAsync(vendor with { Status = VendorStatus.Submitted }, ct);
            if (updated.IsFailure)
                return Result.Failure<VendorPortalView, BaseError>(updated.Error);
        }
        return await PortalViewAsync(token, ct);
    }

    // ---- Puerta ----

    public async Task<Result<VendorAccessOutcome, BaseError>> AccessAsync(
        Guid eventId, string? code, Guid? doorId, string? direction, bool force, string? note,
        Guid byId, string? byName, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(code))
            return Result.Failure<VendorAccessOutcome, BaseError>(VendorErrors.Invalid("Falta el código."));
        if (force && string.IsNullOrWhiteSpace(note))
            return Result.Failure<VendorAccessOutcome, BaseError>(VendorErrors.Invalid("Para dejar pasar de todos modos hace falta una nota."));
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<VendorAccessOutcome, BaseError>(roster.Error);
        var rosterId = roster.Value.RosterId;

        var doors = await _doors.ListAsync(rosterId, ct);
        if (doors.IsFailure)
            return Result.Failure<VendorAccessOutcome, BaseError>(doors.Error);
        var door = doorId is { } d ? doors.Value.FirstOrDefault(x => x.Id == d) : null;
        if (doorId is not null && door is null)
            return Result.Failure<VendorAccessOutcome, BaseError>(DoorErrors.NotFound());

        var found = await _repository.FindStaffAsync(rosterId, code.Trim(), ct);
        if (found.IsFailure)
            return Result.Failure<VendorAccessOutcome, BaseError>(found.Error);
        if (found.Value.HasNoValue)
            return new VendorAccessOutcome(VendorAccessResult.NotFound, null, null, null, null, "No es personal de ningún proveedor del evento.", null, []);
        var (staff, vendor) = found.Value.Value;

        var windows = await _repository.ListWindowsAsync(rosterId, ct);
        if (windows.IsFailure)
            return Result.Failure<VendorAccessOutcome, BaseError>(windows.Error);
        var last = await _repository.LastDirectionAsync(staff.Id, ct);
        if (last.IsFailure)
            return Result.Failure<VendorAccessOutcome, BaseError>(last.Error);

        var now = _clock.GetUtcNow();
        var decision = VendorAccess.Decide(
            staff, vendor, windows.Value, doorId, doors.Value.ToDictionary(x => x.Id, x => x.Name), now, last.Value, direction);
        var result = decision.Result;
        var message = decision.Message;
        // Una puerta solo de participantes no deja entrar a un proveedor (salir sí: nunca se bloquea).
        if (result == VendorAccessResult.Allowed && decision.Direction == VendorDirection.In
            && door?.Audience == DoorAudience.Participants)
        {
            result = VendorAccessResult.DeniedDoor;
            message = "Esta puerta es solo para participantes: los proveedores entran por la suya.";
        }
        if (result != VendorAccessResult.Allowed && force)
        {
            result = VendorAccessResult.Override;
            message = $"Pasó de todos modos: {note!.Trim()}";
        }
        var entry = await _repository.AddEntryAsync(new VendorAccessEntry(
            Guid.NewGuid(), rosterId, staff.Id, staff.FullName, vendor.Id, vendor.Name, door?.Id, door?.Name,
            decision.Direction, now, byId, byName, result, Clean(note, 300)), ct);
        if (entry.IsFailure)
            return Result.Failure<VendorAccessOutcome, BaseError>(entry.Error);
        return new VendorAccessOutcome(
            result, decision.Direction, staff, vendor, decision.Window?.Name, message, entry.Value,
            VendorAccess.WindowsOf(staff, vendor, windows.Value));
    }

    public async Task<Result<IReadOnlyList<VendorAccessEntry>, BaseError>> LogAsync(Guid eventId, Guid? vendorId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        return roster.IsFailure ? Result.Failure<IReadOnlyList<VendorAccessEntry>, BaseError>(roster.Error) : await _repository.LogAsync(roster.Value.RosterId, vendorId, ct);
    }

    public async Task<Result<IReadOnlyList<VendorInsideRow>, BaseError>> InsideAsync(Guid eventId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<IReadOnlyList<VendorInsideRow>, BaseError>(roster.Error);
        var people = await _repository.InsideAsync(roster.Value.RosterId, ct);
        if (people.IsFailure)
            return Result.Failure<IReadOnlyList<VendorInsideRow>, BaseError>(people.Error);
        var windows = await _repository.ListWindowsAsync(roster.Value.RosterId, ct);
        return windows.IsFailure
            ? Result.Failure<IReadOnlyList<VendorInsideRow>, BaseError>(windows.Error)
            : Result.Success<IReadOnlyList<VendorInsideRow>, BaseError>(VendorAccess.Inside(people.Value, windows.Value, _clock.GetUtcNow()));
    }

    // ---------- Fotos del personal y documentos del proveedor ----------

    /// <summary>Tope de espacio por proveedor (fotos del personal + documentos): 50 MB.</summary>
    public const long MaxStorageBytesPerVendor = 50L * 1024 * 1024;

    private async Task<Result<long, BaseError>> CheckStorageQuotaAsync(Guid vendorId, CancellationToken ct)
    {
        var used = await _repository.StorageUsedBytesAsync(vendorId, ct);
        if (used.IsFailure)
            return used;
        return used.Value >= MaxStorageBytesPerVendor
            ? Result.Failure<long, BaseError>(VendorErrors.StorageQuotaExceeded(MaxStorageBytesPerVendor))
            : used;
    }

    /// <summary>
    /// Revisa el archivo por sus bytes (foto: solo imagen; documento: PDF o imagen) y lo guarda. Quien
    /// llama enlaza la ficha y, si el enlace falla, descarta los bytes.
    /// </summary>
    private async Task<Result<(StoredFile File, string StorageKey), BaseError>> SaveAsync(
        VendorUpload upload, bool imageOnly, Guid uploadedById, CancellationToken ct)
    {
        if (_fileStore is null || _uploads is null)
            return Result.Failure<(StoredFile, string), BaseError>(FileErrors.FileStoreUnavailable());
        var inspected = imageOnly
            ? await _uploads.InspectImageAsync(upload.Content, upload.FileName, upload.ContentType, ct)
            : await _uploads.InspectAsync(upload.Content, upload.FileName, upload.ContentType, ct);
        if (inspected.IsFailure)
            return Result.Failure<(StoredFile, string), BaseError>(inspected.Error);
        StoredFileLocation location;
        try
        {
            location = await _fileStore.SaveAsync(upload.Content, upload.FileName, inspected.Value.ContentType, ct);
        }
        catch (FileStoreUnavailableException)
        {
            return Result.Failure<(StoredFile, string), BaseError>(FileErrors.FileStoreUnavailable());
        }
        var file = new StoredFile(
            id: Guid.NewGuid(),
            provider: location.Provider,
            storageKey: location.StorageKey,
            fileName: upload.FileName,
            contentType: inspected.Value.ContentType,
            sizeBytes: location.SizeBytes,
            checksum: location.Checksum,
            missingSince: null,
            createdAt: _clock.GetUtcNow(),
            createdById: uploadedById);
        return (file, location.StorageKey);
    }

    private async Task<Result<VendorStaff, BaseError>> PhotoAsync(
        Guid vendorId, Guid staffId, VendorUpload upload, Guid uploadedById, CancellationToken ct)
    {
        var quota = await CheckStorageQuotaAsync(vendorId, ct);
        if (quota.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(quota.Error);
        var saved = await SaveAsync(upload, imageOnly: true, uploadedById, ct);
        if (saved.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(saved.Error);
        if (quota.Value + saved.Value.File.SizeBytes > MaxStorageBytesPerVendor)
        {
            await _fileStore!.DiscardOrphanBytesAsync(saved.Value.StorageKey);
            return Result.Failure<VendorStaff, BaseError>(VendorErrors.StorageQuotaExceeded(MaxStorageBytesPerVendor));
        }
        var set = await _repository.SetStaffPhotoAsync(vendorId, staffId, saved.Value.File, ct);
        if (set.IsFailure || set.Value.HasNoValue)
        {
            await _fileStore!.DiscardOrphanBytesAsync(saved.Value.StorageKey);
            return Result.Failure<VendorStaff, BaseError>(set.IsFailure ? set.Error : VendorErrors.StaffNotFound());
        }
        if (set.Value.Value.ReplacedPhotoStorageKey is { } oldKey && _fileStore is not null)
            await _fileStore.DiscardOrphanBytesAsync(oldKey);
        return set.Value.Value.Staff;
    }

    public async Task<Result<VendorStaff, BaseError>> SetStaffPhotoAsync(
        Guid eventId, Guid vendorId, Guid staffId, VendorUpload upload, Guid uploadedById, CancellationToken ct)
    {
        var found = await FindAsync(eventId, vendorId, ct);
        return found.IsFailure ? Result.Failure<VendorStaff, BaseError>(found.Error) : await PhotoAsync(vendorId, staffId, upload, uploadedById, ct);
    }

    /// <summary>Quita el enlace y descarta los bytes de la foto anterior.</summary>
    public async Task<Result<VendorStaff, BaseError>> RemoveStaffPhotoAsync(Guid eventId, Guid vendorId, Guid staffId, CancellationToken ct)
    {
        var found = await FindAsync(eventId, vendorId, ct);
        if (found.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(found.Error);
        var set = await _repository.SetStaffPhotoAsync(vendorId, staffId, null, ct);
        if (set.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(set.Error);
        if (set.Value.HasNoValue)
            return Result.Failure<VendorStaff, BaseError>(VendorErrors.StaffNotFound());
        if (set.Value.Value.ReplacedPhotoStorageKey is { } oldKey && _fileStore is not null)
            await _fileStore.DiscardOrphanBytesAsync(oldKey);
        return set.Value.Value.Staff;
    }

    /// <summary>El proveedor sube la foto de alguien de su lista mientras el enlace sirva; nunca de alguien revocado o rechazado.</summary>
    public async Task<Result<VendorStaff, BaseError>> PortalSetStaffPhotoAsync(string? token, Guid staffId, VendorUpload upload, CancellationToken ct)
    {
        var portal = await PortalAsync(token, ct);
        if (portal.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(portal.Error);
        var staff = await _repository.ListStaffAsync(portal.Value.Vendor.Id, ct);
        if (staff.IsFailure)
            return Result.Failure<VendorStaff, BaseError>(staff.Error);
        var person = staff.Value.FirstOrDefault(s => s.Id == staffId);
        if (person is null || person.Status is VendorStaffStatus.Revoked or VendorStaffStatus.Rejected)
            return Result.Failure<VendorStaff, BaseError>(VendorErrors.StaffNotFound());
        // La foto ya revisada no se cambia desde el portal: la puerta la muestra junto al verde.
        if (person.PhotoFileId is not null && (!Editable(portal.Value.Vendor) || person.Status == VendorStaffStatus.Approved))
            return Result.Failure<VendorStaff, BaseError>(VendorErrors.PortalClosed());
        return await PhotoAsync(portal.Value.Vendor.Id, staffId, upload, Guid.Empty, ct);
    }

    public async Task<Result<IReadOnlyList<VendorDocument>, BaseError>> ListDocumentsAsync(Guid eventId, Guid vendorId, CancellationToken ct)
    {
        var found = await FindAsync(eventId, vendorId, ct);
        return found.IsFailure ? Result.Failure<IReadOnlyList<VendorDocument>, BaseError>(found.Error) : await _repository.ListDocumentsAsync(vendorId, ct);
    }

    private async Task<Result<VendorDocument, BaseError>> AddDocumentCoreAsync(
        Guid vendorId, string? name, DateOnly? expiresOn, VendorUpload upload, Guid uploadedById, CancellationToken ct)
    {
        var title = Clean(name, 120) ?? Clean(Path.GetFileNameWithoutExtension(upload.FileName), 120);
        if (title is null)
            return Result.Failure<VendorDocument, BaseError>(VendorErrors.Invalid("El documento necesita un nombre."));
        var existing = await _repository.ListDocumentsAsync(vendorId, ct);
        if (existing.IsFailure)
            return Result.Failure<VendorDocument, BaseError>(existing.Error);
        if (existing.Value.Count >= MaxDocuments)
            return Result.Failure<VendorDocument, BaseError>(VendorErrors.TooManyDocuments(MaxDocuments));
        var quota = await CheckStorageQuotaAsync(vendorId, ct);
        if (quota.IsFailure)
            return Result.Failure<VendorDocument, BaseError>(quota.Error);
        var saved = await SaveAsync(upload, imageOnly: false, uploadedById, ct);
        if (saved.IsFailure)
            return Result.Failure<VendorDocument, BaseError>(saved.Error);
        if (quota.Value + saved.Value.File.SizeBytes > MaxStorageBytesPerVendor)
        {
            await _fileStore!.DiscardOrphanBytesAsync(saved.Value.StorageKey);
            return Result.Failure<VendorDocument, BaseError>(VendorErrors.StorageQuotaExceeded(MaxStorageBytesPerVendor));
        }
        var file = saved.Value.File;
        var document = new VendorDocument(Guid.NewGuid(), vendorId, title, expiresOn, file.Id, file.FileName, file.ContentType, file.CreatedAt);
        var added = await _repository.AddDocumentAsync(document, file, ct);
        if (added.IsFailure)
        {
            await _fileStore!.DiscardOrphanBytesAsync(saved.Value.StorageKey);
            return Result.Failure<VendorDocument, BaseError>(added.Error);
        }
        return document;
    }

    public async Task<Result<VendorDocument, BaseError>> AddDocumentAsync(
        Guid eventId, Guid vendorId, string? name, DateOnly? expiresOn, VendorUpload upload, Guid uploadedById, CancellationToken ct)
    {
        var found = await FindAsync(eventId, vendorId, ct);
        return found.IsFailure
            ? Result.Failure<VendorDocument, BaseError>(found.Error)
            : await AddDocumentCoreAsync(vendorId, name, expiresOn, upload, uploadedById, ct);
    }

    public async Task<UnitResult<BaseError>> DeleteDocumentAsync(Guid eventId, Guid vendorId, Guid documentId, CancellationToken ct)
    {
        var found = await FindAsync(eventId, vendorId, ct);
        if (found.IsFailure)
            return UnitResult.Failure(found.Error);
        return await RemoveDocumentAsync(vendorId, documentId, ct);
    }

    public async Task<Result<VendorDocument, BaseError>> PortalAddDocumentAsync(
        string? token, string? name, DateOnly? expiresOn, VendorUpload upload, CancellationToken ct)
    {
        var portal = await PortalAsync(token, ct);
        return portal.IsFailure
            ? Result.Failure<VendorDocument, BaseError>(portal.Error)
            : await AddDocumentCoreAsync(portal.Value.Vendor.Id, name, expiresOn, upload, Guid.Empty, ct);
    }

    public async Task<UnitResult<BaseError>> PortalDeleteDocumentAsync(string? token, Guid documentId, CancellationToken ct)
    {
        var portal = await PortalAsync(token, ct);
        if (portal.IsFailure)
            return UnitResult.Failure(portal.Error);
        return await RemoveDocumentAsync(portal.Value.Vendor.Id, documentId, ct);
    }

    /// <summary>Borra el documento y sus bytes: si quedan, el tope de espacio no acota nada.</summary>
    private async Task<UnitResult<BaseError>> RemoveDocumentAsync(Guid vendorId, Guid documentId, CancellationToken ct)
    {
        var deleted = await _repository.DeleteDocumentAsync(vendorId, documentId, ct);
        if (deleted.IsFailure)
            return UnitResult.Failure(deleted.Error);
        if (deleted.Value.HasNoValue)
            return UnitResult.Failure(VendorErrors.DocumentNotFound());
        if (_fileStore is not null)
            await _fileStore.DiscardOrphanBytesAsync(deleted.Value.Value);
        return UnitResult.Success<BaseError>();
    }

    /// <summary>Un archivo del proveedor para el portal, sin sesión: solo sus fotos y sus documentos.</summary>
    public async Task<Result<(VendorFile File, Stream Content), BaseError>> PortalFileAsync(string? token, Guid fileId, CancellationToken ct)
    {
        var portal = await PortalAsync(token, ct);
        if (portal.IsFailure)
            return Result.Failure<(VendorFile, Stream), BaseError>(portal.Error);
        var file = await _repository.FindVendorFileAsync(portal.Value.Vendor.Id, fileId, ct);
        if (file.IsFailure)
            return Result.Failure<(VendorFile, Stream), BaseError>(file.Error);
        if (file.Value.HasNoValue || _fileStore is null)
            return Result.Failure<(VendorFile, Stream), BaseError>(FileErrors.FileMissing());
        try
        {
            return (file.Value.Value, await _fileStore.OpenReadAsync(file.Value.Value.StorageKey, ct));
        }
        catch (FileNotFoundInStoreException)
        {
            return Result.Failure<(VendorFile, Stream), BaseError>(FileErrors.FileMissing());
        }
        catch (FileStoreUnavailableException)
        {
            return Result.Failure<(VendorFile, Stream), BaseError>(FileErrors.FileStoreUnavailable());
        }
    }
}
