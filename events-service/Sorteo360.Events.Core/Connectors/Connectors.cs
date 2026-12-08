using System.Text.Json;
using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Connectors;

/// <summary>
/// Las conexiones de un evento con el sistema del cliente, configurables sin programar:
/// <see cref="Lookup"/> pregunta por una persona que no está en la lista cuando la puerta lee su
/// código; <see cref="RosterUrl"/> trae la lista completa desde un enlace (JSON o CSV). Recibir
/// avisos (webhooks) ya existe y no necesita configuración aquí.
/// </summary>
public static class ConnectorKind
{
    public const string Lookup = "lookup";
    public const string RosterUrl = "roster_url";

    public static bool IsValid(string? kind) => kind is Lookup or RosterUrl;
}

public static class ConnectorAuth
{
    public const string None = "none";
    public const string ApiKey = "api_key";
    public const string Bearer = "bearer";
    public const string Basic = "basic";

    public static bool IsValid(string? auth) => auth is None or ApiKey or Bearer or Basic;
}

/// <summary>
/// Dónde está cada dato en la respuesta: una ruta JSON con puntos (<c>data.nombre</c>) o, en un CSV,
/// el nombre de la columna. <see cref="ListPath"/> es dónde está la lista (vacío: la raíz).
/// </summary>
public sealed record ConnectorMapping(
    string? ListPath,
    string Name,
    string? Email,
    string? Id,
    string? Department,
    string? Location,
    string? Company);

public sealed record Connector(
    Guid Id,
    Guid EventId,
    string Kind,
    string UrlTemplate,
    string AuthType,
    string? AuthHeaderName,
    bool HasSecret,
    ConnectorMapping Mapping,
    int? IntervalMinutes,
    DateTimeOffset? LastSyncAt,
    string? LastStatus);

public sealed record ConnectorInput(
    string? UrlTemplate,
    string? AuthType,
    string? AuthHeaderName,
    // Nulo conserva el secreto guardado; vacío lo borra.
    string? Secret,
    ConnectorMapping? Mapping,
    int? IntervalMinutes);

/// <summary>Lo que devuelve "Probar conexión": la respuesta cruda (recortada) y lo que se entiende de ella.</summary>
public sealed record ConnectorTestResult(int? HttpStatus, string RawPreview, IReadOnlyList<RaffleParticipantInput> People, string? Error);

public static class ConnectorErrors
{
    public static BaseError Invalid(string message) => new(message, "CONNECTOR_INVALID", ErrorKind.Invalid);
    public static BaseError NotFound() => new("La conexión no existe.", "CONNECTOR_NOT_FOUND", ErrorKind.NotFound);
    public static BaseError Unavailable(string message) => new(message, "CONNECTOR_UNAVAILABLE", ErrorKind.Unavailable);
    public static BaseError SecretKeyMissing() => new(
        "Falta la clave para cifrar secretos (Connectors__SecretKey). Sin ella no se guardan credenciales.",
        "CONNECTOR_SECRET_KEY_MISSING",
        ErrorKind.Unavailable);
}

/// <summary>La lectura de una respuesta del sistema del cliente: JSON o CSV, con el mapeo.</summary>
public static class ConnectorParsing
{
    public const int MaxPeople = 25_000;

    public static IReadOnlyList<RaffleParticipantInput> Parse(string body, string? contentType, ConnectorMapping mapping)
    {
        var trimmed = body.TrimStart();
        var isJson = (contentType?.Contains("json", StringComparison.OrdinalIgnoreCase) ?? false)
            || trimmed.StartsWith('{') || trimmed.StartsWith('[');
        return isJson ? ParseJson(trimmed, mapping) : ParseCsv(body, mapping);
    }

    private static IReadOnlyList<RaffleParticipantInput> ParseJson(string body, ConnectorMapping mapping)
    {
        using var doc = JsonDocument.Parse(body);
        var root = Navigate(doc.RootElement, mapping.ListPath);
        if (root is not { } list)
            return [];
        var items = list.ValueKind == JsonValueKind.Array ? list.EnumerateArray().ToList() : [list];
        var people = new List<RaffleParticipantInput>();
        foreach (var item in items.Take(MaxPeople))
        {
            var name = Text(item, mapping.Name);
            if (string.IsNullOrWhiteSpace(name))
                continue;
            people.Add(new RaffleParticipantInput(
                name.Trim(),
                Email: Text(item, mapping.Email),
                Company: Text(item, mapping.Company),
                Department: Text(item, mapping.Department),
                EmployeeCode: Text(item, mapping.Id),
                Location: Text(item, mapping.Location)));
        }
        return people;
    }

