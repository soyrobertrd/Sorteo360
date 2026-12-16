using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Errors;
using Sorteo360.Events.Core.Files;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.Files;

namespace Sorteo360.Events.Core.Invoices;

/// <summary>Las reglas de la promoción por facturas. El valor del boleto y los topes son los de <c>entry_rule</c>.</summary>
public sealed record InvoicePromo(
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string TermsText,
    int? DailyFlagThreshold = null,
    decimal? HighAmountFlag = null)
{
    public bool IsOpen(DateTimeOffset now) => now >= StartsAt && now <= EndsAt;
}

public sealed record InvoiceSubmissionInput(
    string? Ncf,
    decimal? Amount,
    string? FullName,
    string? Cedula,
    string? Phone,
    string? Email,
    bool ConsentAccepted);

/// <summary>Los datos ya validados y normalizados de una factura enviada.</summary>
public sealed record NewInvoice(
    Guid Id,
    Guid RosterId,
    string TrackingCode,
    string Ncf,
    decimal Amount,
    string FullName,
    string Cedula,
    string Phone,
    string Email,
    DateTimeOffset CreatedAt);

public sealed record InvoiceContext(Guid RosterId, Guid AccountId, string EventName);

/// <summary>Lo que ve quien envió la factura con su código: sin datos personales.</summary>
public sealed record InvoiceStatusView(
    string TrackingCode,
    string Ncf,
    decimal Amount,
    string Status,
    string? RejectReason,
    int Tickets,
    string? TicketNumber,
    DateTimeOffset CreatedAt);

public sealed record InvoiceQueueItem(
    Guid Id,
    string Ncf,
    decimal Amount,
    string FullName,
    string Cedula,
    string Phone,
    string Email,
    string Status,
    string? RejectReason,
    int Tickets,
    DateTimeOffset CreatedAt,
    IReadOnlyList<string> Flags);

public sealed record InvoiceQueue(int Pending, int Approved, int Rejected, int Suspicious, IReadOnlyList<InvoiceQueueItem> Items);

public static class InvoiceStatus
{
    public const string Pending = "pending";
    public const string Approved = "approved";
    public const string Rejected = "rejected";
}

public static class InvoiceFlags
{
    public const string HighAmount = "high_amount";
    public const string ManyToday = "many_today";
    public const string RepeatedNcf = "repeated_ncf";
    public const string HolderMismatch = "holder_mismatch";
}

public static class InvoiceErrors
{
    public static BaseError PromoNotFound() => new("No hay una promoción en este evento.", "INVOICE_PROMO_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError Closed() => new("La promoción no está recibiendo facturas.", "INVOICE_PROMO_CLOSED", ErrorKind.Conflict);

    public static BaseError Duplicate() => new("Esa factura ya está registrada.", "INVOICE_DUPLICATE", ErrorKind.Conflict);

    public static BaseError TooMany() => new(
        "Llegaste al máximo de facturas por hoy. Vuelve mañana.", "INVOICE_DAILY_LIMIT", ErrorKind.Conflict);

    public static BaseError QueueFull() => new(
        "Hay demasiadas facturas en revisión. Intenta más tarde.", "INVOICE_QUEUE_FULL", ErrorKind.Conflict);

    public static BaseError HolderMismatch(string fullName, string? email) => new(
        $"Los boletos irían a {fullName}{(email is null ? "" : $" ({email})")}, que ya está en el sorteo con esa cédula o correo y no coincide con quien envió la factura.",
        "INVOICE_HOLDER_MISMATCH", ErrorKind.Conflict);

    public static BaseError NotFound() => new("No hay una factura con esos datos.", "INVOICE_NOT_FOUND", ErrorKind.NotFound);

    public static BaseError AlreadyReviewed() => new("Esa factura ya fue revisada.", "INVOICE_ALREADY_REVIEWED", ErrorKind.Conflict);
}

public static partial class InvoiceRules
{
    public const long MaxFileBytes = 8 * 1024 * 1024;

    /// <summary>Tope duro por cédula y día, contra el abuso del almacenamiento (la alerta es configurable aparte).</summary>
    public const int MaxPerDay = 20;

