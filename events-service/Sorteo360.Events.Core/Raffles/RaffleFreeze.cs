using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Errors;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// Lo que escribe el arranque: el sorteo en curso y una fila por cada persona en la puerta (spec 01
/// §4). Es lo único que el repositorio guarda, y lo guarda entero o nada.
/// </summary>
public sealed record RaffleFreeze(Raffle Started, IReadOnlyList<RaffleAttendee> Attendees)
{
    /// <summary>
    /// El congelado, decidido sobre el sorteo y las decisiones manuales tal como se leen bajo el
    /// bloqueo de su fila, y sobre la puerta leída en vivo antes de tomarlo. Puro: no lee nada ni mira la hora.
    /// <para>
    /// <c>RAFFLE_NOT_DRAFT</c> si otro arranque llegó antes; <c>RAFFLE_NO_PARTICIPANTS</c> si el
    /// bombo queda vacío, sea porque nadie llegó o porque todos quedaron fuera.
    /// </para>
    /// </summary>
    public static Result<RaffleFreeze, BaseError> Create(
        Raffle locked,
        IReadOnlyList<Attendee> door,
        IReadOnlyCollection<AttendeeOverride> overrides,
        Guid startedById,
        DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(locked);
        ArgumentNullException.ThrowIfNull(door);
        ArgumentNullException.ThrowIfNull(overrides);

        var started = locked.Start(startedById, now);
        if (started.IsFailure)
            return Result.Failure<RaffleFreeze, BaseError>(started.Error);

        var classified = Qualification.Classify(door, overrides);
        if (classified.Qualified == 0)
            return Result.Failure<RaffleFreeze, BaseError>(RaffleErrors.NoParticipants());

        return new RaffleFreeze(started.Value, classified.Attendees.Select(RaffleAttendee.From).ToList());
    }
}
