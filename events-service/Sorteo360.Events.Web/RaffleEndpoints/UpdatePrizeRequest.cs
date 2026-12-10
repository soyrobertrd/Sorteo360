namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// La representación editable completa de un premio (ADR-0009): lo opcional omitido se borra, y la
/// ronda es obligatoria porque es parte de él —cambiarla lo mueve—.
/// </summary>
public record UpdatePrizeRequest
{
    public Guid? RoundId { get; init; }
    public string? Name { get; init; }
    public string? Description { get; init; }
    public string? Value { get; init; }

    /// <summary>Nombre libre del patrocinador para sorteos sin CRM.</summary>
    public string? SponsorName { get; init; }

    /// <summary>Premio grupal: <c>department</c>, <c>location</c> o <c>company</c>. Omitido, premio individual.</summary>
    public string? GroupField { get; init; }
}
