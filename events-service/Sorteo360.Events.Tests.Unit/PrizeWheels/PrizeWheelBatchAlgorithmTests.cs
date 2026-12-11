using Sorteo360.Events.Core.PrizeWheels;

namespace Sorteo360.Events.Tests.Unit.PrizeWheels;

public sealed class PrizeWheelBatchAlgorithmTests
{
    private static List<PrizeWheelSegment> DefaultSegments(int strongStock = 5, int promoStock = 20) =>
    [
        new(Guid.NewGuid(), Guid.Empty, 0, "Smart TV", PrizeWheelCategories.Strong, strongStock, strongStock, null),
        new(Guid.NewGuid(), Guid.Empty, 1, "Sombrilla", PrizeWheelCategories.Promo, promoStock / 2, promoStock / 2, null),
        new(Guid.NewGuid(), Guid.Empty, 2, "Termo", PrizeWheelCategories.Promo, promoStock - (promoStock / 2), promoStock - (promoStock / 2), null),
        new(Guid.NewGuid(), Guid.Empty, 3, "Otro intento", PrizeWheelCategories.Retry, 0, 0, null),
        new(Guid.NewGuid(), Guid.Empty, 4, "Sin premio", PrizeWheelCategories.None, 0, 0, null),
    ];

    [Fact]
    public void CompleteBatch_ProducesExactConfiguredQuotas()
    {
        var segments = DefaultSegments(strongStock: 5, promoStock: 20);
        int usedStrong = 0, usedPromo = 0, usedRetry = 0, usedNone = 0;

        for (var i = 0; i < 31; i++)
        {
            var outcome = PrizeWheelBatchAlgorithm.Draw(
                currentBatchNumber: 1,
                quotaStrong: 1,
                quotaPromo: 10,
                quotaRetry: 5,
                quotaNone: 15,
                usedStrong: usedStrong,
                usedPromo: usedPromo,
                usedRetry: usedRetry,
                usedNone: usedNone,
                segments: segments);

            Assert.Equal(1, outcome.BatchNumber);
            switch (outcome.BatchSlotCategory)
            {
                case PrizeWheelCategories.Strong: usedStrong++; break;
                case PrizeWheelCategories.Promo: usedPromo++; break;
                case PrizeWheelCategories.Retry: usedRetry++; break;
                case PrizeWheelCategories.None: usedNone++; break;
            }
        }

        Assert.Equal(1, usedStrong);
        Assert.Equal(10, usedPromo);
        Assert.Equal(5, usedRetry);
        Assert.Equal(15, usedNone);

        // El giro 32 abre la tanda 2.
        var next = PrizeWheelBatchAlgorithm.Draw(
            currentBatchNumber: 1,
            quotaStrong: 1,
            quotaPromo: 10,
            quotaRetry: 5,
            quotaNone: 15,
            usedStrong: usedStrong,
            usedPromo: usedPromo,
            usedRetry: usedRetry,
            usedNone: usedNone,
            segments: segments);

        Assert.Equal(2, next.BatchNumber);
    }

    [Fact]
    public void ExhaustedCategory_FallsBackToNone_AndAdvancesBatchSlot()
    {
        var segments = DefaultSegments(strongStock: 0, promoStock: 10);

        var outcome = PrizeWheelBatchAlgorithm.Draw(
            currentBatchNumber: 1,
            quotaStrong: 1,
            quotaPromo: 0,
            quotaRetry: 0,
            quotaNone: 0,
            usedStrong: 0,
            usedPromo: 0,
            usedRetry: 0,
            usedNone: 0,
            segments: segments);

        Assert.Equal(PrizeWheelCategories.Strong, outcome.BatchSlotCategory);
        Assert.Equal(PrizeWheelCategories.None, outcome.ActualCategory);
        Assert.Equal("Sin premio", outcome.SegmentLabel);
    }

