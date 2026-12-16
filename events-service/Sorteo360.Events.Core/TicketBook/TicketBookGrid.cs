using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.TicketBook;

public static class TicketSlotState
{
    public const string Available = "available";
    public const string Reserved = "reserved";
    public const string Paid = "paid";
}

public sealed record TicketSlot(
    int Number,
    string State,
    string? BuyerName,
    string? BuyerPhone,
    string? BuyerEmail,
    DateTimeOffset? UpdatedAt);

/// <summary>Grilla de talonario digital: disponible / reservado / pagado (S16).</summary>
public sealed class TicketBookGrid
{
    private readonly TicketSlot[] _slots;

    public int TotalNumbers => _slots.Length;

    public TicketBookGrid(int totalNumbers)
    {
        var count = Math.Clamp(totalNumbers, 1, 10_000);
        _slots = new TicketSlot[count];
        for (var i = 0; i < count; i++)
            _slots[i] = new TicketSlot(i + 1, TicketSlotState.Available, null, null, null, null);
    }

    public IReadOnlyList<TicketSlot> Slots => _slots;

    /// <summary>Reconstruye el talonario guardado; un número de más o de menos lo descarta.</summary>
    public static TicketBookGrid Restore(IReadOnlyList<TicketSlot> slots)
    {
        var grid = new TicketBookGrid(slots.Count);
        for (var i = 0; i < grid._slots.Length; i++)
            grid._slots[i] = slots[i] with { Number = i + 1 };
        return grid;
    }

    public Result<TicketSlot, BaseError> Reserve(
        int number,
        string buyerName,
        string? buyerPhone,
        string? buyerEmail,
        DateTimeOffset now)
    {
        if (number < 1 || number > _slots.Length)
            return OutOfRange();
        if (string.IsNullOrWhiteSpace(buyerName))
            return Result.Failure<TicketSlot, BaseError>(new BaseError("Debe indicar el nombre del comprador.", "TICKET_BUYER_REQUIRED", ErrorKind.Invalid));

        var current = _slots[number - 1];
        if (current.State != TicketSlotState.Available)
            return Result.Failure<TicketSlot, BaseError>(new BaseError("Ese número ya no está disponible.", "TICKET_NOT_AVAILABLE", ErrorKind.Conflict));

        var updated = current with
        {
            State = TicketSlotState.Reserved,
            BuyerName = buyerName.Trim(),
            BuyerPhone = buyerPhone?.Trim(),
            BuyerEmail = buyerEmail?.Trim(),
            UpdatedAt = now,
        };
        _slots[number - 1] = updated;
        return Result.Success<TicketSlot, BaseError>(updated);
    }

    public Result<TicketSlot, BaseError> MarkPaid(int number, string? buyerName, DateTimeOffset now)
    {
        if (number < 1 || number > _slots.Length)
            return OutOfRange();

        var current = _slots[number - 1];
        if (current.State == TicketSlotState.Paid)
            return Result.Success<TicketSlot, BaseError>(current);

        var name = !string.IsNullOrWhiteSpace(buyerName) ? buyerName.Trim() : current.BuyerName;
        if (string.IsNullOrWhiteSpace(name))
            return Result.Failure<TicketSlot, BaseError>(new BaseError("Debe indicar el nombre del comprador.", "TICKET_BUYER_REQUIRED", ErrorKind.Invalid));

        var updated = current with
        {
            State = TicketSlotState.Paid,
            BuyerName = name,
            UpdatedAt = now,
        };
        _slots[number - 1] = updated;
        return Result.Success<TicketSlot, BaseError>(updated);
    }

    public Result<TicketSlot, BaseError> Release(int number, DateTimeOffset now)
    {
        if (number < 1 || number > _slots.Length)
            return OutOfRange();

        var current = _slots[number - 1];
        if (current.State == TicketSlotState.Paid)
            return Result.Failure<TicketSlot, BaseError>(new BaseError("Un boleto pagado no se puede liberar.", "TICKET_ALREADY_PAID", ErrorKind.Conflict));

        var updated = new TicketSlot(number, TicketSlotState.Available, null, null, null, now);
        _slots[number - 1] = updated;
        return Result.Success<TicketSlot, BaseError>(updated);
    }

    private static Result<TicketSlot, BaseError> OutOfRange() =>
        Result.Failure<TicketSlot, BaseError>(new BaseError("Número de boleto fuera de rango.", "TICKET_NUMBER_OUT_OF_RANGE", ErrorKind.NotFound));
}