    /// <summary>Sigue <c>data.persona.nombre</c> por las propiedades de un objeto; nulo si no está.</summary>
    public static JsonElement? Navigate(JsonElement element, string? path)
    {
        if (string.IsNullOrWhiteSpace(path))
            return element;
        var current = element;
        foreach (var part in path.Split('.', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (current.ValueKind != JsonValueKind.Object || !current.TryGetProperty(part, out var next))
                return null;
            current = next;
        }
        return current;
    }

    private static string? Text(JsonElement item, string? path)
    {
        if (string.IsNullOrWhiteSpace(path) || Navigate(item, path) is not { } value)
            return null;
        return value.ValueKind switch
        {
            JsonValueKind.String => value.GetString(),
            JsonValueKind.Number => value.GetRawText(),
            _ => null,
        };
    }

    private static IReadOnlyList<RaffleParticipantInput> ParseCsv(string body, ConnectorMapping mapping)
    {
        var lines = body.Split('\n').Select(l => l.TrimEnd('\r')).Where(l => l.Length > 0).ToList();
        if (lines.Count == 0)
            return [];
        var separator = lines[0].Count(c => c == ';') > lines[0].Count(c => c == ',') ? ';' : ',';
        var header = SplitCsv(lines[0], separator).Select(h => h.Trim()).ToList();
        int Col(string? name) => name is null ? -1 : header.FindIndex(h => string.Equals(h, name.Trim(), StringComparison.OrdinalIgnoreCase));
        var (n, e, i, d, l, c) = (Col(mapping.Name), Col(mapping.Email), Col(mapping.Id), Col(mapping.Department), Col(mapping.Location), Col(mapping.Company));
        if (n < 0)
            return [];
        var people = new List<RaffleParticipantInput>();
        foreach (var line in lines.Skip(1).Take(MaxPeople))
        {
            var cells = SplitCsv(line, separator);
            string? At(int k) => k >= 0 && k < cells.Count && !string.IsNullOrWhiteSpace(cells[k]) ? cells[k].Trim() : null;
            var name = At(n);
            if (name is null)
                continue;
            people.Add(new RaffleParticipantInput(name, Email: At(e), Company: At(c), Department: At(d), EmployeeCode: At(i), Location: At(l)));
        }
        return people;
    }

    /// <summary>Una línea de CSV con comillas dobles para los campos que traen el separador.</summary>
    public static List<string> SplitCsv(string line, char separator)
    {
        var cells = new List<string>();
        var current = new System.Text.StringBuilder();
        var quoted = false;
        for (var k = 0; k < line.Length; k++)
        {
            var ch = line[k];
            if (ch == '"')
            {
                if (quoted && k + 1 < line.Length && line[k + 1] == '"')
                {
                    current.Append('"');
                    k++;
                }
                else
                    quoted = !quoted;
            }
            else if (ch == separator && !quoted)
            {
                cells.Add(current.ToString());
                current.Clear();
            }
            else
                current.Append(ch);
        }
        cells.Add(current.ToString());
        return cells;
    }
}

/// <summary>Las llamadas al sistema del cliente, con la protección contra SSRF y el tope de tamaño.</summary>
public interface IConnectorHttp
{
    Task<Result<(int Status, string Body, string? ContentType), BaseError>> GetAsync(
        string url, string authType, string? authHeaderName, string? secret, TimeSpan timeout, CancellationToken cancellationToken);
}

public interface IConnectorRepository
{
    Task<Result<Maybe<Guid>, BaseError>> RosterOfAsync(Guid eventId, bool anonymous, CancellationToken cancellationToken);
    Task<Result<IReadOnlyList<Connector>, BaseError>> ListAsync(Guid rosterId, CancellationToken cancellationToken);

    /// <summary>Crea o reemplaza la conexión de esa clase. <paramref name="secret"/> nulo conserva el guardado.</summary>
    Task<Result<Connector, BaseError>> UpsertAsync(Guid rosterId, string kind, ConnectorInput input, CancellationToken cancellationToken);

    Task<Result<bool, BaseError>> DeleteAsync(Guid rosterId, string kind, CancellationToken cancellationToken);

    /// <summary>El secreto descifrado, solo para llamar al sistema del cliente. Nunca sale del servicio.</summary>
    Task<Result<string?, BaseError>> SecretAsync(Guid connectorId, CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> MarkSyncAsync(Guid connectorId, DateTimeOffset at, string status, CancellationToken cancellationToken);

    /// <summary>Las listas por enlace a las que les toca traerse (por su intervalo), de todas las cuentas.</summary>
    Task<Result<IReadOnlyList<Connector>, BaseError>> DueRosterSyncsAsync(DateTimeOffset now, CancellationToken cancellationToken);
}