    /// <summary>Tope de facturas sin revisar por evento: la cédula la escribe quien envía, así que no basta el tope por persona.</summary>
    public const int MaxPendingPerEvent = 1_000;

    private const string CodeAlphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

    // B + 10 dígitos (NCF) o E + 12 (comprobante electrónico).
    [GeneratedRegex("^(B[0-9]{10}|E[0-9]{12})$")]
    private static partial Regex NcfPattern();

    public static string NewTrackingCode() => "FAC-" + RandomNumberGenerator.GetString(CodeAlphabet, 10);

    public static string? NormalizeNcf(string? ncf)
    {
        var value = ncf?.Trim().ToUpperInvariant();
        return value is not null && NcfPattern().IsMatch(value) ? value : null;
    }

    /// <summary>Mismo nombre (sin mirar acentos ni mayúsculas) y, si la persona tiene correo, el mismo correo.</summary>
    public static bool SamePerson(string holderName, string? holderEmail, string name, string email) =>
        NameKey(holderName) == NameKey(name)
        && (holderEmail is null || string.Equals(holderEmail, email, StringComparison.OrdinalIgnoreCase));

    private static string NameKey(string name) => string.Join(' ', new string(name.Normalize(NormalizationForm.FormD)
            .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark).ToArray())
        .ToUpperInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries));

    public static bool IsValidAmount(decimal? amount) =>
        amount is > 0 and <= 1_000_000_000m && decimal.Round(amount.Value, 2) == amount.Value;

    private static string Digits(string? value) =>
        new((value ?? string.Empty).Where(c => c is not (' ' or '-' or '(' or ')' or '+')).ToArray());

    public static (Dictionary<string, string[]> Errors, NewInvoice? Invoice) Validate(
        InvoiceSubmissionInput input, Guid rosterId, DateTimeOffset now)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        var ncf = NormalizeNcf(input.Ncf);
        if (ncf is null)
            errors["ncf"] = ["El NCF no es válido (ejemplo: B0100000123)."];
        if (!IsValidAmount(input.Amount))
            errors["amount"] = ["El monto debe ser mayor que cero, con dos decimales como máximo."];
        var name = input.FullName?.Trim();
        if (name is not { Length: > 0 and <= 200 })
            errors["fullName"] = ["El nombre es obligatorio (hasta 200 caracteres)."];
        var cedula = Digits(input.Cedula);
        if (cedula.Length != 11 || !cedula.All(char.IsAsciiDigit))
            errors["cedula"] = ["La cédula tiene 11 dígitos."];
        var phone = Digits(input.Phone);
        if (phone.Length == 11 && phone[0] == '1')
            phone = phone[1..];
        if (phone.Length != 10 || !phone.All(char.IsAsciiDigit))
            errors["phone"] = ["El teléfono tiene 10 dígitos."];
        var email = input.Email?.Trim().ToLowerInvariant();
        if (email is not { Length: > 2 and <= 200 } || email.IndexOf('@', StringComparison.Ordinal) is < 1
            || email.EndsWith('@') || email.Any(char.IsWhiteSpace))
        {
            errors["email"] = ["El correo no es válido."];
        }

        if (!input.ConsentAccepted)
            errors["consentAccepted"] = ["Debes aceptar las bases de la promoción."];

        return errors.Count > 0
            ? (errors, null)
            : (errors, new NewInvoice(
                Guid.NewGuid(), rosterId, NewTrackingCode(), ncf!, input.Amount!.Value, name!, cedula, phone, email!, now));
    }

    public static Dictionary<string, string[]> Validate(InvoicePromo promo)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        if (promo.EndsAt <= promo.StartsAt)
            errors["endsAt"] = ["El cierre debe ser posterior al inicio."];
        if (promo.TermsText?.Trim() is not { Length: > 0 and <= 10_000 })
            errors["termsText"] = ["Las bases son obligatorias (hasta 10,000 caracteres)."];
        if (promo.DailyFlagThreshold is < 1)
            errors["dailyFlagThreshold"] = ["Debe ser al menos 1."];
        if (promo.HighAmountFlag is <= 0)
            errors["highAmountFlag"] = ["Debe ser mayor que cero."];
        return errors;
    }
}

