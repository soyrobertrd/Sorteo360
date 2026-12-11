namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// Un sorteo de un premio: quién salió, de un bombo de cuántos, cuándo y quién apretó el botón. Lleva
/// el nombre, la empresa y el correo del ganador copiados de la fila congelada —la excepción acotada
/// de ADR-0022 a ADR-0013—, así que el acta se lee sin un join.
/// <para>
/// Una anulación no borra la fila: le pone el motivo, la nota, cuándo y quién (spec 02 §3). Viva es
/// la que no tiene anulación, y un premio tiene a lo sumo una viva.
/// </para>
/// <para>
/// <see cref="OnePrizePerPerson"/> y <see cref="OnePrizePerCompany"/> son las reglas bajo las que se
/// sorteó: las del sorteo al momento del bombo. Pueden cambiar en curso, así que el acta las lee de
/// cada sorteo y no del sorteo entero (spec 02 §1.2).
/// </para>
/// </summary>
public sealed record PrizeDraw(
    Guid Id,
    Guid PrizeId,
    Guid WinnerAttendeeId,
    string WinnerName,
    string? WinnerCompany,
    string WinnerIdentityKey,
    DateTimeOffset DrawnAt,
    Guid DrawnById,
    int EligiblePoolSize,
    bool OnePrizePerPerson,
    bool OnePrizePerCompany,
    string RedemptionCode,
    string? VoidCode,
    string? VoidNote,
    DateTimeOffset? VoidedAt,
    Guid? VoidedById)
{
    /// <summary>
    /// Sus entregas, vivas y revertidas, de la más nueva a la más vieja (spec 03 §3.4). Las carga el
    /// repositorio junto con el sorteo; un sorteo recién escrito no tiene ninguna.
    /// </summary>
    public IReadOnlyList<PrizeHandover> Handovers { get; init; } = [];

    /// <summary>
    /// El lote de notification-service que llevó el correo al ganador, o <c>null</c> si no hubo envío
    /// (spec 03 §5.2).
    /// </summary>
    public string? WinnerNotificationId { get; init; }

    /// <summary>
    /// Cómo terminó el correo al ganador: <c>sent</c>, <c>no_recipient</c> o <c>failed</c>. Nulo
    /// mientras no se intentó, que es lo que dice para siempre un sorteo anulado o uno de un sorteo
    /// que no se completó.
    /// </summary>
    public string? WinnerNotificationStatus { get; init; }

    /// <summary>
    /// Si el ganador se presentó (<see cref="PrizeDrawPresence"/>): nulo mientras nadie lo marcó,
    /// <c>confirmed</c> o <c>unconfirmed</c> (no llegó a tiempo y quedó aparte, sin anular).
    /// </summary>
    public string? PresenceStatus { get; init; }

    /// <summary>La nota de la presencia: "No confirmó su presencia en 2:00 min.", por ejemplo.</summary>
    public string? PresenceNote { get; init; }

    public DateTimeOffset? PresenceResolvedAt { get; init; }
    public Guid? PresenceResolvedById { get; init; }

    /// <summary>Si sigue en pie: nadie la anuló.</summary>
    public bool IsLive => VoidedAt is null;

    /// <summary>Número de boleto del participante ganador (A33).</summary>
    public string? WinnerTicketNumber { get; init; }

    /// <summary>Código de empleado del participante ganador (A33).</summary>
    public string? WinnerEmployeeCode { get; init; }

    /// <summary>Departamento del participante ganador (A33).</summary>
    public string? WinnerDepartment { get; init; }

    /// <summary>Ubicación del participante ganador (§10).</summary>
    public string? WinnerLocation { get; init; }

    /// <summary>Nombre y apellido por separado, si el padrón los trae (§10).</summary>
    public string? WinnerFirstName { get; init; }

    public string? WinnerLastName { get; init; }

    /// <summary>En un premio grupal, el campo por el que se sorteó (<see cref="RaffleGroupField"/>).</summary>
    public string? WinnerGroupField { get; init; }

    /// <summary>En un premio grupal, el grupo ganador tal como vino del padrón; el ganador lo recibe en su nombre.</summary>
    public string? WinnerGroup { get; init; }

    /// <summary>Los suplentes sorteados con el ganador, en el orden en que lo reemplazan.</summary>
    public IReadOnlyList<Guid> AlternateAttendeeIds { get; init; } = [];

    /// <summary>Los nombres de los suplentes, en el mismo orden, para la pantalla y el acta.</summary>
    public IReadOnlyList<string> AlternateNames { get; init; } = [];

    /// <summary>Si el ganador no salió del bombo sino que era el suplente de un sorteo anulado del premio.</summary>
    public bool FromAlternate { get; init; }

    /// <summary>Boletos del ganador y de todo el bombo al sortear (0 en sorteos anteriores a los boletos).</summary>
    public int WinnerTickets { get; init; } = 1;

    public int PoolTickets { get; init; }

    /// <summary>La entrega que nadie revirtió, si la hay.</summary>
    public PrizeHandover? LiveHandover => Handovers.FirstOrDefault(h => h.IsLive);
}
