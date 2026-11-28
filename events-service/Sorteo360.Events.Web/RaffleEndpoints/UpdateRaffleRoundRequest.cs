namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// La representación editable completa de una ronda (ADR-0009). La descripción omitida se borra.
/// </summary>
public record UpdateRaffleRoundRequest
{
    public string? Name { get; init; }
    public string? Description { get; init; }

    /// <summary>Rondas por segmento: <c>department</c>, <c>location</c> o <c>company</c>. Omitido, sin segmento.</summary>
    public string? SegmentField { get; init; }

    /// <summary>El valor del campo que entra al bombo. Obligatorio con <see cref="SegmentField"/>.</summary>
    public string? SegmentValue { get; init; }
}
