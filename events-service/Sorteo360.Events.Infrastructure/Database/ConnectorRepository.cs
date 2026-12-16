using System.Text.Json;
using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Events.Infrastructure.Connectors;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class ConnectorRepository : IConnectorRepository
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly EventsDbContext _context;
    private readonly SecretBox _secrets;
    private readonly ILogger<ConnectorRepository> _logger;

    public ConnectorRepository(EventsDbContext context, SecretBox secrets, ILogger<ConnectorRepository> logger)
    {
        _context = context;
        _secrets = secrets;
        _logger = logger;
    }

    public Task<Result<Maybe<Guid>, BaseError>> RosterOfAsync(Guid eventId, bool anonymous, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<Guid>>(_logger, "resolver el padrón del evento", async () =>
        {
            var events = anonymous ? _context.Events.IgnoreQueryFilters().Where(e => e.DeletedAt == null) : _context.Events;
            var found = await events.AsNoTracking().Where(e => e.Id == eventId)
                .Select(e => new { e.ParentEventId }).FirstOrDefaultAsync(cancellationToken);
            return found is null ? Maybe<Guid>.None : Maybe.From(found.ParentEventId ?? eventId);
        });

    private static Connector Map(ConnectorData d) => new(
        d.Id, d.EventId, d.Kind, d.UrlTemplate, d.AuthType, d.AuthHeaderName, d.SecretEncrypted is not null,
        JsonSerializer.Deserialize<ConnectorMapping>(d.MappingJson, Json) ?? new ConnectorMapping(null, "name", null, null, null, null, null),
        d.IntervalMinutes, d.LastSyncAt, d.LastStatus);

    public Task<Result<IReadOnlyList<Connector>, BaseError>> ListAsync(Guid rosterId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<Connector>>(_logger, "listar las conexiones", async () =>
            (await _context.Connectors.AsNoTracking().Where(c => c.EventId == rosterId).ToListAsync(cancellationToken))
            .Select(Map).ToList());

    public Task<Result<Connector, BaseError>> UpsertAsync(Guid rosterId, string kind, ConnectorInput input, CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "guardar la conexión", async () =>
        {
            if (!string.IsNullOrEmpty(input.Secret) && !_secrets.Available)
                return Result.Failure<Connector, BaseError>(ConnectorErrors.SecretKeyMissing());
            var data = await _context.Connectors.FirstOrDefaultAsync(c => c.EventId == rosterId && c.Kind == kind, cancellationToken);
            if (data is null)
            {
                data = new ConnectorData { Id = Guid.NewGuid(), EventId = rosterId, Kind = kind, CreatedAt = DateTimeOffset.UtcNow };
                _context.Connectors.Add(data);
            }
            data.UrlTemplate = input.UrlTemplate!;
            data.AuthType = input.AuthType ?? ConnectorAuth.None;
            data.AuthHeaderName = string.IsNullOrWhiteSpace(input.AuthHeaderName) ? null : input.AuthHeaderName.Trim();
            data.MappingJson = JsonSerializer.Serialize(input.Mapping, Json);
            data.IntervalMinutes = kind == ConnectorKind.RosterUrl ? input.IntervalMinutes : null;
            if (input.Secret is not null)
                data.SecretEncrypted = input.Secret.Length == 0 ? null : _secrets.Encrypt(input.Secret);
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<Connector, BaseError>(Map(data));
        });

    public Task<Result<bool, BaseError>> DeleteAsync(Guid rosterId, string kind, CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "borrar la conexión", async () =>
            await _context.Connectors.Where(c => c.EventId == rosterId && c.Kind == kind).ExecuteDeleteAsync(cancellationToken) > 0);

    public Task<Result<string?, BaseError>> SecretAsync(Guid connectorId, CancellationToken cancellationToken) =>
        DbResult.TryResultAsync<string?>(_logger, "leer el secreto de la conexión", async () =>
        {
            var encrypted = await _context.Connectors.AsNoTracking().Where(c => c.Id == connectorId)
                .Select(c => c.SecretEncrypted).FirstOrDefaultAsync(cancellationToken);
            if (encrypted is null)
                return Result.Success<string?, BaseError>(null);
            if (!_secrets.Available)
                return Result.Failure<string?, BaseError>(ConnectorErrors.SecretKeyMissing());
            return Result.Success<string?, BaseError>(_secrets.Decrypt(encrypted));
        });

    public async Task<UnitResult<BaseError>> MarkSyncAsync(Guid connectorId, DateTimeOffset at, string status, CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "anotar la sincronización", () =>
            _context.Connectors.Where(c => c.Id == connectorId).ExecuteUpdateAsync(s => s
                .SetProperty(c => c.LastSyncAt, at)
                .SetProperty(c => c.LastStatus, status.Length > 300 ? status[..300] : status), cancellationToken));
        return result.IsFailure ? UnitResult.Failure(result.Error) : UnitResult.Success<BaseError>();
    }

    public Task<Result<IReadOnlyList<Connector>, BaseError>> DueRosterSyncsAsync(DateTimeOffset now, CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<Connector>>(_logger, "buscar listas por sincronizar", async () =>
            (await _context.Connectors.AsNoTracking()
                .Where(c => c.Kind == ConnectorKind.RosterUrl && c.IntervalMinutes != null
                    && (c.LastSyncAt == null || c.LastSyncAt < now.AddMinutes(-c.IntervalMinutes!.Value)))
                // Las nunca traídas y las más atrasadas primero: nadie acapara las 20 de cada vuelta.
                .OrderBy(c => c.LastSyncAt != null)
                .ThenBy(c => c.LastSyncAt)
                .Take(20)
                .ToListAsync(cancellationToken))
            .Select(Map).ToList());
}
