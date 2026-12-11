using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.PrizeWheels;

public sealed class PrizeWheelService
{
    private readonly IPrizeWheelRepository _repository;
    private readonly IPlanLimitGuard _planLimitGuard;
    private readonly ICurrentAccount _currentAccount;

    public PrizeWheelService(
        IPrizeWheelRepository repository,
        IPlanLimitGuard planLimitGuard,
        ICurrentAccount currentAccount)
    {
        ArgumentNullException.ThrowIfNull(repository);
        ArgumentNullException.ThrowIfNull(planLimitGuard);
        ArgumentNullException.ThrowIfNull(currentAccount);
        _repository = repository;
        _planLimitGuard = planLimitGuard;
        _currentAccount = currentAccount;
    }

    public Task<Result<IReadOnlyList<PrizeWheel>, BaseError>> ListByEventAsync(Guid eventId, CancellationToken cancellationToken) =>
        _repository.ListByEventAsync(eventId, cancellationToken);

    public Task<Result<PrizeWheel, BaseError>> GetByIdAsync(Guid wheelId, CancellationToken cancellationToken) =>
        _repository.GetByIdAsync(wheelId, cancellationToken);

    public Task<bool> ExistsVisibleAsync(Guid wheelId, CancellationToken cancellationToken) =>
        _repository.ExistsVisibleAsync(wheelId, cancellationToken);

    public async Task<Result<PrizeWheel, BaseError>> CreateAsync(
        Guid eventId, SavePrizeWheelInput input, CancellationToken cancellationToken)
    {
        var guard = await _planLimitGuard.EnsurePrizeWheelAsync(_currentAccount.AccountId, cancellationToken);
        if (guard.IsFailure)
            return Result.Failure<PrizeWheel, BaseError>(guard.Error);

        var validation = ValidateConfiguration(input);
        if (validation.IsFailure)
            return Result.Failure<PrizeWheel, BaseError>(validation.Error);

        return await _repository.CreateAsync(eventId, _currentAccount.AccountId, input, cancellationToken);
    }

    public async Task<Result<PrizeWheel, BaseError>> UpdateAsync(
        Guid wheelId, SavePrizeWheelInput input, CancellationToken cancellationToken)
    {
        var guard = await _planLimitGuard.EnsurePrizeWheelAsync(_currentAccount.AccountId, cancellationToken);
        if (guard.IsFailure)
            return Result.Failure<PrizeWheel, BaseError>(guard.Error);

        var validation = ValidateConfiguration(input);
        if (validation.IsFailure)
            return Result.Failure<PrizeWheel, BaseError>(validation.Error);

        return await _repository.UpdateAsync(wheelId, input, cancellationToken);
    }

    public async Task<Result<PrizeWheel, BaseError>> SetOpenAsync(
        Guid wheelId, bool isOpen, CancellationToken cancellationToken)
    {
        if (isOpen)
        {
            var guard = await _planLimitGuard.EnsurePrizeWheelAsync(_currentAccount.AccountId, cancellationToken);
            if (guard.IsFailure)
                return Result.Failure<PrizeWheel, BaseError>(guard.Error);
        }

        return await _repository.SetOpenAsync(wheelId, isOpen, cancellationToken);
    }

    public Task<UnitResult<BaseError>> DeleteAsync(Guid wheelId, CancellationToken cancellationToken) =>
        _repository.DeleteAsync(wheelId, cancellationToken);

    public Task<Result<PrizeWheelIdentifiedPerson, BaseError>> IdentifyPersonAsync(
        Guid wheelId, string identifier, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(identifier))
            return Task.FromResult(Result.Failure<PrizeWheelIdentifiedPerson, BaseError>(PrizeWheelErrors.IdentifierRequired()));

