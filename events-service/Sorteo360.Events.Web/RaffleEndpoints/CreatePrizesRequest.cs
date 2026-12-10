namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// Uno o más premios idénticos para una ronda. <see cref="Quantity"/> es cuántas filas crear, no
/// una propiedad del premio, y por eso no existe al editar.
/// </summary>
public record CreatePrizesRequest
{
    public Guid? RoundId { get; init; }
    public string? Name { get; init; }
    public string? Description { get; init; }
    public string? Value { get; init; }

    /// <summary>Nombre libre del patrocinador para sorteos sin CRM.</summary>
    public string? SponsorName { get; init; }

    /// <summary>Premio grupal: <c>department</c>, <c>location</c> o <c>company</c>. Omitido, premio individual.</summary>
    public string? GroupField { get; init; }
    public int? Quantity { get; init; }
}
