using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// La presencia del ganador en la sala. Quien no llega a tiempo no se anula: queda
/// <see cref="Unconfirmed"/>, con su nota, para confirmarlo o descartarlo (anularlo) después.
/// </summary>
public static class PrizeDrawPresence
{
    public const string Confirmed = "confirmed";
    public const string Unconfirmed = "unconfirmed";

    public const int MaxNoteLength = 500;

    public static bool IsValid(string? status) => status is Confirmed or Unconfirmed;

    public static BaseError Invalid() => new(
        "La presencia debe ser confirmed o unconfirmed, con una nota de hasta 500 caracteres.",
        "PRESENCE_INVALID",
        ErrorKind.Invalid);

    public static BaseError NoLiveDraw() => new(
        "El premio no tiene un ganador vivo.",
        "PRESENCE_NO_LIVE_DRAW",
        ErrorKind.Conflict);

    /// <summary>Hay ganadores sin confirmar y premios sin ganador: no se puede cerrar todavía.</summary>
    public static BaseError UnconfirmedWithPrizesLeft(int prizesLeft) => new(
        $"Hay ganadores sin confirmar y {prizesLeft} premio(s) sin ganador. Sortea o vuelve a sortear esos premios antes de completar.",
        "RAFFLE_UNCONFIRMED_WITH_PRIZES_LEFT",
        ErrorKind.Conflict);
}