public interface IInvoiceRepository
{
    /// <summary>Sin sesión: el evento (o su padre) y la cuenta dueña.</summary>
    Task<Result<Maybe<InvoiceContext>, BaseError>> ResolvePublicAsync(Guid eventId, CancellationToken ct);

    Task<Result<Maybe<InvoicePromo>, BaseError>> GetPromoAsync(Guid rosterId, CancellationToken ct);

    Task<Result<InvoicePromo, BaseError>> SavePromoAsync(Guid rosterId, InvoicePromo promo, Guid userId, DateTimeOffset now, CancellationToken ct);

    /// <summary>Rechaza de antemano lo que no vale la pena guardar: sorteo iniciado, NCF repetido o tope diario.</summary>
    Task<UnitResult<BaseError>> CheckCanSubmitAsync(NewInvoice invoice, CancellationToken ct);

    Task<UnitResult<BaseError>> AddAsync(NewInvoice invoice, Guid accountId, StoredFile file, CancellationToken ct);

    Task<Result<Maybe<InvoiceStatusView>, BaseError>> GetStatusAsync(Guid rosterId, string trackingCode, CancellationToken ct);

    Task<Result<InvoiceQueue, BaseError>> ListAsync(Guid rosterId, string filter, CancellationToken ct);

    Task<Result<Maybe<Guid>, BaseError>> GetFileIdAsync(Guid rosterId, Guid invoiceId, CancellationToken ct);

    /// <summary>Asigna los boletos y marca la factura en la misma transacción. Devuelve los boletos dados.</summary>
    Task<Result<int, BaseError>> ApproveAsync(
        Guid rosterId, Guid invoiceId, string ncf, decimal amount, bool confirmHolder, Guid userId, string userName,
        int? maxParticipants, DateTimeOffset now, CancellationToken ct);

    /// <summary>Devuelve la clave de almacenamiento de la foto, para borrarla.</summary>
    Task<Result<string, BaseError>> RejectAsync(
        Guid rosterId, Guid invoiceId, string reason, Guid userId, DateTimeOffset now, CancellationToken ct);
}

/// <summary>Recibe una factura del portal público: revisa el archivo por sus bytes, lo guarda y registra el envío.</summary>
public sealed class InvoiceSubmissionService(IInvoiceRepository invoices, IUploadPolicy uploads, IFileStore files)
{
    /// <summary>Rechaza y borra la foto: lo rechazado no ocupa disco ni conserva datos de más.</summary>
    public async Task<UnitResult<BaseError>> RejectAsync(
        Guid rosterId, Guid invoiceId, string reason, Guid userId, DateTimeOffset now, CancellationToken ct)
    {
        var rejected = await invoices.RejectAsync(rosterId, invoiceId, reason, userId, now, ct);
        if (rejected.IsFailure)
            return UnitResult.Failure(rejected.Error);
        await files.DiscardOrphanBytesAsync(rejected.Value);
        return UnitResult.Success<BaseError>();
    }

    public async Task<UnitResult<BaseError>> SubmitAsync(
        NewInvoice invoice, Guid accountId, Stream content, string fileName, string? contentType, CancellationToken ct)
    {
        var can = await invoices.CheckCanSubmitAsync(invoice, ct);
        if (can.IsFailure)
            return can;

        var inspected = await uploads.InspectAsync(content, fileName, contentType, ct);
        if (inspected.IsFailure)
            return UnitResult.Failure(inspected.Error);

        StoredFileLocation location;
        try
        {
            location = await files.SaveAsync(content, fileName, inspected.Value.ContentType, ct);
        }
        catch (FileStoreUnavailableException)
        {
            return UnitResult.Failure(FileErrors.FileStoreUnavailable());
        }

        var file = new StoredFile(
            id: Guid.NewGuid(),
            provider: location.Provider,
            storageKey: location.StorageKey,
            fileName: fileName,
            contentType: inspected.Value.ContentType,
            sizeBytes: location.SizeBytes,
            checksum: location.Checksum,
            missingSince: null,
            createdAt: invoice.CreatedAt,
            createdById: Guid.Empty);

        var added = await invoices.AddAsync(invoice, accountId, file, ct);
        if (added.IsFailure)
            await files.DiscardOrphanBytesAsync(location.StorageKey);
        return added;
    }
}
