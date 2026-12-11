using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.PrizeWheels;

public interface IPrizeWheelRepository
{
    Task<Result<IReadOnlyList<PrizeWheel>, BaseError>> ListByEventAsync(Guid eventId, CancellationToken cancellationToken);
    Task<Result<PrizeWheel, BaseError>> GetByIdAsync(Guid wheelId, CancellationToken cancellationToken);
    Task<bool> ExistsVisibleAsync(Guid wheelId, CancellationToken cancellationToken);
    Task<Result<PrizeWheel, BaseError>> CreateAsync(Guid eventId, Guid accountId, SavePrizeWheelInput input, CancellationToken cancellationToken);
    Task<Result<PrizeWheel, BaseError>> UpdateAsync(Guid wheelId, SavePrizeWheelInput input, CancellationToken cancellationToken);
    Task<Result<PrizeWheel, BaseError>> SetOpenAsync(Guid wheelId, bool isOpen, CancellationToken cancellationToken);
    Task<UnitResult<BaseError>> DeleteAsync(Guid wheelId, CancellationToken cancellationToken);

    Task<Result<PrizeWheelIdentifiedPerson, BaseError>> IdentifyPersonAsync(Guid wheelId, string identifier, CancellationToken cancellationToken);

    Task<Result<PrizeWheelSpin, BaseError>> SpinAsync(
        Guid wheelId,
        Guid requestId,
        string? identifier,
        Guid? spunById,
        CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<PrizeWheelSpin>, BaseError>> ListSpinsAsync(Guid wheelId, CancellationToken cancellationToken);

    Task<Result<PrizeWheelSpin, BaseError>> MarkDeliveredAsync(
        Guid wheelId,
        Guid spinId,
        Guid? deliveredById,
        string? deliveredByName,
        CancellationToken cancellationToken);

    Task<Result<(PrizeWheelPublicInfo Info, Guid AccountId), BaseError>> GetPublicInfoAsync(Guid wheelId, CancellationToken cancellationToken);

    Task<Result<(PrizeWheelPlayer Player, string WheelName), BaseError>> RegisterPublicPlayerAsync(
        Guid wheelId,
        RegisterPrizeWheelPlayerInput input,
        CancellationToken cancellationToken);
}
