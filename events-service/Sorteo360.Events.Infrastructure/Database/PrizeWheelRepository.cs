using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Core.PrizeWheels;
using Sorteo360.Platform.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class PrizeWheelRepository : IPrizeWheelRepository
{
    private readonly EventsDbContext _context;
    private readonly TimeProvider _clock;
    private readonly ILogger<PrizeWheelRepository> _logger;

    public PrizeWheelRepository(
        EventsDbContext context,
        TimeProvider clock,
        ILogger<PrizeWheelRepository> logger)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(clock);
        ArgumentNullException.ThrowIfNull(logger);
        _context = context;
        _clock = clock;
        _logger = logger;
    }

    public async Task<Result<IReadOnlyList<PrizeWheel>, BaseError>> ListByEventAsync(
        Guid eventId, CancellationToken cancellationToken)
    {
        var eventExists = await _context.Events.AsNoTracking().AnyAsync(e => e.Id == eventId, cancellationToken);
        if (!eventExists)
            return Result.Failure<IReadOnlyList<PrizeWheel>, BaseError>(PrizeWheelErrors.EventNotFound());

        var rows = await _context.PrizeWheels.AsNoTracking()
            .Where(w => w.EventId == eventId)
            .OrderByDescending(w => w.CreatedAt)
            .ToListAsync(cancellationToken);

        var result = new List<PrizeWheel>(rows.Count);
        foreach (var row in rows)
            result.Add(await HydrateWheelAsync(row, cancellationToken));

        return Result.Success<IReadOnlyList<PrizeWheel>, BaseError>(result);
    }

    public async Task<Result<PrizeWheel, BaseError>> GetByIdAsync(
        Guid wheelId, CancellationToken cancellationToken)
    {
        var row = await _context.PrizeWheels.AsNoTracking()
            .FirstOrDefaultAsync(w => w.Id == wheelId, cancellationToken);
        if (row is null)
            return Result.Failure<PrizeWheel, BaseError>(PrizeWheelErrors.NotFound());

        var wheel = await HydrateWheelAsync(row, cancellationToken);
        return Result.Success<PrizeWheel, BaseError>(wheel);
    }

    public Task<bool> ExistsVisibleAsync(Guid wheelId, CancellationToken cancellationToken) =>
        _context.PrizeWheels.AsNoTracking().AnyAsync(w => w.Id == wheelId, cancellationToken);

    public async Task<Result<PrizeWheel, BaseError>> CreateAsync(
        Guid eventId, Guid accountId, SavePrizeWheelInput input, CancellationToken cancellationToken)
    {
        var ev = await _context.Events.AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == eventId, cancellationToken);
        if (ev is null)
            return Result.Failure<PrizeWheel, BaseError>(PrizeWheelErrors.EventNotFound());

        var now = _clock.GetUtcNow();
        var wheel = new PrizeWheelData
        {
            Id = Guid.NewGuid(),
            EventId = eventId,
            AccountId = ev.AccountId,
            Name = input.Name.Trim(),
            IsOpen = false,
            ParticipationMode = input.ParticipationMode,
            MaxAttemptsPerPerson = input.MaxAttemptsPerPerson,
            QuotaStrong = input.QuotaStrong,
            QuotaPromo = input.QuotaPromo,
            QuotaRetry = input.QuotaRetry,
            QuotaNone = input.QuotaNone,
            CurrentBatchNumber = 1,
            TermsText = NormalizeTerms(input.TermsText),
            CreatedAt = now,
            UpdatedAt = now,
        };

        var segments = input.Segments.Select((s, idx) => new PrizeWheelSegmentData
        {
            Id = Guid.NewGuid(),
            WheelId = wheel.Id,
            SortOrder = idx,
            Label = s.Label.Trim(),
            Category = s.Category,
            InitialStock = PrizeWheelCategories.IsPrize(s.Category) ? s.InitialStock : 0,
            RemainingStock = PrizeWheelCategories.IsPrize(s.Category) ? (s.RemainingStock ?? s.InitialStock) : 0,
            Color = string.IsNullOrWhiteSpace(s.Color) ? null : s.Color.Trim(),
            AvailableFrom = PrizeWheelCategories.IsPrize(s.Category) ? s.AvailableFrom : null,
            AvailableTo = PrizeWheelCategories.IsPrize(s.Category) ? s.AvailableTo : null,
        }).ToList();

        return await DbResult.TryAsync(_logger, "crear ruleta de premios", async () =>
        {
            _context.PrizeWheels.Add(wheel);
            _context.PrizeWheelSegments.AddRange(segments);
            await _context.SaveChangesAsync(cancellationToken);
            return await HydrateWheelAsync(wheel, cancellationToken);
        });
    }

    public async Task<Result<PrizeWheel, BaseError>> UpdateAsync(
        Guid wheelId, SavePrizeWheelInput input, CancellationToken cancellationToken)
    {
        var currentAccountId = _context.CurrentAccountId;

        return await DbResult.TryResultAsync(_logger, "actualizar ruleta de premios", async () =>
        {
            await using var tx = await _context.Database.BeginTransactionAsync(cancellationToken);

            // Bloqueo por fila igual que en el giro para no reponer premios entregados en paralelo.
            var wheel = await _context.PrizeWheels
                .FromSqlInterpolated($"SELECT * FROM prize_wheel WHERE id = {wheelId} FOR UPDATE")
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(cancellationToken);

            if (wheel is null || wheel.AccountId != currentAccountId)
                return Result.Failure<PrizeWheel, BaseError>(PrizeWheelErrors.NotFound());

            var eventActive = await _context.Events.AsNoTracking()
                .AnyAsync(e => e.Id == wheel.EventId, cancellationToken);
            if (!eventActive)
                return Result.Failure<PrizeWheel, BaseError>(PrizeWheelErrors.NotFound());

            var existingSegments = await _context.PrizeWheelSegments
                .Where(s => s.WheelId == wheelId)
                .ToListAsync(cancellationToken);
            var byId = existingSegments.ToDictionary(s => s.Id);

            wheel.Name = input.Name.Trim();
            wheel.ParticipationMode = input.ParticipationMode;
            wheel.MaxAttemptsPerPerson = input.MaxAttemptsPerPerson;
            wheel.QuotaStrong = input.QuotaStrong;
            wheel.QuotaPromo = input.QuotaPromo;
            wheel.QuotaRetry = input.QuotaRetry;
            wheel.QuotaNone = input.QuotaNone;
            wheel.TermsText = NormalizeTerms(input.TermsText);
            wheel.UpdatedAt = _clock.GetUtcNow();

            var keptIds = new HashSet<Guid>();
            for (var i = 0; i < input.Segments.Count; i++)
            {
                var s = input.Segments[i];
                var isPrize = PrizeWheelCategories.IsPrize(s.Category);
                if (s.Id.HasValue && byId.TryGetValue(s.Id.Value, out var existing))
                {
                    keptIds.Add(existing.Id);
                    existing.SortOrder = i;
                    existing.Label = s.Label.Trim();
                    existing.Category = s.Category;
                    if (isPrize)
                    {
                        var delta = s.InitialStock - existing.InitialStock;
                        existing.InitialStock = s.InitialStock;
                        existing.RemainingStock = Math.Max(0, existing.RemainingStock + delta);
                    }
                    else
                    {
                        existing.InitialStock = 0;
                        existing.RemainingStock = 0;
                    }
                    existing.Color = string.IsNullOrWhiteSpace(s.Color) ? null : s.Color.Trim();
                    existing.AvailableFrom = isPrize ? s.AvailableFrom : null;
                    existing.AvailableTo = isPrize ? s.AvailableTo : null;
                }
                else
                {
                    var added = new PrizeWheelSegmentData
                    {
                        Id = Guid.NewGuid(),
                        WheelId = wheelId,
                        SortOrder = i,
                        Label = s.Label.Trim(),
                        Category = s.Category,
                        InitialStock = isPrize ? s.InitialStock : 0,
                        RemainingStock = isPrize ? (s.RemainingStock ?? s.InitialStock) : 0,
                        Color = string.IsNullOrWhiteSpace(s.Color) ? null : s.Color.Trim(),
                        AvailableFrom = isPrize ? s.AvailableFrom : null,
                        AvailableTo = isPrize ? s.AvailableTo : null,
                    };
                    _context.PrizeWheelSegments.Add(added);
                }
            }

            var toRemove = existingSegments.Where(s => !keptIds.Contains(s.Id)).ToList();
            if (toRemove.Count > 0)
                _context.PrizeWheelSegments.RemoveRange(toRemove);

            await _context.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
            return Result.Success<PrizeWheel, BaseError>(await HydrateWheelAsync(wheel, cancellationToken));
        });
    }

    public async Task<Result<PrizeWheel, BaseError>> SetOpenAsync(
        Guid wheelId, bool isOpen, CancellationToken cancellationToken)
    {
        var wheel = await _context.PrizeWheels.FirstOrDefaultAsync(w => w.Id == wheelId, cancellationToken);
        if (wheel is null)
            return Result.Failure<PrizeWheel, BaseError>(PrizeWheelErrors.NotFound());

        return await DbResult.TryAsync(_logger, isOpen ? "abrir ruleta" : "cerrar ruleta", async () =>
        {
            wheel.IsOpen = isOpen;
            wheel.UpdatedAt = _clock.GetUtcNow();
            await _context.SaveChangesAsync(cancellationToken);
            return await HydrateWheelAsync(wheel, cancellationToken);
        });
    }

    public async Task<UnitResult<BaseError>> DeleteAsync(Guid wheelId, CancellationToken cancellationToken)
    {
        var wheel = await _context.PrizeWheels.FirstOrDefaultAsync(w => w.Id == wheelId, cancellationToken);
        if (wheel is null)
            return UnitResult.Failure(PrizeWheelErrors.NotFound());

        var res = await DbResult.TryAsync(_logger, "eliminar ruleta de premios", async () =>
        {
            _context.PrizeWheels.Remove(wheel);
            await _context.SaveChangesAsync(cancellationToken);
            return true;
        });

        return res.IsSuccess ? UnitResult.Success<BaseError>() : UnitResult.Failure(res.Error);
    }

    public async Task<Result<PrizeWheelIdentifiedPerson, BaseError>> IdentifyPersonAsync(
        Guid wheelId, string identifier, CancellationToken cancellationToken)
    {
        var wheel = await _context.PrizeWheels.AsNoTracking()
            .FirstOrDefaultAsync(w => w.Id == wheelId, cancellationToken);
        if (wheel is null)
            return Result.Failure<PrizeWheelIdentifiedPerson, BaseError>(PrizeWheelErrors.NotFound());

        return await ResolvePersonAsync(wheel, identifier, cancellationToken);
    }

    public async Task<Result<PrizeWheelSpin, BaseError>> SpinAsync(
        Guid wheelId,
        Guid requestId,
        string? identifier,
        Guid? spunById,
        CancellationToken cancellationToken)
    {
        var currentAccountId = _context.CurrentAccountId;

        return await DbResult.TryResultAsync(_logger, "girar ruleta de premios", async () =>
        {
            await using var tx = await _context.Database.BeginTransactionAsync(cancellationToken);

            // Bloqueo por fila de la ruleta (como ADR-0028) para garantizar tanda y existencias exactas.
            var wheel = await _context.PrizeWheels
                .FromSqlInterpolated($"SELECT * FROM prize_wheel WHERE id = {wheelId} FOR UPDATE")
                .IgnoreQueryFilters()
                .FirstOrDefaultAsync(cancellationToken);

            if (wheel is null || wheel.AccountId != currentAccountId)
                return Result.Failure<PrizeWheelSpin, BaseError>(PrizeWheelErrors.NotFound());

            var eventActive = await _context.Events.AsNoTracking()
                .AnyAsync(e => e.Id == wheel.EventId, cancellationToken);
            if (!eventActive)
                return Result.Failure<PrizeWheelSpin, BaseError>(PrizeWheelErrors.NotFound());

            // Idempotencia: repetir request_id devuelve el mismo resultado sin gastar premio.
            var existingSpin = await _context.PrizeWheelSpins.AsNoTracking()
                .FirstOrDefaultAsync(s => s.WheelId == wheelId && s.RequestId == requestId, cancellationToken);
            if (existingSpin is not null)
            {
                await tx.CommitAsync(cancellationToken);
                return Result.Success<PrizeWheelSpin, BaseError>(ToDomain(existingSpin));
            }

            if (!wheel.IsOpen)
                return Result.Failure<PrizeWheelSpin, BaseError>(PrizeWheelErrors.NotOpen());

            PrizeWheelIdentifiedPerson? person = null;
            if (wheel.ParticipationMode != PrizeWheelParticipationModes.PublicQueue)
            {
                if (string.IsNullOrWhiteSpace(identifier))
                    return Result.Failure<PrizeWheelSpin, BaseError>(PrizeWheelErrors.IdentifierRequired());

                var personResult = await ResolvePersonAsync(wheel, identifier, cancellationToken);
                if (personResult.IsFailure)
                    return Result.Failure<PrizeWheelSpin, BaseError>(personResult.Error);

                person = personResult.Value;
                if (person.AttemptsRemaining <= 0)
                    return Result.Failure<PrizeWheelSpin, BaseError>(PrizeWheelErrors.AttemptsExhausted(wheel.MaxAttemptsPerPerson));
            }

            var segmentsData = await _context.PrizeWheelSegments
                .Where(s => s.WheelId == wheelId)
                .OrderBy(s => s.SortOrder)
                .ToListAsync(cancellationToken);

            var batchCounts = await _context.PrizeWheelSpins.AsNoTracking()
                .Where(s => s.WheelId == wheelId && s.BatchNumber == wheel.CurrentBatchNumber)
                .GroupBy(s => s.BatchSlotCategory)
                .Select(g => new { Category = g.Key, Count = g.Count() })
                .ToListAsync(cancellationToken);

            var usedStrong = batchCounts.FirstOrDefault(x => x.Category == PrizeWheelCategories.Strong)?.Count ?? 0;
            var usedPromo = batchCounts.FirstOrDefault(x => x.Category == PrizeWheelCategories.Promo)?.Count ?? 0;
            var usedRetry = batchCounts.FirstOrDefault(x => x.Category == PrizeWheelCategories.Retry)?.Count ?? 0;
            var usedNone = batchCounts.FirstOrDefault(x => x.Category == PrizeWheelCategories.None)?.Count ?? 0;

            var domainSegments = segmentsData.Select(ToDomain).ToList();
            var outcome = PrizeWheelBatchAlgorithm.Draw(
                wheel.CurrentBatchNumber,
                wheel.QuotaStrong,
                wheel.QuotaPromo,
                wheel.QuotaRetry,
                wheel.QuotaNone,
                usedStrong,
                usedPromo,
                usedRetry,
                usedNone,
                domainSegments,
                now: _clock.GetUtcNow());

            if (outcome.BatchNumber != wheel.CurrentBatchNumber)
            {
                wheel.CurrentBatchNumber = outcome.BatchNumber;
                wheel.UpdatedAt = _clock.GetUtcNow();
            }

            string? claimCode = null;
            if (PrizeWheelCategories.IsPrize(outcome.ActualCategory) && outcome.SegmentId.HasValue)
            {
                var winningSeg = segmentsData.FirstOrDefault(s => s.Id == outcome.SegmentId.Value);
                if (winningSeg is not null && winningSeg.RemainingStock > 0)
                {
                    winningSeg.RemainingStock -= 1;
                    claimCode = PrizeWheelBatchAlgorithm.GenerateShortCode("PREM", 6);
                }
            }

            var spin = new PrizeWheelSpinData
            {
                Id = Guid.NewGuid(),
                WheelId = wheelId,
                BatchNumber = outcome.BatchNumber,
                SegmentId = outcome.SegmentId,
                SegmentLabel = outcome.SegmentLabel,
                Category = outcome.ActualCategory,
                BatchSlotCategory = outcome.BatchSlotCategory,
                PersonKey = person?.PersonKey,
                PersonName = person?.FullName,
                PersonIdentifier = person?.Identifier,
                ParticipantId = person?.ParticipantId,
                PlayerId = person?.PlayerId,
                ClaimCode = claimCode,
                Delivered = false,
                SpunById = spunById,
                SpunAt = _clock.GetUtcNow(),
                RequestId = requestId,
            };

            _context.PrizeWheelSpins.Add(spin);
            await _context.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);

            return Result.Success<PrizeWheelSpin, BaseError>(ToDomain(spin));
        });
    }

    public async Task<Result<IReadOnlyList<PrizeWheelSpin>, BaseError>> ListSpinsAsync(
        Guid wheelId, CancellationToken cancellationToken)
    {
        var exists = await _context.PrizeWheels.AsNoTracking().AnyAsync(w => w.Id == wheelId, cancellationToken);
        if (!exists)
            return Result.Failure<IReadOnlyList<PrizeWheelSpin>, BaseError>(PrizeWheelErrors.NotFound());

        var rows = await _context.PrizeWheelSpins.AsNoTracking()
            .Where(s => s.WheelId == wheelId)
            .OrderByDescending(s => s.SpunAt)
            .ToListAsync(cancellationToken);

        return Result.Success<IReadOnlyList<PrizeWheelSpin>, BaseError>(rows.Select(ToDomain).ToList());
    }

    public async Task<Result<PrizeWheelSpin, BaseError>> MarkDeliveredAsync(
        Guid wheelId,
        Guid spinId,
        Guid? deliveredById,
        string? deliveredByName,
        CancellationToken cancellationToken)
    {
        var exists = await _context.PrizeWheels.AsNoTracking().AnyAsync(w => w.Id == wheelId, cancellationToken);
        if (!exists)
            return Result.Failure<PrizeWheelSpin, BaseError>(PrizeWheelErrors.NotFound());

        var spin = await _context.PrizeWheelSpins
            .FirstOrDefaultAsync(s => s.Id == spinId && s.WheelId == wheelId, cancellationToken);
        if (spin is null)
            return Result.Failure<PrizeWheelSpin, BaseError>(PrizeWheelErrors.SpinNotFound());

        if (!PrizeWheelCategories.IsPrize(spin.Category))
            return Result.Failure<PrizeWheelSpin, BaseError>(PrizeWheelErrors.SpinNotPrize());

        if (spin.Delivered)
            return Result.Success<PrizeWheelSpin, BaseError>(ToDomain(spin));

        return await DbResult.TryAsync(_logger, "marcar premio de ruleta como entregado", async () =>
        {
            spin.Delivered = true;
            spin.DeliveredAt = _clock.GetUtcNow();
            spin.DeliveredById = deliveredById;
            spin.DeliveredByName = string.IsNullOrWhiteSpace(deliveredByName) ? null : deliveredByName.Trim();
            await _context.SaveChangesAsync(cancellationToken);
            return ToDomain(spin);
        });
    }

    public async Task<Result<(PrizeWheelPublicInfo Info, Guid AccountId), BaseError>> GetPublicInfoAsync(
        Guid wheelId, CancellationToken cancellationToken)
    {
        var data = await (
            from w in _context.PrizeWheels.IgnoreQueryFilters().AsNoTracking()
            join e in _context.Events.IgnoreQueryFilters().AsNoTracking() on w.EventId equals e.Id
            where w.Id == wheelId && e.DeletedAt == null
            select new
            {
                w.Id,
                w.Name,
                EventName = e.Name,
                w.IsOpen,
                w.ParticipationMode,
                w.AccountId,
                w.TermsText,
            }
        ).FirstOrDefaultAsync(cancellationToken);

        if (data is null)
            return Result.Failure<(PrizeWheelPublicInfo, Guid), BaseError>(PrizeWheelErrors.NotFound());

        var info = new PrizeWheelPublicInfo(
            data.Id,
            data.Name,
            data.EventName,
            data.IsOpen,
            data.ParticipationMode == PrizeWheelParticipationModes.PublicRegistration,
            data.TermsText);

        return Result.Success<(PrizeWheelPublicInfo, Guid), BaseError>((info, data.AccountId));
    }

    public async Task<Result<(PrizeWheelPlayer Player, string WheelName), BaseError>> RegisterPublicPlayerAsync(
        Guid wheelId,
        RegisterPrizeWheelPlayerInput input,
        CancellationToken cancellationToken)
    {
        var wheel = await _context.PrizeWheels.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(w => w.Id == wheelId, cancellationToken);
        if (wheel is null)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.NotFound());

        if (wheel.ParticipationMode != PrizeWheelParticipationModes.PublicRegistration)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.PublicRegistrationDisabled());

        var normalizedPhone = PrizeWheelBatchAlgorithm.NormalizePhone(input.Phone);
        var alreadyRegistered = await _context.PrizeWheelPlayers.AsNoTracking()
            .AnyAsync(p => p.WheelId == wheelId && p.PhoneNormalized == normalizedPhone, cancellationToken);
        if (alreadyRegistered)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.PhoneAlreadyRegistered());

        var now = _clock.GetUtcNow();
        var turnCode = await GenerateUniqueTurnCodeAsync(wheelId, cancellationToken);

        var player = new PrizeWheelPlayerData
        {
            Id = Guid.NewGuid(),
            WheelId = wheelId,
            FullName = input.FullName.Trim(),
            Phone = input.Phone.Trim(),
            PhoneNormalized = normalizedPhone,
            Email = string.IsNullOrWhiteSpace(input.Email) ? null : input.Email.Trim().ToLowerInvariant(),
            TurnCode = turnCode,
            ConsentAccepted = true,
            ConsentAcceptedAt = now,
            CreatedAt = now,
        };

        var saveResult = await DbResult.TryAsync(_logger, "registrar jugador público en ruleta", async () =>
        {
            _context.PrizeWheelPlayers.Add(player);
            await _context.SaveChangesAsync(cancellationToken);
            return (ToDomain(player), wheel.Name);
        });

        if (saveResult.IsFailure && saveResult.Error.Kind == ErrorKind.Conflict)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.PhoneAlreadyRegistered());

        return saveResult;
    }

    private async Task<string> GenerateUniqueTurnCodeAsync(Guid wheelId, CancellationToken cancellationToken)
    {
        for (var i = 0; i < 10; i++)
        {
            var code = PrizeWheelBatchAlgorithm.GenerateShortCode("T", 6);
            var exists = await _context.PrizeWheelPlayers.AsNoTracking()
                .AnyAsync(p => p.WheelId == wheelId && p.TurnCode == code, cancellationToken);
            if (!exists)
                return code;
        }
        return PrizeWheelBatchAlgorithm.GenerateShortCode("T", 8);
    }

    private async Task<Result<PrizeWheelIdentifiedPerson, BaseError>> ResolvePersonAsync(
        PrizeWheelData wheel, string identifier, CancellationToken cancellationToken)
    {
        var trimmed = identifier.Trim();

        if (wheel.ParticipationMode is PrizeWheelParticipationModes.GuestList or PrizeWheelParticipationModes.CheckedIn)
        {
            var rosterEventId = await _context.Events.IgnoreQueryFilters().AsNoTracking()
                .Where(e => e.Id == wheel.EventId)
                .Select(e => e.ParentEventId ?? e.Id)
                .FirstOrDefaultAsync(cancellationToken);

            var normalizedId = PersonText.NormalizeId(trimmed);
            var lower = trimmed.ToLowerInvariant();

            var participant = await _context.RaffleParticipants.AsNoTracking()
                .Where(p => p.EventId == rosterEventId && (
                    (p.QrCode != null && p.QrCode.ToLower() == lower) ||
                    (p.EmployeeCodeNormalized != null && p.EmployeeCodeNormalized == normalizedId) ||
                    (p.EmailNormalized != null && p.EmailNormalized == lower)))
                .FirstOrDefaultAsync(cancellationToken);

            if (participant is null)
                return Result.Failure<PrizeWheelIdentifiedPerson, BaseError>(PrizeWheelErrors.PersonNotFound());

            if (wheel.ParticipationMode == PrizeWheelParticipationModes.CheckedIn && !participant.CheckedIn)
                return Result.Failure<PrizeWheelIdentifiedPerson, BaseError>(PrizeWheelErrors.NotCheckedIn());

            var personKey = $"participant:{participant.Id}";
            var attemptsUsed = await CountConsumedAttemptsAsync(wheel.Id, personKey, cancellationToken);
            var displayId = participant.EmployeeCode ?? participant.EmailNormalized ?? participant.QrCode ?? trimmed;

            return Result.Success<PrizeWheelIdentifiedPerson, BaseError>(new PrizeWheelIdentifiedPerson(
                personKey,
                participant.FullName,
                displayId,
                attemptsUsed,
                wheel.MaxAttemptsPerPerson,
                Math.Max(0, wheel.MaxAttemptsPerPerson - attemptsUsed),
                participant.Id,
                null));
        }

        if (wheel.ParticipationMode == PrizeWheelParticipationModes.PublicRegistration)
        {
            var upper = trimmed.ToUpperInvariant();
            var normalizedPhone = PrizeWheelBatchAlgorithm.NormalizePhone(trimmed);

            var player = await _context.PrizeWheelPlayers.AsNoTracking()
                .Where(p => p.WheelId == wheel.Id && (
                    p.TurnCode == upper ||
                    (normalizedPhone.Length >= 7 && p.PhoneNormalized == normalizedPhone)))
                .FirstOrDefaultAsync(cancellationToken);

            if (player is null)
                return Result.Failure<PrizeWheelIdentifiedPerson, BaseError>(PrizeWheelErrors.PersonNotFound());

            var personKey = $"player:{player.Id}";
            var attemptsUsed = await CountConsumedAttemptsAsync(wheel.Id, personKey, cancellationToken);

            return Result.Success<PrizeWheelIdentifiedPerson, BaseError>(new PrizeWheelIdentifiedPerson(
                personKey,
                player.FullName,
                player.TurnCode,
                attemptsUsed,
                wheel.MaxAttemptsPerPerson,
                Math.Max(0, wheel.MaxAttemptsPerPerson - attemptsUsed),
                null,
                player.Id));
        }

        return Result.Failure<PrizeWheelIdentifiedPerson, BaseError>(PrizeWheelErrors.PersonNotFound());
    }

    private Task<int> CountConsumedAttemptsAsync(Guid wheelId, string personKey, CancellationToken cancellationToken) =>
        _context.PrizeWheelSpins.AsNoTracking()
            .CountAsync(s => s.WheelId == wheelId
                && s.PersonKey == personKey
                && s.Category != PrizeWheelCategories.Retry, cancellationToken);

    private async Task<PrizeWheel> HydrateWheelAsync(PrizeWheelData row, CancellationToken cancellationToken)
    {
        var segments = await _context.PrizeWheelSegments.AsNoTracking()
            .Where(s => s.WheelId == row.Id)
            .OrderBy(s => s.SortOrder)
            .ToListAsync(cancellationToken);

        var batchCounts = await _context.PrizeWheelSpins.AsNoTracking()
            .Where(s => s.WheelId == row.Id && s.BatchNumber == row.CurrentBatchNumber)
            .GroupBy(s => s.BatchSlotCategory)
            .Select(g => new { Category = g.Key, Count = g.Count() })
            .ToListAsync(cancellationToken);

        var totalSpins = await _context.PrizeWheelSpins.AsNoTracking()
            .CountAsync(s => s.WheelId == row.Id, cancellationToken);

        var totalDelivered = await _context.PrizeWheelSpins.AsNoTracking()
            .CountAsync(s => s.WheelId == row.Id && s.Delivered, cancellationToken);

        var totalPlayers = await _context.PrizeWheelPlayers.AsNoTracking()
            .CountAsync(p => p.WheelId == row.Id, cancellationToken);

        var progress = new PrizeWheelBatchProgress(
            row.CurrentBatchNumber,
            row.QuotaStrong,
            row.QuotaPromo,
            row.QuotaRetry,
            row.QuotaNone,
            batchCounts.FirstOrDefault(x => x.Category == PrizeWheelCategories.Strong)?.Count ?? 0,
            batchCounts.FirstOrDefault(x => x.Category == PrizeWheelCategories.Promo)?.Count ?? 0,
            batchCounts.FirstOrDefault(x => x.Category == PrizeWheelCategories.Retry)?.Count ?? 0,
            batchCounts.FirstOrDefault(x => x.Category == PrizeWheelCategories.None)?.Count ?? 0);

        return new PrizeWheel(
            row.Id,
            row.EventId,
            row.AccountId,
            row.Name,
            row.IsOpen,
            row.ParticipationMode,
            row.MaxAttemptsPerPerson,
            row.QuotaStrong,
            row.QuotaPromo,
            row.QuotaRetry,
            row.QuotaNone,
            row.CurrentBatchNumber,
            row.CreatedAt,
            row.UpdatedAt,
            segments.Select(ToDomain).ToList(),
            progress,
            totalSpins,
            totalDelivered,
            totalPlayers,
            row.TermsText);
    }

    private static string? NormalizeTerms(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    private static PrizeWheelSegment ToDomain(PrizeWheelSegmentData s) => new(
        s.Id,
        s.WheelId,
        s.SortOrder,
        s.Label,
        s.Category,
        s.InitialStock,
        s.RemainingStock,
        s.Color,
        s.AvailableFrom,
        s.AvailableTo);

    private static PrizeWheelPlayer ToDomain(PrizeWheelPlayerData p) => new(
        p.Id,
        p.WheelId,
        p.FullName,
        p.Phone,
        p.Email,
        p.TurnCode,
        p.ConsentAccepted,
        p.ConsentAcceptedAt,
        p.CreatedAt);

    private static PrizeWheelSpin ToDomain(PrizeWheelSpinData s) => new(
        s.Id,
        s.WheelId,
        s.BatchNumber,
        s.SegmentId,
        s.SegmentLabel,
        s.Category,
        s.BatchSlotCategory,
        s.PersonKey,
        s.PersonName,
        s.PersonIdentifier,
        s.ParticipantId,
        s.PlayerId,
        s.ClaimCode,
        s.Delivered,
        s.DeliveredAt,
        s.DeliveredById,
        s.DeliveredByName,
        s.SpunById,
        s.SpunAt,
        s.RequestId);
}
