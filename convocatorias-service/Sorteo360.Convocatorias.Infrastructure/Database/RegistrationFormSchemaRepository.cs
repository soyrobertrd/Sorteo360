using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Infrastructure.Database;

/// <inheritdoc cref="IRegistrationFormSchemaRepository" />
public sealed class RegistrationFormSchemaRepository : IRegistrationFormSchemaRepository
{
    private readonly ConvocatoriasDbContext _context;
    private readonly ILogger<RegistrationFormSchemaRepository> _logger;
    private readonly TimeProvider _clock;

    public RegistrationFormSchemaRepository(
        ConvocatoriasDbContext context,
        ILogger<RegistrationFormSchemaRepository> logger,
        TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(logger);
        ArgumentNullException.ThrowIfNull(clock);

        _context = context;
        _logger = logger;
        _clock = clock;
    }

    /// <inheritdoc />
    public Task<Result<Maybe<RegistrationFormSchema>, BaseError>> GetActiveAsync(
        Guid eventId,
        string participantType,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "leer el esquema de formulario", async () =>
        {
            var normalizedType = NormalizeParticipantType(participantType);
            var row = await _context.RegistrationFormSchemas
                .AsNoTracking()
                .Where(s => s.EventId == eventId && s.ParticipantType == normalizedType && s.IsActive)
                .OrderByDescending(s => s.Version)
                .FirstOrDefaultAsync(cancellationToken);

            return row is null ? Maybe<RegistrationFormSchema>.None : Maybe.From(ToDomain(row));
        });

    /// <inheritdoc />
    public Task<Result<Maybe<RegistrationFormSchema>, BaseError>> GetActiveForPublicAsync(
        Guid eventId,
        string participantType,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "leer el esquema público de formulario", async () =>
        {
            var normalizedType = NormalizeParticipantType(participantType);
            var row = await _context.RegistrationFormSchemas
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(s => s.EventId == eventId && s.ParticipantType == normalizedType && s.IsActive)
                .OrderByDescending(s => s.Version)
                .FirstOrDefaultAsync(cancellationToken);

            return row is null ? Maybe<RegistrationFormSchema>.None : Maybe.From(ToDomain(row));
        });

    /// <inheritdoc />
    public Task<Result<RegistrationFormSchema, BaseError>> UpsertAsync(
        Guid eventId,
        string participantType,
        string fieldsJson,
        bool isActive,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync(_logger, "guardar el esquema de formulario", async () =>
        {
            var normalizedType = NormalizeParticipantType(participantType);
            var now = _clock.GetUtcNow();

            var existing = await _context.RegistrationFormSchemas
                .Where(s => s.EventId == eventId && s.ParticipantType == normalizedType)
                .ToListAsync(cancellationToken);

            var nextVersion = existing.Count == 0 ? 1 : existing.Max(s => s.Version) + 1;

            if (isActive)
            {
                foreach (var old in existing.Where(s => s.IsActive))
                {
                    old.IsActive = false;
                    old.UpdatedAt = now;
                }
            }

            var entity = new RegistrationFormSchemaData
            {
                Id = Guid.CreateVersion7(),
                AccountId = _context.CurrentAccountId,
                EventId = eventId,
                ParticipantType = normalizedType,
                Version = nextVersion,
                IsActive = isActive,
                FieldsJson = fieldsJson,
                CreatedAt = now,
                UpdatedAt = now,
            };

            _context.RegistrationFormSchemas.Add(entity);
            await _context.SaveChangesAsync(cancellationToken);

            return ToDomain(entity);
        });

    private static string NormalizeParticipantType(string? participantType) =>
        string.IsNullOrWhiteSpace(participantType)
            ? RegistrationFormValidator.DefaultParticipantType
            : participantType.Trim().ToLowerInvariant();

    private static RegistrationFormSchema ToDomain(RegistrationFormSchemaData row) => new()
    {
        Id = row.Id,
        AccountId = row.AccountId,
        EventId = row.EventId,
        ParticipantType = row.ParticipantType,
        Version = row.Version,
        IsActive = row.IsActive,
        FieldsJson = row.FieldsJson,
        CreatedAt = row.CreatedAt,
        UpdatedAt = row.UpdatedAt,
    };
}
