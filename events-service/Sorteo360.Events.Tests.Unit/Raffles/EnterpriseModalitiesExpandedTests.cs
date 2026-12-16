using Shouldly;
using Sorteo360.Events.Core.Modalities;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class EnterpriseModalitiesExpandedTests
{
    [Fact]
    public void TenureKpi_EvaluateReturnsAuditableBreakdownAndHonorsCustomTiers()
    {
        var entry = new TenureKpiEntry("Ana", null, "E1", "Finanzas", YearsOfService: 6, KpiMultiplier: 1.5, CompletedCompliance: true);

        var def = TenureKpiCalculator.Evaluate(entry);
        def.BaseTickets.ShouldBe(4);
        def.ComplianceBonus.ShouldBe(1);
        def.FinalTickets.ShouldBe(7);

        var custom = TenureKpiCalculator.Evaluate(entry, [new TenureTier(0, 10)], complianceBonusTickets: 2);
        custom.BaseTickets.ShouldBe(10);
        custom.FinalTickets.ShouldBe(17); // 10 * 1.5 + 2
    }

    [Fact]
    public void BoothPassport_ReportsProgressByPersonAndCompletionStats()
    {
        var tracker = new BoothPassportTracker(
            [new PassportStation("a", "Stand A"), new PassportStation("b", "Stand B"), new PassportStation("c", "Stand C")],
            minStationsRequired: 2);

        tracker.RecordScan("ana@a.com", "a");
        tracker.RecordScan("ana@a.com", "b");
        tracker.RecordScan("luis@a.com", "a");

        var ana = tracker.GetProgress("ana@a.com");
        ana.VisitedCount.ShouldBe(2);
        ana.UnlockedRaffle.ShouldBeTrue();
        tracker.GetProgress("luis@a.com").UnlockedRaffle.ShouldBeFalse();
        tracker.TotalParticipants.ShouldBe(2);
        tracker.CompletedParticipants.ShouldBe(1);
    }

    [Fact]
    public void Perks_DrawsAlternatesSeparatelyFromPrimaries()
    {
        var applicants = Enumerable.Range(1, 6).Select(i => new PerkApplicant($"k{i}", $"Persona {i}", "SDQ")).ToList();
        var winners = PerksRaffleEngine.Draw([new PerkDefinition("p1", "Parqueo", Quota: 2, Branch: "SDQ", Alternates: 2)], applicants);

        winners.Count(w => !w.IsAlternate).ShouldBe(2);
        winners.Count(w => w.IsAlternate).ShouldBe(2);
        winners.Select(w => w.WinnerKey).Distinct().Count().ShouldBe(4);
    }

    [Fact]
    public void SpeedTrivia_AwardsStreakBonusForConsecutiveCorrectAnswers()
    {
        var questions = new[]
        {
            new SpeedTriviaQuestion("q1", 0, 10_000),
            new SpeedTriviaQuestion("q2", 1, 10_000),
            new SpeedTriviaQuestion("q3", 2, 10_000),
        };

        var streak = SpeedTriviaScorer.ScorePlayer(questions, new SpeedTriviaPlayer("Ana", "a@a.com",
            [new SpeedTriviaAnswer("q1", 0, 1000), new SpeedTriviaAnswer("q2", 1, 1000), new SpeedTriviaAnswer("q3", 2, 1000)]));
        var broken = SpeedTriviaScorer.ScorePlayer(questions, new SpeedTriviaPlayer("Luis", "l@a.com",
            [new SpeedTriviaAnswer("q1", 0, 1000), new SpeedTriviaAnswer("q2", 0, 1000), new SpeedTriviaAnswer("q3", 2, 1000)]));

        streak.MaxStreak.ShouldBe(3);
        broken.MaxStreak.ShouldBe(1);
        streak.Points.ShouldBeGreaterThan(broken.Points);
    }

    [Fact]
    public void Album_ExposesBoardProgressAndCompletionCounter()
    {
        var album = new CollectibleAlbumTracker([new AlbumPieceInfo("P1", "Oro"), new AlbumPieceInfo("P2", "Plata")]);
        album.ClaimPiece("ana@a.com", "P1");

        var board = album.GetBoard("ana@a.com");
        board.ProgressPercent.ShouldBe(50);
        board.Completed.ShouldBeFalse();

        album.ClaimPiece("ana@a.com", "P2");
        album.GetBoard("ana@a.com").Completed.ShouldBeTrue();
        album.CompletedCollectors.ShouldBe(1);
    }

    [Fact]
    public void Jackpot_ClaimPaysCurrentPoolAndResetsToBaseWithHistory()
    {
        var now = DateTimeOffset.UtcNow;
        var pool = new JackpotPool(50_000m);
        pool.Rollover(25_000m, "Ausente", now);

        var paid = pool.Claim("Ana", now);
        paid.ShouldBe(75_000m);
        pool.CurrentAmount.ShouldBe(50_000m);
        pool.History.Count.ShouldBe(2);
        pool.History[^1].Action.ShouldBe("claimed");
    }

    [Fact]
    public void PromoPins_EnforcePersonLimitPrefixAndStats()
    {
        var vault = new PromoPinVault { MaxPinsPerPerson = 1 };
        var pins = vault.MintBatch(3, "ver27");

        pins.ShouldAllBe(p => p.StartsWith("VER27-"));
        vault.Redeem(pins[0], "ana@a.com").IsSuccess.ShouldBeTrue();
        vault.Redeem(pins[1], "ana@a.com").Error.Code.ShouldBe("PIN_PERSON_LIMIT_REACHED");

        var stats = vault.Stats();
        stats.TotalMinted.ShouldBe(3);
        stats.RedeemedCount.ShouldBe(1);
        stats.RedemptionRatePercent.ShouldBe(33.33);
    }

    [Fact]
    public void PurchaseMultiplier_EvaluateExplainsBinSkuAndCap()
    {
        var rule = new PurchaseMultiplierRule(
            1000m,
            new HashSet<string> { "459412" },
            AlliedCardMultiplier: 2,
            new HashSet<string> { "SKU-A" },
            SponsorSkuBonusTickets: 3,
            MaxTicketsPerPurchase: 6);

        var eval = PurchaseMultiplierEngine.Evaluate(rule, 3500m, "45941200", ["SKU-A"]);
        eval.BaseTickets.ShouldBe(3);
        eval.BinMatched.ShouldBeTrue();
        eval.AfterBinMultiplier.ShouldBe(6);
        eval.SponsorBonusTickets.ShouldBe(3);
        eval.Capped.ShouldBeTrue();
        eval.FinalTickets.ShouldBe(6);
    }

    [Fact]
    public void Nps_SummaryIncludesAverageAndRecentComments()
    {
        var now = DateTimeOffset.UtcNow;
        var survey = new SurveyToWinTracker { QuestionPrompt = "¿Nos recomendarías?" };
        survey.Submit("Ana", "a@a.com", 10, "Excelente servicio", now);
        survey.Submit("Luis", "l@a.com", 4, "Tardó mucho", now.AddMinutes(1));

        var s = survey.Summary();
        s.QuestionPrompt.ShouldBe("¿Nos recomendarías?");
        s.AverageScore.ShouldBe(7.0);
        s.RecentComments.Count.ShouldBe(2);
        s.NpsScore.ShouldBe(0); // 1 promotor - 1 detractor de 2
    }

    [Fact]
    public void SellOut_AddsMilestoneBonusAndSummarizesByZone()
    {
        var board = new SellOutIncentiveBoard(unitsPerTicket: 5, milestoneEveryUnits: 10);
        board.RecordSale("V1", "Carlos", "Norte", 20);
        board.RecordSale("V2", "Rosa", "Norte", 5);
        board.RecordSale("V3", "Pedro", "Sur", 8);

        var carlos = board.Leaderboard("Norte").First(x => x.SellerCode == "V1");
        carlos.MilestoneBonusTickets.ShouldBe(2);
        carlos.TicketsEarned.ShouldBe(6); // 20/5 + 2

        var zones = board.ZoneSummaries();
        zones[0].Zone.ShouldBe("Norte");
        zones[0].TotalUnitsSold.ShouldBe(25);
        zones[0].TopSellerName.ShouldBe("Carlos");
    }

    [Fact]
    public void Baskets_BlockAllocationsAfterDrawAndExposePublicStatus()
    {
        var urns = new RaffleBasketUrns([("carro", "Carro", (string?)"Principal"), ("viaje", "Viaje", null)]);
        urns.Allocate("ana", "Ana", 5, [new BasketAllocation("carro", 3), new BasketAllocation("viaje", 2)]).IsSuccess.ShouldBeTrue();

        var status = urns.GetUrnsStatus().First(u => u.Id == "carro");
        status.TotalTicketsInUrn.ShouldBe(3);
        status.ParticipantsCount.ShouldBe(1);

        urns.DrawBasket("carro").IsSuccess.ShouldBeTrue();
        urns.GetUrnsStatus().First(u => u.Id == "carro").Winner.ShouldNotBeNull();

        var late = urns.Allocate("luis", "Luis", 4, [new BasketAllocation("carro", 1)]);
        late.IsFailure.ShouldBeTrue();
        late.Error.Code.ShouldBe("BASKET_ALREADY_DRAWN");
    }
}
