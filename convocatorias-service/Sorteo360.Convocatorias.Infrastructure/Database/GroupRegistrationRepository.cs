using System.Security.Cryptography;
using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Convocatorias.Core.Contacts;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Errors;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Infrastructure.Database;

/// <inheritdoc cref="IGroupRegistrationRepository" />
public sealed class GroupRegistrationRepository : IGroupRegistrationRepository
{
    private readonly ConvocatoriasDbContext _context;
    private readonly ILogger<GroupRegistrationRepository> _logger;
    private readonly TimeProvider _clock;

    public GroupRegistrationRepository(
        ConvocatoriasDbContext context,
        ILogger<GroupRegistrationRepository> logger,
        TimeProvider clock)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(logger);
        ArgumentNullException.ThrowIfNull(clock);

        _context = context;
        _logger = logger;
        _clock = clock;
    }

    public async Task<Result<GroupRegistrationResult, BaseError>> RegisterGroupAsync(
        Guid eventId,
        GroupMemberInput leader,
        IReadOnlyList<GroupMemberInput> members,
        CancellationToken cancellationToken)
    {
        var validationError = GroupRegistrationValidator.Validate(leader, members);
        if (validationError is not null)
            return Result.Failure<GroupRegistrationResult, BaseError>(
                new GroupRegistrationValidationError(validationError));

        var allPeople = new List<(GroupMemberInput Input, bool IsLeader)>(members.Count + 1)
        {
            (leader, true)
        };
        foreach (var member in members)
            allPeople.Add((member, false));

        var normalizedEmails = allPeople
            .Select(p => GroupRegistrationValidator.NormalizeEmail(p.Input.Email))
            .ToList();

        var isRelational = _context.Database.IsRelational();
        await using var transaction = isRelational
            ? await _context.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            // Validar todo antes de persistir (todo o nada).
            var existingEmail = await _context.Registrations
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(r => r.EventId == eventId && normalizedEmails.Contains(r.EmailNormalized))
                .Select(r => r.Email)
                .FirstOrDefaultAsync(cancellationToken);

            if (existingEmail is not null)
                return Result.Failure<GroupRegistrationResult, BaseError>(
                    new GroupRegistrationDuplicateEmailError(existingEmail));

            var accountId = await ResolveAccountIdAsync(eventId, cancellationToken);
            var groupId = Guid.CreateVersion7();
            var now = _clock.GetUtcNow();
            var year = now.Year;
            var results = new List<GroupRegistrationMemberResult>(allPeople.Count);

            foreach (var (person, isLeader) in allPeople)
            {
                var id = Guid.CreateVersion7();
                var qrCode = GenerateQrCode();
                var reference = $"SORTEO360-{year}-{id.ToString("N")[^6..].ToUpperInvariant()}";

                var entity = new RegistrationData
                {
                    Id = id,
                    AccountId = accountId,
                    EventId = eventId,
                    GroupId = groupId,
                    FirstName = person.FirstName.Trim(),
                    LastName = person.LastName.Trim(),
                    Email = person.Email.Trim(),
                    EmailNormalized = GroupRegistrationValidator.NormalizeEmail(person.Email),
                    Phone = person.Phone?.Trim(),
                    Company = person.Company?.Trim(),
                    JobTitle = person.JobTitle?.Trim(),
                    Country = person.Country?.Trim(),
                    ParticipantType = string.IsNullOrWhiteSpace(person.ParticipantType)
                        ? RegistrationFormValidator.DefaultParticipantType
                        : person.ParticipantType.Trim().ToLowerInvariant(),
                    Reference = reference,
                    QrCode = qrCode,
                    ApprovalStatus = RegistrationApprovalStatus.Approved,
                    RsvpStatus = RegistrationRsvpStatus.NoResponse,
                    CustomAnswersJson = "{}",
                    CreatedAt = now,
                    UpdatedAt = now,
                };

                _context.Registrations.Add(entity);
                results.Add(new GroupRegistrationMemberResult
                {
                    RegistrationId = id,
                    IsLeader = isLeader,
                    FirstName = entity.FirstName,
                    LastName = entity.LastName,
                    Email = entity.Email,
                    Reference = reference,
                    QrCode = qrCode,
                });
            }

            await _context.SaveChangesAsync(cancellationToken);

            if (transaction is not null)
                await transaction.CommitAsync(cancellationToken);

            return Result.Success<GroupRegistrationResult, BaseError>(new GroupRegistrationResult
            {
                GroupId = groupId,
                EventId = eventId,
                TotalRegistered = results.Count,
                Members = results,
            });
        }
        catch (Exception ex)
        {
            if (transaction is not null)
                await transaction.RollbackAsync(cancellationToken);

            _logger.LogError(ex, "Error en la inscripción grupal del evento {EventId}", eventId);
            return Result.Failure<GroupRegistrationResult, BaseError>(
                new ConvocatoriasDatabaseError("registrar el grupo"));
        }
    }

    private async Task<Guid> ResolveAccountIdAsync(Guid eventId, CancellationToken cancellationToken)
    {
        if (_context.CurrentAccountId != Guid.Empty)
            return _context.CurrentAccountId;

        var existingAccount = await _context.Registrations
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(r => r.EventId == eventId)
            .Select(r => r.AccountId)
            .FirstOrDefaultAsync(cancellationToken);

        return existingAccount != Guid.Empty ? existingAccount : ICurrentAccount.DefaultAccountId;
    }

    private static string GenerateQrCode()
    {
        Span<byte> bytes = stackalloc byte[32];
        RandomNumberGenerator.Fill(bytes);
        return Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }
}
