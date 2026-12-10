using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.DemoRequests;

/// <summary>
/// Solicitudes de demo que llegan desde el landing, sin sesión. Son de la plataforma, no de una
/// cuenta de cliente: las ve y las atiende <c>platform-admin</c>.
/// </summary>
public static class DemoRequestStatus
{
    public const string New = "new";
    public const string Contacted = "contacted";
    public const string Closed = "closed";

    public static bool IsValid(string? s) => s is New or Contacted or Closed;
}

public sealed record DemoRequest(
    Guid Id,
    string FullName,
    string Company,
    string Email,
    string? Phone,
    string? EventType,
    DateOnly? EventDate,
    int? Attendees,
    string? Message,
    string Status,
    DateTimeOffset CreatedAt);

/// <summary>Lo que manda el formulario. <c>Website</c> es una trampa para bots: una persona no lo ve.</summary>
public sealed record DemoRequestInput(
    string? FullName,
    string? Company,
    string? Email,
    string? Phone,
    string? EventType,
    DateOnly? EventDate,
    int? Attendees,
    string? Message,
    string? Website);

public static class DemoRequestErrors
{
    public static BaseError Invalid(string message) => new(message, "DEMO_REQUEST_INVALID", ErrorKind.Invalid);
    public static BaseError NotFound() => new("Esa solicitud no existe.", "DEMO_REQUEST_NOT_FOUND", ErrorKind.NotFound);
}

public interface IDemoRequestRepository
{
    Task<UnitResult<BaseError>> AddAsync(DemoRequest request, CancellationToken ct);
    Task<Result<IReadOnlyList<DemoRequest>, BaseError>> ListAsync(string? status, CancellationToken ct);
    Task<Result<Maybe<DemoRequest>, BaseError>> SetStatusAsync(Guid id, string status, CancellationToken ct);
}

/// <summary>Avisa al equipo de una solicitud ya guardada. No falla: la solicitud queda aunque el correo no salga.</summary>
public interface IDemoRequestNotifier
{
    Task NotifyAsync(DemoRequest request, CancellationToken ct);
}

public sealed class DemoRequestService
{
    private readonly IDemoRequestRepository _repository;
    private readonly TimeProvider _clock;

    private readonly IDemoRequestNotifier? _notifier;

    public DemoRequestService(IDemoRequestRepository repository, TimeProvider clock, IDemoRequestNotifier? notifier = null)
    {
        _notifier = notifier;
        _repository = repository;
        _clock = clock;
    }

    private static string? Clean(string? s, int max)
    {
        var t = s?.Trim();
        return string.IsNullOrEmpty(t) ? null : t.Length > max ? t[..max] : t;
    }

    /// <summary>
    /// Guarda la solicitud. Si la trampa para bots viene llena, contesta igual que si la guardara
    /// (no le dice al bot que lo detectó) y no guarda nada.
    /// </summary>
    public async Task<UnitResult<BaseError>> CreateAsync(DemoRequestInput input, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(input.Website))
            return UnitResult.Success<BaseError>();
        var name = Clean(input.FullName, 120);
        var company = Clean(input.Company, 120);
        var email = Clean(input.Email, 200);
        if (name is null || company is null)
            return UnitResult.Failure(DemoRequestErrors.Invalid("Escribe tu nombre y el de tu empresa."));
        if (email is null || !email.Contains('@') || email.StartsWith('@') || email.EndsWith('@'))
            return UnitResult.Failure(DemoRequestErrors.Invalid("Escribe un correo válido."));
        if (input.Attendees is < 1 or > 1_000_000)
            return UnitResult.Failure(DemoRequestErrors.Invalid("La cantidad de personas no es válida."));
        var request = new DemoRequest(
            Guid.NewGuid(), name, company, email, Clean(input.Phone, 30), Clean(input.EventType, 60),
            input.EventDate, input.Attendees, Clean(input.Message, 2000), DemoRequestStatus.New, _clock.GetUtcNow());
        var added = await _repository.AddAsync(request, ct);
        if (added.IsSuccess && _notifier is not null)
            await _notifier.NotifyAsync(request, ct);
        return added;
    }

    public Task<Result<IReadOnlyList<DemoRequest>, BaseError>> ListAsync(string? status, CancellationToken ct) =>
        _repository.ListAsync(DemoRequestStatus.IsValid(status) ? status : null, ct);

    public async Task<Result<DemoRequest, BaseError>> SetStatusAsync(Guid id, string? status, CancellationToken ct)
    {
        if (!DemoRequestStatus.IsValid(status))
            return Result.Failure<DemoRequest, BaseError>(DemoRequestErrors.Invalid("El estado es nueva, contactada o cerrada."));
        var set = await _repository.SetStatusAsync(id, status!, ct);
        if (set.IsFailure)
            return Result.Failure<DemoRequest, BaseError>(set.Error);
        return set.Value.HasValue ? set.Value.Value : Result.Failure<DemoRequest, BaseError>(DemoRequestErrors.NotFound());
    }
}
