namespace Sorteo360.Convocatorias.Core.Sessions;

/// <summary>
/// Configuración de aforo y acceso para una sesión de un evento.
/// </summary>
public sealed record SessionQuota
{
    public Guid Id { get; init; }
    public Guid AccountId { get; init; }
    public Guid EventId { get; init; }
    public required string SessionId { get; init; }
    public required string Name { get; init; }
    public string? Room { get; init; }
    /// <summary>Capacidad máxima. <c>null</c> significa sin límite de aforo.</summary>
    public int? Capacity { get; init; }
    public string AccessMode { get; init; } = SessionAccessMode.Public;
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>Entrada para configurar (upsert) una sesión en un evento.</summary>
public sealed record SessionQuotaInput
{
    public required string SessionId { get; init; }
    public required string Name { get; init; }
    public string? Room { get; init; }
    public int? Capacity { get; init; }
    public string AccessMode { get; init; } = SessionAccessMode.Public;
}

/// <summary>Disponibilidad actual de una sesión para consulta pública o interna.</summary>
public sealed record SessionAvailability
{
    public required string SessionId { get; init; }
    public required string Name { get; init; }
    public string? Room { get; init; }
    public int? Capacity { get; init; }
    public required string AccessMode { get; init; }
    public int ReservedCount { get; init; }
    public int? RemainingCapacity => Capacity is { } cap ? Math.Max(0, cap - ReservedCount) : null;
    public bool IsFull => Capacity is { } cap && ReservedCount >= cap;
}

/// <summary>Reserva confirmada de un asistente a una sesión.</summary>
public sealed record SessionReservation
{
    public Guid Id { get; init; }
    public Guid AccountId { get; init; }
    public Guid EventId { get; init; }
    public required string SessionId { get; init; }
    public Guid? RegistrationId { get; init; }
    public string? AttendeeEmail { get; init; }
    public string? AttendeeName { get; init; }
    public DateTimeOffset ReservedAt { get; init; }
}
