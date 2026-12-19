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
            return UnitResult.Failure(ConnectorErrors.Invalid("La autenticación es none, api_key, api_key_query, bearer o basic."));
        if (input.AuthType is ConnectorAuth.ApiKey or ConnectorAuth.ApiKeyQuery && string.IsNullOrWhiteSpace(input.AuthHeaderName))
            return UnitResult.Failure(ConnectorErrors.Invalid("Con API key hay que indicar el nombre de la cabecera o parámetro."));
        if (input.Mapping is null || string.IsNullOrWhiteSpace(input.Mapping.Name))
            return UnitResult.Failure(ConnectorErrors.Invalid("Hay que decir dónde está el nombre en la respuesta."));
        if (!ConnectorHttpGuards.IsAllowedMethod(input.Mapping.HttpMethod))
            return UnitResult.Failure(ConnectorErrors.Invalid("El método HTTP solo puede ser GET o POST."));
        if (!string.IsNullOrWhiteSpace(input.Mapping.RequestBody)
            && System.Text.Encoding.UTF8.GetByteCount(input.Mapping.RequestBody) > ConnectorHttpGuards.MaxRequestBodyBytes)
            return UnitResult.Failure(ConnectorErrors.Invalid("El cuerpo POST no puede superar 64 KB."));
        if (input.Mapping.CustomHeaders is { Count: > 0 } headers)
        {
            if (headers.Count > ConnectorHttpGuards.MaxCustomHeaders)
                return UnitResult.Failure(ConnectorErrors.Invalid($"Se permiten como máximo {ConnectorHttpGuards.MaxCustomHeaders} cabeceras personalizadas."));
            if (headers.Keys.Any(k => ConnectorHttpGuards.BlockedHeaders.Contains(k.Trim())))
                return UnitResult.Failure(ConnectorErrors.Invalid("Una de las cabeceras personalizadas está bloqueada por seguridad."));
        }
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
        var response = await _http.SendAsync(
            url, connector.Value.AuthType, connector.Value.AuthHeaderName, secret.Value,
            kind == ConnectorKind.Lookup ? LookupTimeout : RosterTimeout,
            OptionsOf(connector.Value.Mapping), ct);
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
        var response = await _http.SendAsync(
            Url(connector, code), connector.AuthType, connector.AuthHeaderName, secret.Value,
            LookupTimeout, OptionsOf(connector.Mapping), ct);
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

    /// <summary>
    /// Trae la lista del enlace (siguiendo <c>NextPagePath</c> hasta 50 páginas en el mismo host)
    /// e importa en lotes de 1.000 personas para escalar a más de 10.000 usuarios sin saturar memoria.
    /// </summary>
    public async Task<Result<RaffleParticipantImportResult, BaseError>> SyncRosterAsync(Connector connector, bool anonymous, CancellationToken ct)
    {
        const int ImportBatchSize = 1_000;

        var secret = await _repository.SecretAsync(connector.Id, ct);
        if (secret.IsFailure)
            return Result.Failure<RaffleParticipantImportResult, BaseError>(secret.Error);
        var now = _clock.GetUtcNow();

        var initialHost = Uri.TryCreate(connector.UrlTemplate, UriKind.Absolute, out var initialUri) ? initialUri.Host : null;
        var nextUrl = connector.UrlTemplate;
        var visited = new HashSet<string>(StringComparer.Ordinal);
        var totalImported = 0;
        var totalUpdated = 0;
        var lastTotal = 0;
        var rejected = new List<RaffleParticipantImportRejection>();

        for (var page = 1; page <= ConnectorHttpGuards.MaxPaginationPages && !string.IsNullOrWhiteSpace(nextUrl); page++)
        {
            if (!visited.Add(nextUrl))
                break;

            var pageOptions = page == 1
                ? OptionsOf(connector.Mapping)
                : new ConnectorHttpOptions("GET", null, connector.Mapping.CustomHeaders);

            var response = await _http.SendAsync(nextUrl, connector.AuthType, connector.AuthHeaderName, secret.Value, RosterTimeout, pageOptions, ct);
            if (response.IsFailure)
            {
                await _repository.MarkSyncAsync(connector.Id, now, $"Falló (pág. {page}): {response.Error.Message}", ct);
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

            foreach (var batch in people.Chunk(ImportBatchSize))
            {
                var imported = await _participants.ImportAsync(
                    connector.EventId, batch, replaceExisting: false, markCheckedIn: false, source: "api", now, ct, bypassAccountFilter: anonymous);
                if (imported.IsFailure)
                {
                    await _repository.MarkSyncAsync(connector.Id, now, $"Falló: {imported.Error.Message}", ct);
                    return imported;
                }

                totalImported += imported.Value.Imported;
                totalUpdated += imported.Value.Updated;
                lastTotal = imported.Value.Total;
                if (imported.Value.Rejected is { Count: > 0 })
                    rejected.AddRange(imported.Value.Rejected);
            }

            var candidateNext = ConnectorParsing.ExtractNextUrl(response.Value.Body, connector.Mapping.NextPagePath);
            if (string.IsNullOrWhiteSpace(candidateNext))
                break;

            // Seguridad: la siguiente página debe ser https:// y pertenecer al mismo host para no filtrar credenciales.
            if (!Uri.TryCreate(candidateNext, UriKind.Absolute, out var nextUri)
                || nextUri.Scheme != Uri.UriSchemeHttps
                || !string.Equals(nextUri.Host, initialHost, StringComparison.OrdinalIgnoreCase))
            {
                break;
            }

            nextUrl = candidateNext;
        }

        await _repository.MarkSyncAsync(
            connector.Id, now, $"{totalImported} nuevas, {totalUpdated} actualizadas", ct);
        return Result.Success<RaffleParticipantImportResult, BaseError>(
            new RaffleParticipantImportResult(totalImported, totalUpdated, lastTotal, [], rejected));
    }

    private static ConnectorHttpOptions OptionsOf(ConnectorMapping mapping) =>
        new(mapping.HttpMethod, mapping.RequestBody, mapping.CustomHeaders);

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
