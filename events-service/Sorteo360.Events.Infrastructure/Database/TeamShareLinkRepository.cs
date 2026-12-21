using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.StaffOperations;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class TeamShareLinkRepository : ITeamShareLinkRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<TeamShareLinkRepository> _logger;

    public TeamShareLinkRepository(EventsDbContext context, ILogger<TeamShareLinkRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    private static TeamShareLink Map(TeamShareLinkData l) =>
        new(
            l.Id,
            l.AccountId,
            l.EventId,
            l.DoorId,
            l.ShiftId,
            l.Label,
            l.Scope,
            l.TokenHash.Trim(),
            l.ExpiresAt,
            l.RevokedAt,
            l.RevokedById,
            l.LastUsedAt,
            l.UseCount,
            l.CreatedById,
            l.CreatedAt);

    public Task<Result<IReadOnlyList<TeamShareLink>, BaseError>> ListAsync(
        Guid eventId,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<IReadOnlyList<TeamShareLink>>(_logger, "listar enlaces de equipo", async () =>
        {
            var rows = await _context.TeamShareLinks.AsNoTracking()
                .Where(l => l.EventId == eventId)
                .OrderByDescending(l => l.CreatedAt)
                .ToListAsync(cancellationToken);

            return rows.Select(Map).ToList();
        });

    public Task<Result<Maybe<TeamShareLink>, BaseError>> GetByIdAsync(
        Guid eventId,
        Guid linkId,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<TeamShareLink>>(_logger, "obtener enlace de equipo", async () =>
        {
            var row = await _context.TeamShareLinks.AsNoTracking()
                .FirstOrDefaultAsync(l => l.EventId == eventId && l.Id == linkId, cancellationToken);

            return row is null ? Maybe<TeamShareLink>.None : Maybe.From(Map(row));
        });

    public Task<Result<Maybe<TeamShareLink>, BaseError>> GetByTokenHashPublicAsync(
        string tokenHash,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<TeamShareLink>>(_logger, "resolver enlace de equipo", async () =>
        {
            var row = await _context.TeamShareLinks
                .IgnoreQueryFilters()
                .AsNoTracking()
                .FirstOrDefaultAsync(l => l.TokenHash == tokenHash, cancellationToken);

            return row is null ? Maybe<TeamShareLink>.None : Maybe.From(Map(row));
        });

    public Task<Result<TeamShareLink, BaseError>> CreateAsync(
        TeamShareLink link,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "crear enlace de equipo", async () =>
        {
            var eventExists = await _context.Events.AsNoTracking().AnyAsync(e => e.Id == link.EventId, cancellationToken);
            if (!eventExists)
                return Result.Failure<TeamShareLink, BaseError>(new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound));

            if (link.DoorId.HasValue)
            {
                var doorExists = await _context.EventDoors.AsNoTracking()
                    .AnyAsync(d => d.Id == link.DoorId.Value && d.EventId == link.EventId, cancellationToken);
                if (!doorExists)
                    return Result.Failure<TeamShareLink, BaseError>(StaffShiftErrors.DoorNotFound());
            }

            if (link.ShiftId.HasValue)
            {
                var shiftExists = await _context.StaffShifts.AsNoTracking()
                    .AnyAsync(s => s.Id == link.ShiftId.Value && s.EventId == link.EventId, cancellationToken);
                if (!shiftExists)
                    return Result.Failure<TeamShareLink, BaseError>(StaffShiftErrors.NotFound());
            }

            var data = new TeamShareLinkData
            {
                Id = link.Id,
                AccountId = link.AccountId,
                EventId = link.EventId,
                DoorId = link.DoorId,
                ShiftId = link.ShiftId,
                Label = link.Label,
                Scope = link.Scope,
                TokenHash = link.TokenHash,
                ExpiresAt = link.ExpiresAt,
                RevokedAt = link.RevokedAt,
                RevokedById = link.RevokedById,
                LastUsedAt = link.LastUsedAt,
                UseCount = link.UseCount,
                CreatedById = link.CreatedById,
                CreatedAt = link.CreatedAt,
            };

            _context.TeamShareLinks.Add(data);
            await _context.SaveChangesAsync(cancellationToken);
            return Result.Success<TeamShareLink, BaseError>(Map(data));
        });

    public Task<Result<TeamShareLink, BaseError>> RevokeAsync(
        Guid eventId,
        Guid linkId,
        Guid revokedById,
        DateTimeOffset revokedAt,
        CancellationToken cancellationToken) =>
        DbResult.TryResultAsync(_logger, "revocar enlace de equipo", async () =>
        {
            var data = await _context.TeamShareLinks
                .FirstOrDefaultAsync(l => l.EventId == eventId && l.Id == linkId, cancellationToken);
            if (data is null)
                return Result.Failure<TeamShareLink, BaseError>(TeamShareLinkErrors.NotFound());

            if (!data.RevokedAt.HasValue)
            {
                data.RevokedAt = revokedAt;
                data.RevokedById = revokedById;
                await _context.SaveChangesAsync(cancellationToken);
            }

            return Result.Success<TeamShareLink, BaseError>(Map(data));
        });

    public Task<Result<bool, BaseError>> RecordUsePublicAsync(
        Guid linkId,
        DateTimeOffset usedAt,
        CancellationToken cancellationToken) =>
        DbResult.TryAsync<bool>(_logger, "registrar uso de enlace de equipo", async () =>
        {
            var data = await _context.TeamShareLinks
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(l => l.Id == linkId, cancellationToken);
            if (data is null)
                return false;

            data.LastUsedAt = usedAt;
            data.UseCount += 1;
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        });
}
