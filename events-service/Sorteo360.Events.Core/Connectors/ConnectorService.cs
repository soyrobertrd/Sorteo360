using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Connectors;

/// <summary>Configura, prueba y usa las conexiones con el sistema del cliente.</summary>
public sealed class ConnectorService : Sorteo360.Events.Core.Doors.IDoorLookup
{
    /// <summary>La puerta no espera más que esto al sistema del cliente.</summary>
    public static readonly TimeSpan LookupTimeout = TimeSpan.FromSeconds(3);

    public static readonly TimeSpan RosterTimeout = TimeSpan.FromSeconds(30);

    private readonly IConnectorRepository _repository;
    private readonly IConnectorHttp _http;
    private readonly IRaffleParticipantRepository _participants;
    private readonly TimeProvider _clock;

    public ConnectorService(
        IConnectorRepository repository,
        IConnectorHttp http,
        IRaffleParticipantRepository participants,
        TimeProvider clock)
    {
        _repository = repository;
        _http = http;
        _participants = participants;
        _clock = clock;
    }

    private async Task<Result<Guid, BaseError>> RosterAsync(Guid eventId, CancellationToken ct)
    {
        var roster = await _repository.RosterOfAsync(eventId, false, ct);
        if (roster.IsFailure)
            return Result.Failure<Guid, BaseError>(roster.Error);
        return roster.Value.HasValue
            ? Result.Success<Guid, BaseError>(roster.Value.Value)
            : Result.Failure<Guid, BaseError>(new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound));
    }

    public static UnitResult<BaseError> Validate(string kind, ConnectorInput input)
    {
        if (!ConnectorKind.IsValid(kind))
            return UnitResult.Failure(ConnectorErrors.Invalid("La conexión es lookup o roster_url."));
        var url = input.UrlTemplate?.Trim() ?? string.Empty;
        var sample = url.Replace("{id}", "123", StringComparison.Ordinal);
        if (url.Length is 0 or > 500 || !Uri.TryCreate(sample, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps)
            return UnitResult.Failure(ConnectorErrors.Invalid("La dirección tiene que ser https:// y de hasta 500 caracteres."));
        if (kind == ConnectorKind.Lookup && !url.Contains("{id}", StringComparison.Ordinal))
            return UnitResult.Failure(ConnectorErrors.Invalid("La consulta necesita {id} en la dirección, donde va el código leído."));
        if (!ConnectorAuth.IsValid(input.AuthType ?? ConnectorAuth.None))
            return UnitResult.Failure(ConnectorErrors.Invalid("La autenticación es none, api_key, bearer o basic."));
        if (input.AuthType == ConnectorAuth.ApiKey && string.IsNullOrWhiteSpace(input.AuthHeaderName))
            return UnitResult.Failure(ConnectorErrors.Invalid("Con API key hay que decir en qué cabecera va."));
        if (input.Mapping is null || string.IsNullOrWhiteSpace(input.Mapping.Name))
            return UnitResult.Failure(ConnectorErrors.Invalid("Hay que decir dónde está el nombre en la respuesta."));
        if (kind == ConnectorKind.RosterUrl && input.IntervalMinutes is not null and (< 15 or > 1440))
            return UnitResult.Failure(ConnectorErrors.Invalid("La lista se trae cada 15 minutos a 24 horas, o a mano."));
        return UnitResult.Success<BaseError>();
    }

    public async Task<Result<IReadOnlyList<Connector>, BaseError>> ListAsync(Guid eventId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        return roster.IsFailure
            ? Result.Failure<IReadOnlyList<Connector>, BaseError>(roster.Error)
            : await _repository.ListAsync(roster.Value, ct);
    }

    public async Task<Result<Connector, BaseError>> SaveAsync(Guid eventId, string kind, ConnectorInput input, CancellationToken ct)
    {
        var valid = Validate(kind, input);
        if (valid.IsFailure)
            return Result.Failure<Connector, BaseError>(valid.Error);
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<Connector, BaseError>(roster.Error);
        return await _repository.UpsertAsync(roster.Value, kind, input with { UrlTemplate = input.UrlTemplate!.Trim() }, ct);
    }

    public async Task<UnitResult<BaseError>> DeleteAsync(Guid eventId, string kind, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return UnitResult.Failure(roster.Error);
        var deleted = await _repository.DeleteAsync(roster.Value, kind, ct);
        if (deleted.IsFailure)
            return UnitResult.Failure(deleted.Error);
        return deleted.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(ConnectorErrors.NotFound());
    }

    private async Task<Result<Connector, BaseError>> FindAsync(Guid rosterId, string kind, CancellationToken ct)
    {
        var list = await _repository.ListAsync(rosterId, ct);
        if (list.IsFailure)
            return Result.Failure<Connector, BaseError>(list.Error);
        var found = list.Value.FirstOrDefault(c => c.Kind == kind);
        return found is null
            ? Result.Failure<Connector, BaseError>(ConnectorErrors.NotFound())
            : Result.Success<Connector, BaseError>(found);
    }

    /// <summary>"Probar conexión" sobre la conexión guardada: la respuesta cruda y la gente que se entiende.</summary>
    public async Task<Result<ConnectorTestResult, BaseError>> TestAsync(Guid eventId, string kind, string? sampleCode, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<ConnectorTestResult, BaseError>(roster.Error);
        var connector = await FindAsync(roster.Value, kind, ct);
        if (connector.IsFailure)
            return Result.Failure<ConnectorTestResult, BaseError>(connector.Error);
        var secret = await _repository.SecretAsync(connector.Value.Id, ct);
        if (secret.IsFailure)
            return Result.Failure<ConnectorTestResult, BaseError>(secret.Error);

        var url = Url(connector.Value, sampleCode ?? "123");
        var response = await _http.GetAsync(
            url, connector.Value.AuthType, connector.Value.AuthHeaderName, secret.Value,
            kind == ConnectorKind.Lookup ? LookupTimeout : RosterTimeout, ct);
        if (response.IsFailure)
            return new ConnectorTestResult(null, string.Empty, [], response.Error.Message);
        var (status, body, contentType) = response.Value;
        var preview = body.Length > 4000 ? body[..4000] + "…" : body;
        try
        {
            var people = ConnectorParsing.Parse(body, contentType, connector.Value.Mapping);
            return new ConnectorTestResult(status, preview, people.Take(20).ToList(), null);
        }
        catch (System.Text.Json.JsonException ex)
        {
            return new ConnectorTestResult(status, preview, [], $"La respuesta no es un JSON válido: {ex.Message}");
        }
    }

    private static string Url(Connector c, string code) =>
        c.UrlTemplate.Replace("{id}", Uri.EscapeDataString(code.Trim()), StringComparison.Ordinal);

    /// <summary>
    /// La puerta no encontró el código: se pregunta al sistema del cliente. Nulo si no hay consulta
    /// configurada o no conoce a la persona; un error si no contestó (la puerta lo dice y sigue).
    /// </summary>
    public async Task<Result<RaffleParticipantInput?, BaseError>> LookupAsync(Guid rosterId, string code, CancellationToken ct)
    {
        var list = await _repository.ListAsync(rosterId, ct);
        if (list.IsFailure)
            return Result.Failure<RaffleParticipantInput?, BaseError>(list.Error);
        var connector = list.Value.FirstOrDefault(c => c.Kind == ConnectorKind.Lookup);
        if (connector is null)
            return Result.Success<RaffleParticipantInput?, BaseError>(null);
        var secret = await _repository.SecretAsync(connector.Id, ct);
        if (secret.IsFailure)
            return Result.Failure<RaffleParticipantInput?, BaseError>(secret.Error);
        var response = await _http.GetAsync(Url(connector, code), connector.AuthType, connector.AuthHeaderName, secret.Value, LookupTimeout, ct);
        if (response.IsFailure)
            return Result.Failure<RaffleParticipantInput?, BaseError>(response.Error);
        if (response.Value.Status == 404)
            return Result.Success<RaffleParticipantInput?, BaseError>(null);
        try
        {
            var people = ConnectorParsing.Parse(response.Value.Body, response.Value.ContentType, connector.Mapping);
            return Result.Success<RaffleParticipantInput?, BaseError>(people.Count == 1 ? people[0] : null);
        }
        catch (System.Text.Json.JsonException)
        {
            return Result.Failure<RaffleParticipantInput?, BaseError>(ConnectorErrors.Unavailable("El sistema del cliente contestó algo que no se entiende."));
        }
    }

    public async Task<Result<bool, BaseError>> ImportByCodeAsync(
        Guid rosterId, string code, CancellationToken ct, bool allowOverPlanLimit = false)
    {
        var found = await LookupAsync(rosterId, code, ct);
        if (found.IsFailure)
            return Result.Failure<bool, BaseError>(found.Error);
        if (found.Value is not { } person)
            return false;
        // Sin ID en el mapeo, se guarda el código leído para que la próxima lectura lo encuentre.
        var withCode = string.IsNullOrWhiteSpace(person.EmployeeCode) && !code.Contains('@') ? person with { EmployeeCode = code.Trim() } : person;
        var imported = await _participants.ImportAsync(
            rosterId, [withCode], replaceExisting: false, markCheckedIn: false, source: "api", _clock.GetUtcNow(), ct,
            allowOverPlanLimit: allowOverPlanLimit);
        return imported.IsFailure ? Result.Failure<bool, BaseError>(imported.Error) : true;
    }

    /// <summary>Trae la lista completa del enlace y la suma a la lista del evento (no borra a nadie).</summary>
    public async Task<Result<RaffleParticipantImportResult, BaseError>> SyncRosterAsync(Connector connector, bool anonymous, CancellationToken ct)
    {
        var secret = await _repository.SecretAsync(connector.Id, ct);
        if (secret.IsFailure)
            return Result.Failure<RaffleParticipantImportResult, BaseError>(secret.Error);
        var now = _clock.GetUtcNow();
        var response = await _http.GetAsync(connector.UrlTemplate, connector.AuthType, connector.AuthHeaderName, secret.Value, RosterTimeout, ct);
        if (response.IsFailure)
        {
            // La lista buena de antes se queda: solo se anota que falló.
            await _repository.MarkSyncAsync(connector.Id, now, $"Falló: {response.Error.Message}", ct);
            return Result.Failure<RaffleParticipantImportResult, BaseError>(response.Error);
        }
        IReadOnlyList<RaffleParticipantInput> people;
        try
        {
            people = ConnectorParsing.Parse(response.Value.Body, response.Value.ContentType, connector.Mapping);
        }
        catch (System.Text.Json.JsonException)
        {
            await _repository.MarkSyncAsync(connector.Id, now, "Falló: la respuesta no es un JSON válido.", ct);
            return Result.Failure<RaffleParticipantImportResult, BaseError>(ConnectorErrors.Unavailable("La respuesta no es un JSON válido."));
        }
        var imported = await _participants.ImportAsync(
            connector.EventId, people, replaceExisting: false, markCheckedIn: false, source: "api", now, ct, bypassAccountFilter: anonymous);
        await _repository.MarkSyncAsync(
            connector.Id, now,
            imported.IsSuccess ? $"{imported.Value.Imported} nuevas, {imported.Value.Updated} actualizadas" : $"Falló: {imported.Error.Message}",
            ct);
        return imported;
    }

    public async Task<Result<RaffleParticipantImportResult, BaseError>> SyncNowAsync(Guid eventId, CancellationToken ct)
    {
        var roster = await RosterAsync(eventId, ct);
        if (roster.IsFailure)
            return Result.Failure<RaffleParticipantImportResult, BaseError>(roster.Error);
        var connector = await FindAsync(roster.Value, ConnectorKind.RosterUrl, ct);
        if (connector.IsFailure)
            return Result.Failure<RaffleParticipantImportResult, BaseError>(connector.Error);
        return await SyncRosterAsync(connector.Value, anonymous: false, ct);
    }
}
