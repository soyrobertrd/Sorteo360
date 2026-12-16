using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Branding;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// La plantilla de pantallas por cuenta. No lleva filtro global: cada método pide su cuenta, porque el
/// personal de la plataforma lee y escribe la de otro cliente.
/// </summary>
public sealed class ScreenTemplateRepository : IScreenTemplateRepository
{
    private readonly EventsDbContext _context;
    private readonly ILogger<ScreenTemplateRepository> _logger;

    public ScreenTemplateRepository(EventsDbContext context, ILogger<ScreenTemplateRepository> logger)
    {
        _context = context;
        _logger = logger;
    }

    public Task<Result<Maybe<ScreenTemplate>, BaseError>> GetAsync(CancellationToken cancellationToken) =>
        GetForAccountAsync(_context.CurrentAccountId, cancellationToken);

    public Task<Result<Maybe<ScreenTemplate>, BaseError>> GetForAccountAsync(Guid accountId, CancellationToken cancellationToken) =>
        DbResult.TryAsync<Maybe<ScreenTemplate>>(_logger, "leer la plantilla de pantallas", async () =>
        {
            var row = await _context.AccountScreenTemplates.AsNoTracking()
                .FirstOrDefaultAsync(t => t.AccountId == accountId, cancellationToken);
            return row is null ? Maybe<ScreenTemplate>.None : new ScreenTemplate(row.Template, row.UpdatedAt);
        });

    public async Task<UnitResult<BaseError>> SaveAsync(Guid accountId, string json, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var result = await DbResult.TryAsync(_logger, "guardar la plantilla de pantallas", async () =>
        {
            if (!await _context.Accounts.AsNoTracking().AnyAsync(a => a.Id == accountId, cancellationToken))
                return false;

            var row = await _context.AccountScreenTemplates.FirstOrDefaultAsync(t => t.AccountId == accountId, cancellationToken);
            if (row is null)
            {
                _context.AccountScreenTemplates.Add(new AccountScreenTemplateData
                {
                    AccountId = accountId,
                    Template = json,
                    UpdatedAt = now,
                });
            }
            else
            {
                row.Template = json;
                row.UpdatedAt = now;
            }

            await _context.SaveChangesAsync(cancellationToken);
            return true;
        });

        if (result.IsFailure)
            return UnitResult.Failure(result.Error);
        return result.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(ScreenTemplateErrors.AccountNotFound());
    }
}