        return _repository.IdentifyPersonAsync(wheelId, identifier.Trim(), cancellationToken);
    }

    public async Task<Result<PrizeWheelSpin, BaseError>> SpinAsync(
        Guid wheelId, Guid requestId, string? identifier, Guid? spunById, CancellationToken cancellationToken)
    {
        var guard = await _planLimitGuard.EnsurePrizeWheelAsync(_currentAccount.AccountId, cancellationToken);
        if (guard.IsFailure)
            return Result.Failure<PrizeWheelSpin, BaseError>(guard.Error);

        if (requestId == Guid.Empty)
            requestId = Guid.NewGuid();

        return await _repository.SpinAsync(wheelId, requestId, identifier?.Trim(), spunById, cancellationToken);
    }

    public Task<Result<IReadOnlyList<PrizeWheelSpin>, BaseError>> ListSpinsAsync(
        Guid wheelId, CancellationToken cancellationToken) =>
        _repository.ListSpinsAsync(wheelId, cancellationToken);

    public Task<Result<PrizeWheelSpin, BaseError>> MarkDeliveredAsync(
        Guid wheelId, Guid spinId, Guid? deliveredById, string? deliveredByName, CancellationToken cancellationToken) =>
        _repository.MarkDeliveredAsync(wheelId, spinId, deliveredById, deliveredByName, cancellationToken);

    public async Task<Result<PrizeWheelPublicInfo, BaseError>> GetPublicInfoAsync(
        Guid wheelId, CancellationToken cancellationToken)
    {
        var infoResult = await _repository.GetPublicInfoAsync(wheelId, cancellationToken);
        if (infoResult.IsFailure)
            return Result.Failure<PrizeWheelPublicInfo, BaseError>(infoResult.Error);

        var guard = await _planLimitGuard.EnsurePrizeWheelAsync(infoResult.Value.AccountId, cancellationToken);
        if (guard.IsFailure)
            return Result.Failure<PrizeWheelPublicInfo, BaseError>(guard.Error);

        return Result.Success<PrizeWheelPublicInfo, BaseError>(infoResult.Value.Info);
    }

    public async Task<Result<(PrizeWheelPlayer Player, string WheelName), BaseError>> RegisterPublicPlayerAsync(
        Guid wheelId, RegisterPrizeWheelPlayerInput input, CancellationToken cancellationToken)
    {
        if (!input.ConsentAccepted)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.ConsentRequired());

        var infoResult = await _repository.GetPublicInfoAsync(wheelId, cancellationToken);
        if (infoResult.IsFailure)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(infoResult.Error);

        var guard = await _planLimitGuard.EnsurePrizeWheelAsync(infoResult.Value.AccountId, cancellationToken);
        if (guard.IsFailure)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(guard.Error);

        if (!infoResult.Value.Info.AllowsPublicRegistration)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.PublicRegistrationDisabled());

        if (string.IsNullOrWhiteSpace(input.FullName) || input.FullName.Trim().Length > 160)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.InvalidConfiguration("El nombre es obligatorio (máximo 160 caracteres)."));

        if (string.IsNullOrWhiteSpace(input.Phone) || input.Phone.Trim().Length > 40)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.InvalidConfiguration("El teléfono es obligatorio (máximo 40 caracteres)."));

        var normalizedPhone = PrizeWheelBatchAlgorithm.NormalizePhone(input.Phone);
        if (normalizedPhone.Length < 7)
            return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.InvalidConfiguration("Ingresa un número de teléfono válido."));

        if (!string.IsNullOrWhiteSpace(input.Email))
        {
            var email = input.Email.Trim();
            if (email.Length > 200 || !System.Net.Mail.MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !email.Contains('.'))
                return Result.Failure<(PrizeWheelPlayer, string), BaseError>(PrizeWheelErrors.InvalidConfiguration("Ingresa un correo electrónico válido (máximo 200 caracteres)."));
        }

        return await _repository.RegisterPublicPlayerAsync(wheelId, input, cancellationToken);
    }

    private static UnitResult<BaseError> ValidateConfiguration(SavePrizeWheelInput input)
    {
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length > 160)
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("El nombre de la ruleta es obligatorio (máximo 160 caracteres)."));

        if (!PrizeWheelParticipationModes.IsValid(input.ParticipationMode))
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("El modo de participación no es válido."));

        if (input.MaxAttemptsPerPerson < 1 || input.MaxAttemptsPerPerson > 100)
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("Los intentos por persona deben estar entre 1 y 100."));

        if (input.QuotaStrong < 0 || input.QuotaPromo < 0 || input.QuotaRetry < 0 || input.QuotaNone < 0)
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("Los cupos de la tanda no pueden ser negativos."));

        if (input.QuotaStrong + input.QuotaPromo + input.QuotaRetry + input.QuotaNone < 1)
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("La tanda debe tener al menos un cupo."));

        if (input.TermsText is not null && input.TermsText.Trim().Length > 2000)
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("Las bases de participación no pueden superar los 2000 caracteres."));

        if (input.Segments is null || input.Segments.Count < 2 || input.Segments.Count > 24)
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("La ruleta debe tener entre 2 y 24 casillas."));

        foreach (var seg in input.Segments)
        {
            if (string.IsNullOrWhiteSpace(seg.Label) || seg.Label.Trim().Length > 120)
                return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("Cada casilla debe tener una etiqueta (máximo 120 caracteres)."));

            if (!PrizeWheelCategories.IsValid(seg.Category))
                return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration($"Categoría inválida en la casilla '{seg.Label}'."));

            if (seg.InitialStock < 0 || (seg.RemainingStock.HasValue && seg.RemainingStock.Value < 0))
                return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration($"Las existencias de '{seg.Label}' no pueden ser negativas."));

            if (seg.AvailableFrom.HasValue && seg.AvailableTo.HasValue && seg.AvailableFrom >= seg.AvailableTo)
                return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration($"La franja de '{seg.Label}' debe terminar después de empezar."));

            if (!string.IsNullOrWhiteSpace(seg.Color) && seg.Color.Trim().Length > 32)
                return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration($"El color de '{seg.Label}' supera los 32 caracteres."));
        }

        if (!input.Segments.Any(s => s.Category == PrizeWheelCategories.None))
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("La ruleta debe tener al menos una casilla de tipo 'Sin premio'."));

        if (input.QuotaStrong > 0 && !input.Segments.Any(s => s.Category == PrizeWheelCategories.Strong))
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("Si el cupo de premio fuerte es mayor que 0, agrega al menos una casilla fuerte."));

        if (input.QuotaPromo > 0 && !input.Segments.Any(s => s.Category == PrizeWheelCategories.Promo))
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("Si el cupo promocional es mayor que 0, agrega al menos una casilla promocional."));

        if (input.QuotaRetry > 0 && !input.Segments.Any(s => s.Category == PrizeWheelCategories.Retry))
            return UnitResult.Failure(PrizeWheelErrors.InvalidConfiguration("Si el cupo de otro intento es mayor que 0, agrega al menos una casilla de otro intento."));

        return UnitResult.Success<BaseError>();
    }
}
