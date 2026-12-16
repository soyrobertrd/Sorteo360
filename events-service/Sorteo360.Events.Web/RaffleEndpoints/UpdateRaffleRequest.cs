namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// La representación editable completa del sorteo (ADR-0009). Todo tipo de valor es anulable para
/// distinguir la ausencia del <c>false</c> o del cero; cuáles son obligatorios lo decide el
/// validador. Una autoridad omitida se borra, y las instrucciones de retiro también.
/// </summary>
public record UpdateRaffleRequest
{
    public string? VisualStyle { get; init; }
    public bool? ShowPrizeOnScreen { get; init; }
    public int? AnimationSeconds { get; init; }
    public bool? RequiresPresenceConfirmation { get; init; }
    public bool? RequiresCheckIn { get; init; }
    public bool? OnePrizePerPerson { get; init; }
    public bool? OnePrizePerCompany { get; init; }
    public bool? OnePrizePerDepartmentPerRound { get; init; }

    /// <summary>
    /// El evento al que se vincula el sorteo (sorteos vinculados: no repiten ganadores). Omitido o nulo
    /// lo desvincula, como todo campo de este PATCH (ADR-0009).
    /// </summary>
    public Guid? LinkedEventId { get; init; }

    /// <summary>Opción: rondas por segmento. Omitido conserva el valor guardado (apagado por omisión).</summary>
    public bool? SegmentedRounds { get; init; }

    /// <summary>Opción: suplentes por premio, de 0 (apagada) a 3. Omitido conserva el valor guardado.</summary>
    public int? AlternatesPerPrize { get; init; }

    /// <summary>Segundos para confirmar la presencia, de 15 a 300. Omitido conserva el guardado.</summary>
    public int? PresenceSeconds { get; init; }

    /// <summary>
    /// El diseño de la pantalla, un objeto JSON de hasta 16 KB que arma la pantalla. Omitido conserva
    /// el guardado.
    /// </summary>
    public System.Text.Json.JsonElement? DisplaySettings { get; init; }

    /// <summary>El tipo de sorteo, uno de <c>RaffleKind.All</c>; omitido conserva el guardado.</summary>
    public string? Kind { get; init; }

    /// <summary>
    /// event, sessions_registered, sessions_checked_in o doors; omitido conserva el guardado. Con
    /// sesiones o puertas, <see cref="EligibilityIds"/> trae cuáles (hasta 50).
    /// </summary>
    public string? EligibilityMode { get; init; }
    public IReadOnlyList<Guid>? EligibilityIds { get; init; }

    /// <summary>
    /// Puntualidad: off, only (solo puntuales) o double (boletos dobles); omitido conserva lo guardado.
    /// Con only y double, <see cref="EarlyBirdUntil"/> es la hora de corte. Solo en borrador.
    /// </summary>
    public string? EarlyBirdMode { get; init; }
    public DateTimeOffset? EarlyBirdUntil { get; init; }

    /// <summary>Opción: premios grupales. Omitido conserva el valor guardado (apagado por omisión).</summary>
    public bool? GroupPrizes { get; init; }
    public string? BoardTitle { get; init; }
    public string? BoardSubtitle { get; init; }
    public string? BoardIdentifier { get; init; }
    public int? BoardBatchSize { get; init; }
    public string? NotaryName { get; init; }
    public string? NotaryIdentityDocument { get; init; }
    public string? WitnessOneName { get; init; }
    public string? WitnessOneIdentityDocument { get; init; }
    public string? WitnessTwoName { get; init; }
    public string? WitnessTwoIdentityDocument { get; init; }
    public string? PickupInstructions { get; init; }
}
