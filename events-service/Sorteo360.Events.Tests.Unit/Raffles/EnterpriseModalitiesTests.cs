using Shouldly;
using Sorteo360.Events.Core.Modalities;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class EnterpriseModalitiesTests
{
    [Fact]
    public void CorporateModalities_TenurePassportPerksAndSpeedTriviaWork()
    {
        // 1. Tenure + KPI + Compliance
        TenureKpiCalculator.CalculateTickets(yearsOfService: 6, kpiMultiplier: 1.5, completedCompliance: true)
            .ShouldBe(7); // 4 * 1.5 + 1 = 7

        // 2. Booth Passport
        var passport = new BoothPassportTracker(["stand-a", "stand-b", "stand-c"], minStationsRequired: 2);
        passport.RecordScan("ana@a.com", "stand-a").Value.UnlockedRaffle.ShouldBeFalse();
        passport.RecordScan("ana@a.com", "stand-b").Value.UnlockedRaffle.ShouldBeTrue();

        // 3. Perks Raffle by branch
        var winners = PerksRaffleEngine.Draw(
            [new PerkDefinition("vip-parking", "Parqueo VIP", Quota: 1, Branch: "SDQ")],
            [new PerkApplicant("1", "Luis STI", "STI"), new PerkApplicant("2", "Ana SDQ", "SDQ")]);
        winners.Count.ShouldBe(1);
        winners[0].WinnerName.ShouldBe("Ana SDQ");

        // 4. Speed Trivia (Kahoot)
        var score = SpeedTriviaScorer.ScorePlayer(
            [new SpeedTriviaQuestion("q1", CorrectOptionIndex: 2, TimeLimitMs: 10_000)],
            new SpeedTriviaPlayer("Ana", "ana@a.com", [new SpeedTriviaAnswer("q1", 2, ElapsedMs: 1_000)]));
        score.CorrectCount.ShouldBe(1);
        score.Points.ShouldBeGreaterThan(900);
        score.TicketsEarned.ShouldBeGreaterThanOrEqualTo(1);
    }

    [Fact]
    public void RetailModalities_AlbumJackpotPinsAndBinSkuMultipliersWork()
    {
        // 5. Collectible Album
        var album = new CollectibleAlbumTracker(["P1", "P2"]);
        album.ClaimPiece("ana@a.com", "P1").Value.Completed.ShouldBeFalse();
        album.ClaimPiece("ana@a.com", "P2").Value.Completed.ShouldBeTrue();

        // 6. Jackpot Rollover
        var jackpot = new JackpotPool(50_000m, "DOP");
        jackpot.Rollover(25_000m, "Ausente en ronda 1", DateTimeOffset.UtcNow).ShouldBe(75_000m);

        // 7. Under-the-cap PINs
        var vault = new PromoPinVault();
        var pins = vault.MintBatch(5);
        pins.Count.ShouldBe(5);
        vault.Redeem(pins[0], "ana@a.com").IsSuccess.ShouldBeTrue();
        vault.Redeem(pins[0], "otro@a.com").IsFailure.ShouldBeTrue();

        // 8. BIN + Sponsor SKU Multiplier
        var rule = new PurchaseMultiplierRule(
            UnitAmount: 1000m,
            AlliedCardBins: new HashSet<string> { "459412" },
            AlliedCardMultiplier: 2,
            SponsorSkus: new HashSet<string> { "SKU-CAFE" },
            SponsorSkuBonusTickets: 3);
        PurchaseMultiplierEngine.CalculateTickets(rule, 2500m, "45941200", ["SKU-CAFE"])
            .ShouldBe(7); // floor(2500/1000)=2 * 2 (BIN) + 3 (SKU) = 7
    }

    [Fact]
    public void EngagementAndB2BModalities_NpsPickEmGeofenceSellOutAndBasketsWork()
    {
        var now = DateTimeOffset.UtcNow;

        // 9. NPS Survey-to-Win
        var survey = new SurveyToWinTracker();
        survey.Submit("Ana", "ana@a.com", 10, "Excelente", now).IsSuccess.ShouldBeTrue();
        survey.Submit("Ana", "ana@a.com", 9, "Duplicado", now).IsFailure.ShouldBeTrue();
        survey.Summary().NpsScore.ShouldBe(100);

        // 10. Pick'em / Quiniela
        var graded = PickEmEvaluator.Grade(
            [new PickEmFixture("J1", "Licey", Points: 3)],
            [new PickEmPrediction("Ana", "ana@a.com", new Dictionary<string, string> { ["J1"] = "Licey" })]);
        graded.Count.ShouldBe(1);
        graded[0].TicketsEarned.ShouldBe(3);

        // 11. Geofence + Rotating 30s Token
        var eventId = Guid.NewGuid();
        var cfg = new GeofenceConfig(18.4861, -69.9312, RadiusMeters: 300, Secret: new byte[32]);
        var token = GeofenceCheckInGuard.RotatingToken(eventId, cfg.Secret, now);
        GeofenceCheckInGuard.VerifyCheckIn(eventId, cfg, 18.4865, -69.9315, token, now).IsSuccess.ShouldBeTrue();
        GeofenceCheckInGuard.VerifyCheckIn(eventId, cfg, 19.4517, -70.6970, token, now).IsFailure.ShouldBeTrue(); // Santiago -> fuera de radio

        // 12. Sell-out Force Incentive
        var sellout = new SellOutIncentiveBoard(unitsPerTicket: 5);
        var rank = sellout.RecordSale("V-01", "Carlos", "Norte", 15);
        rank.TicketsEarned.ShouldBe(3);
        sellout.Leaderboard("Norte").Count.ShouldBe(1);

        // 13. Raffle Basket / Chinese Auction
        var urns = new RaffleBasketUrns([("carro", "Carro 0km"), ("viaje", "Viaje Punta Cana")]);
        urns.Allocate("ana", "Ana Pérez", availableTickets: 5, [new BasketAllocation("carro", 6)]).IsFailure.ShouldBeTrue();
        urns.Allocate("ana", "Ana Pérez", availableTickets: 5, [new BasketAllocation("carro", 3), new BasketAllocation("viaje", 2)]).IsSuccess.ShouldBeTrue();
        var drawn = urns.DrawBasket("carro");
        drawn.IsSuccess.ShouldBeTrue();
        drawn.Value.WinnerName.ShouldBe("Ana Pérez");
    }
}
