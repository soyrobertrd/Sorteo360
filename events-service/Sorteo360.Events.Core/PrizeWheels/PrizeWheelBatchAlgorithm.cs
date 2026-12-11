using System.Security.Cryptography;

namespace Sorteo360.Events.Core.PrizeWheels;

public sealed record BatchDrawOutcome(
    int BatchNumber,
    string BatchSlotCategory,
    string ActualCategory,
    Guid? SegmentId,
    string SegmentLabel);

/// <summary>
/// Algoritmo puro de dosificación por tanda y selección de casilla por existencias.
/// Usa <see cref="RandomNumberGenerator"/> por omisión; acepta un generador determinista para pruebas.
/// </summary>
public static class PrizeWheelBatchAlgorithm
{
    public static BatchDrawOutcome Draw(
        int currentBatchNumber,
        int quotaStrong,
        int quotaPromo,
        int quotaRetry,
        int quotaNone,
        int usedStrong,
        int usedPromo,
        int usedRetry,
        int usedNone,
        IReadOnlyList<PrizeWheelSegment> segments,
        Func<int, int>? nextInt = null,
        DateTimeOffset? now = null)
    {
        nextInt ??= RandomNumberGenerator.GetInt32;

        var remStrong = Math.Max(0, quotaStrong - usedStrong);
        var remPromo = Math.Max(0, quotaPromo - usedPromo);
        var remRetry = Math.Max(0, quotaRetry - usedRetry);
        var remNone = Math.Max(0, quotaNone - usedNone);
        var remTotal = remStrong + remPromo + remRetry + remNone;

        var batchNumber = currentBatchNumber;
        if (remTotal <= 0)
        {
            batchNumber = currentBatchNumber + 1;
            remStrong = Math.Max(0, quotaStrong);
            remPromo = Math.Max(0, quotaPromo);
            remRetry = Math.Max(0, quotaRetry);
            remNone = Math.Max(0, quotaNone);
            remTotal = remStrong + remPromo + remRetry + remNone;
        }

        if (remTotal <= 0)
            return FallbackNone(batchNumber, PrizeWheelCategories.None, segments, nextInt);

        // Franjas: una categoría con existencias pero ninguna casilla dentro de su ventana no entra al
        // sorteo de la tanda; su cupo se conserva para cuando abra la ventana. Sin `now` no se filtra.
        if (now.HasValue)
        {
            if (IsOutOfWindow(PrizeWheelCategories.Strong, segments, now.Value)) remStrong = 0;
            if (IsOutOfWindow(PrizeWheelCategories.Promo, segments, now.Value)) remPromo = 0;
            remTotal = remStrong + remPromo + remRetry + remNone;

            // Solo quedan cupos de categorías cerradas por franja: gira "sin premio" fuera de la tanda.
            if (remTotal <= 0)
                return FallbackNone(batchNumber, PrizeWheelCategories.None, segments, nextInt);
        }

        var roll = nextInt(remTotal);
        string slotCategory;
        if (roll < remStrong)
            slotCategory = PrizeWheelCategories.Strong;
        else if (roll < remStrong + remPromo)
            slotCategory = PrizeWheelCategories.Promo;
        else if (roll < remStrong + remPromo + remRetry)
            slotCategory = PrizeWheelCategories.Retry;
        else
            slotCategory = PrizeWheelCategories.None;

        if (slotCategory is PrizeWheelCategories.Strong or PrizeWheelCategories.Promo)
        {
            var candidates = segments
                .Where(s => s.Category == slotCategory && s.RemainingStock > 0 && InWindow(s, now))
                .OrderBy(s => s.SortOrder)
                .ToList();

            var totalStock = candidates.Sum(s => s.RemainingStock);
            if (totalStock <= 0)
                return FallbackNone(batchNumber, slotCategory, segments, nextInt);

            var stockRoll = nextInt(totalStock);
            var cumulative = 0;
            foreach (var seg in candidates)
            {
                cumulative += seg.RemainingStock;
                if (stockRoll < cumulative)
                    return new BatchDrawOutcome(batchNumber, slotCategory, slotCategory, seg.Id, seg.Label);
            }

            var last = candidates[^1];
            return new BatchDrawOutcome(batchNumber, slotCategory, slotCategory, last.Id, last.Label);
        }

        if (slotCategory == PrizeWheelCategories.Retry)
        {
            var retrySegments = segments
                .Where(s => s.Category == PrizeWheelCategories.Retry)
                .OrderBy(s => s.SortOrder)
                .ToList();

            if (retrySegments.Count == 0)
                return new BatchDrawOutcome(batchNumber, slotCategory, PrizeWheelCategories.Retry, null, "Otro intento");

            var chosen = retrySegments[nextInt(retrySegments.Count)];
            return new BatchDrawOutcome(batchNumber, slotCategory, PrizeWheelCategories.Retry, chosen.Id, chosen.Label);
        }

        return FallbackNone(batchNumber, slotCategory, segments, nextInt);
    }

    /// <summary>La casilla está disponible ahora: sin ventana, o con <paramref name="now"/> dentro de ella.</summary>
    public static bool InWindow(PrizeWheelSegment segment, DateTimeOffset? now) =>
        now is null
        || ((segment.AvailableFrom is null || now >= segment.AvailableFrom)
            && (segment.AvailableTo is null || now < segment.AvailableTo));

    /// <summary>Hay casillas de la categoría con existencias, pero ninguna dentro de su ventana.</summary>
    private static bool IsOutOfWindow(string category, IReadOnlyList<PrizeWheelSegment> segments, DateTimeOffset now)
    {
        var stocked = segments.Where(s => s.Category == category && s.RemainingStock > 0).ToList();
        return stocked.Count > 0 && !stocked.Any(s => InWindow(s, now));
    }

    private static BatchDrawOutcome FallbackNone(
        int batchNumber,
        string slotCategory,
        IReadOnlyList<PrizeWheelSegment> segments,
        Func<int, int> nextInt)
    {
        var noneSegments = segments
            .Where(s => s.Category == PrizeWheelCategories.None)
            .OrderBy(s => s.SortOrder)
            .ToList();

        if (noneSegments.Count == 0)
            return new BatchDrawOutcome(batchNumber, slotCategory, PrizeWheelCategories.None, null, "Sin premio");

        var chosen = noneSegments[nextInt(noneSegments.Count)];
        return new BatchDrawOutcome(batchNumber, slotCategory, PrizeWheelCategories.None, chosen.Id, chosen.Label);
    }

    /// <summary>
    /// Normaliza un número de teléfono a solo dígitos para evitar duplicados por formato
    /// (por ejemplo <c>8095550101</c> y <c>+1 809 555 0101</c>).
    /// </summary>
    public static string NormalizePhone(string phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
            return string.Empty;
        var digits = new string(phone.Where(char.IsDigit).ToArray());
        if (digits.Length == 11 && digits.StartsWith('1'))
            digits = digits[1..];
        return digits;
    }

    /// <summary>Genera un código corto alfanumérico sin caracteres ambiguos (O/0, I/1).</summary>
    public static string GenerateShortCode(string prefix, int length = 6)
    {
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var chars = new char[length];
        for (var i = 0; i < length; i++)
            chars[i] = alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
        return $"{prefix}-{new string(chars)}";
    }
}
