using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Accounts;

/// <summary>
/// Evalúa los topes del plan vigente de la cuenta antes de crear sorteos, rondas, premios,
/// importar participantes o usar funciones de pago (§9.4).
/// </summary>
public interface IPlanLimitGuard
{
    Task<UnitResult<BaseError>> EnsureCanCreateRaffleAsync(Guid accountId, CancellationToken cancellationToken);
    Task<UnitResult<BaseError>> RecordRaffleCreatedAsync(Guid accountId, CancellationToken cancellationToken);
    Task<UnitResult<BaseError>> EnsureCanAddRoundAsync(Guid eventId, int currentRounds, CancellationToken cancellationToken, int addingCount = 1);
    Task<UnitResult<BaseError>> EnsureCanAddPrizesAsync(Guid eventId, int currentPrizes, int addingCount, CancellationToken cancellationToken);
    Task<Result<PlanParticipantLimitCheck, BaseError>> CheckParticipantLimitAsync(
        Guid eventId, int resultingTotal, int currentCount, CancellationToken cancellationToken);
    Task<UnitResult<BaseError>> EnsureFeatureEnabledAsync(Guid accountId, string featureKey, CancellationToken cancellationToken);

    /// <summary>Exige el interruptor de la regla de puntualidad.</summary>
    Task<UnitResult<BaseError>> EnsureEarlyBirdAsync(CancellationToken cancellationToken);

    /// <summary>Exige el interruptor encendido y un plan con sorteo ponderado para cargar boletos.</summary>
    Task<UnitResult<BaseError>> EnsureWeightedTicketsAsync(Guid eventId, CancellationToken cancellationToken);

    /// <summary>Facturas y puntos: sus dos interruptores encendidos y un plan con API y ponderado.</summary>
    Task<UnitResult<BaseError>> EnsureEntriesAsync(Guid accountId, CancellationToken cancellationToken);

    /// <summary>Ruleta de premios en stand: interruptor encendido y plan Pro o Avanzado.</summary>
    /// <summary>Interruptores de facturas y ponderado encendidos, cuenta activa y plan con sorteo ponderado.</summary>
    Task<UnitResult<BaseError>> EnsureInvoicePortalAsync(Guid accountId, CancellationToken cancellationToken);

    Task<UnitResult<BaseError>> EnsurePrizeWheelAsync(Guid accountId, CancellationToken cancellationToken);
}

public sealed record PlanParticipantLimitCheck(bool Allowed, int? Limit, int? Remaining);

