namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Entidad de persistencia para la tabla <c>events.raffle_participant</c> (el padrón editable de
/// participantes del sorteo antes del congelado).
/// </summary>
internal sealed class RaffleParticipantData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? FirstName { get; set; }
    public string? LastName { get; set; }
    public string? EmailNormalized { get; set; }
    public string IdentityKey { get; set; } = string.Empty;
    public string? Company { get; set; }
    public string? Department { get; set; }
    public string? Location { get; set; }
    public string? EmployeeCode { get; set; }
    public string? Phone { get; set; }
    public string QrCode { get; set; } = string.Empty;
    public string TicketNumber { get; set; } = string.Empty;
    public int Tickets { get; set; } = 1;
    public bool CheckedIn { get; set; }
    public DateTimeOffset? CheckedInAt { get; set; }
    public bool InsideEvent { get; set; }
    public string? ParticipantType { get; set; }

    /// <summary>La puerta y quién de la entrada viva, copiados para la tabla del padrón.</summary>
    public string? CheckedInDoorName { get; set; }
    public string? CheckedInByName { get; set; }

    /// <summary>El ID normalizado (<c>PersonText.NormalizeId</c>) y el texto de búsqueda de la puerta.</summary>
    public string? EmployeeCodeNormalized { get; set; }
    public string SearchText { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