    [Fact]
    public void LoweredQuotaMidBatch_NeverProducesNegativeRemaining()
    {
        var segments = DefaultSegments(strongStock: 5, promoStock: 5);

        // Ya se usaron 10 promo en la tanda, pero el operador bajó el cupo a 4.
        var outcome = PrizeWheelBatchAlgorithm.Draw(
            currentBatchNumber: 1,
            quotaStrong: 0,
            quotaPromo: 4,
            quotaRetry: 0,
            quotaNone: 1,
            usedStrong: 0,
            usedPromo: 10,
            usedRetry: 0,
            usedNone: 0,
            segments: segments);

        Assert.Equal(1, outcome.BatchNumber);
        Assert.Equal(PrizeWheelCategories.None, outcome.ActualCategory);
    }

    private static readonly DateTimeOffset Noon = new(2027, 3, 5, 12, 0, 0, TimeSpan.Zero);

    private static List<PrizeWheelSegment> WithStrongWindow(DateTimeOffset? from, DateTimeOffset? to)
    {
        var segments = DefaultSegments();
        segments[0] = segments[0] with { AvailableFrom = from, AvailableTo = to };
        return segments;
    }

    [Fact]
    public void Windows_WithoutAny_BehaveLikeNoClock()
    {
        var segments = DefaultSegments();
        for (var seed = 0; seed < 40; seed++)
        {
            var a = new Random(seed);
            var b = new Random(seed);
            var without = PrizeWheelBatchAlgorithm.Draw(1, 1, 10, 5, 15, 0, 0, 0, 0, segments, a.Next);
            var with = PrizeWheelBatchAlgorithm.Draw(1, 1, 10, 5, 15, 0, 0, 0, 0, segments, b.Next, Noon);
            Assert.Equal(without.ActualCategory, with.ActualCategory);
            Assert.Equal(without.SegmentId, with.SegmentId);
        }
    }

    [Fact]
    public void ClosedStrongWindow_NeverDrawsStrong_AndKeepsItsQuota()
    {
        // La ventana del premio fuerte abre a las 15:00; son las 12:00.
        var segments = WithStrongWindow(Noon.AddHours(3), null);
        int usedPromo = 0, usedRetry = 0, usedNone = 0;

        for (var i = 0; i < 30; i++)
        {
            var outcome = PrizeWheelBatchAlgorithm.Draw(
                1, 1, 10, 5, 15, 0, usedPromo, usedRetry, usedNone, segments, now: Noon);

            Assert.Equal(1, outcome.BatchNumber);
            Assert.NotEqual(PrizeWheelCategories.Strong, outcome.ActualCategory);
            switch (outcome.BatchSlotCategory)
            {
                case PrizeWheelCategories.Promo: usedPromo++; break;
                case PrizeWheelCategories.Retry: usedRetry++; break;
                case PrizeWheelCategories.None: usedNone++; break;
            }
        }

        // Con los 30 cupos restantes gastados, el cupo fuerte sigue sin usarse: la tanda no avanzó.
        Assert.Equal(10, usedPromo);
        Assert.Equal(5, usedRetry);
        Assert.Equal(15, usedNone);

        // Ya dentro de la ventana, el único cupo pendiente es el fuerte y sale.
        var open = PrizeWheelBatchAlgorithm.Draw(
            1, 1, 10, 5, 15, 0, usedPromo, usedRetry, usedNone, segments, now: Noon.AddHours(4));
        Assert.Equal(PrizeWheelCategories.Strong, open.ActualCategory);
        Assert.Equal(1, open.BatchNumber);
    }

    [Fact]
    public void OnlyClosedQuotaLeft_GivesNone_WithoutOpeningNewBatch()
    {
        var segments = WithStrongWindow(Noon.AddHours(3), null);
        var outcome = PrizeWheelBatchAlgorithm.Draw(
            1, 1, 10, 5, 15, 0, 10, 5, 15, segments, now: Noon);

        Assert.Equal(1, outcome.BatchNumber);
        Assert.Equal(PrizeWheelCategories.None, outcome.ActualCategory);
    }

    [Fact]
    public void NormalizePhone_StripsFormatting_AndLeadingCountryCode()
    {
        Assert.Equal("8095551234", PrizeWheelBatchAlgorithm.NormalizePhone("+1 (809) 555-1234"));
        Assert.Equal("8095551234", PrizeWheelBatchAlgorithm.NormalizePhone("809.555.1234"));
        Assert.Equal("8095551234", PrizeWheelBatchAlgorithm.NormalizePhone("8095551234"));
    }
}
