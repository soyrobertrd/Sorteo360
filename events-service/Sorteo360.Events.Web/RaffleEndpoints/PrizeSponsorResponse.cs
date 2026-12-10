using Sorteo360.Events.Core.Files;
using Sorteo360.Events.Core.Raffles;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>El patrocinador de un premio: su nombre, tal como se escribió, y su logo.</summary>
public record PrizeSponsorResponse
{
    public string? CompanyName { get; init; }

    /// <summary>El logo del patrocinador, o <c>null</c> si no se subió ninguno.</summary>
    public PrizeSponsorLogoResponse? Logo { get; init; }

    /// <summary>El patrocinador del premio, o <c>null</c> si no tiene.</summary>
    public static PrizeSponsorResponse? From(Prize prize, StoredFile? logo) =>
        string.IsNullOrWhiteSpace(prize.SponsorName)
            ? null
            : new PrizeSponsorResponse
            {
                CompanyName = prize.SponsorName.Trim(),
                Logo = logo is null ? null : PrizeSponsorLogoResponse.From(logo),
            };
}
