using Shouldly;
using Sorteo360.Events.Core.Raffles;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class RaffleTermsGeneratorTests
{
    [Fact]
    public void Generate_IncludesOrganizerDatesPrizesAndLaw17213Consent()
    {
        var doc = RaffleTermsGenerator.Generate(new RaffleTermsInput(
            OrganizerName: "Banreservas",
            PromotionName: "Gran Sorteo Verano 2027",
            StartDate: "2027-05-01",
            EndDate: "2027-05-31",
            DrawDate: "2027-06-05",
            Prizes: ["Vehículo 0 km", "Bono RD$50,000"],
            MinimumAge: 18,
            ContactEmail: "legal@ejemplo.com"));

        doc.TermsMarkdown.ShouldContain("Banreservas");
        doc.TermsMarkdown.ShouldContain("Vehículo 0 km");
        doc.TermsMarkdown.ShouldContain("Ley 172-13");
        doc.TermsMarkdown.ShouldContain("legal@ejemplo.com");
        doc.ConsentText.ShouldContain("Gran Sorteo Verano 2027");
        doc.ConsentText.ShouldContain("Ley 172-13");
    }
}
