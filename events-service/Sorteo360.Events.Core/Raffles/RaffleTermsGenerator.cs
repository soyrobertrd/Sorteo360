using System.Text;

namespace Sorteo360.Events.Core.Raffles;

public sealed record RaffleTermsInput(
    string OrganizerName,
    string PromotionName,
    string StartDate,
    string EndDate,
    string DrawDate,
    IReadOnlyList<string> Prizes,
    int MinimumAge = 18,
    string Territory = "República Dominicana",
    string? ContactEmail = null);

public sealed record RaffleTermsDocument(
    string Title,
    string TermsMarkdown,
    string ConsentText);

/// <summary>Generador de bases legales del sorteo y cláusula de consentimiento Ley 172-13 (May–Jun 2027).</summary>
public static class RaffleTermsGenerator
{
    public static RaffleTermsDocument Generate(RaffleTermsInput input)
    {
        var organizer = string.IsNullOrWhiteSpace(input.OrganizerName) ? "El Organizador" : input.OrganizerName.Trim();
        var promo = string.IsNullOrWhiteSpace(input.PromotionName) ? "Promoción" : input.PromotionName.Trim();
        var age = Math.Max(14, input.MinimumAge);
        var territory = string.IsNullOrWhiteSpace(input.Territory) ? "República Dominicana" : input.Territory.Trim();
        var prizes = input.Prizes.Where(p => !string.IsNullOrWhiteSpace(p)).Select(p => p.Trim()).ToList();

        var sb = new StringBuilder();
        sb.AppendLine($"# Bases y Condiciones — {promo}");
        sb.AppendLine();
        sb.AppendLine($"**1. Organizador:** {organizer}.");
        sb.AppendLine($"**2. Vigencia y territorio:** Válido desde {input.StartDate} hasta {input.EndDate} en {territory}.");
        sb.AppendLine($"**3. Requisitos de participación:** Personas físicas mayores de {age} años que cumplan las reglas de inscripción.");
        sb.AppendLine($"**4. Fecha del sorteo:** {input.DrawDate}.");
        sb.AppendLine("**5. Premios:**");
        if (prizes.Count == 0)
            sb.AppendLine("- Según catálogo publicado por el organizador.");
        else
            foreach (var p in prizes)
                sb.AppendLine($"- {p}");
        sb.AppendLine();
        sb.AppendLine("**6. Protección de datos (Ley 172-13):** Los datos personales recopilados se utilizarán exclusivamente para gestionar la participación, notificación y entrega de premios.");
        if (!string.IsNullOrWhiteSpace(input.ContactEmail))
            sb.AppendLine($"**7. Contacto y derechos ARCO:** {input.ContactEmail.Trim()}.");

        var consent = $"Acepto las Bases y Condiciones de «{promo}» y autorizo a {organizer} al tratamiento de mis datos personales conforme a la Ley 172-13 para fines exclusivos de este sorteo.";

        return new RaffleTermsDocument(
            Title: $"Bases — {promo}",
            TermsMarkdown: sb.ToString().TrimEnd(),
            ConsentText: consent);
    }
}
