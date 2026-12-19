namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Una puerta del evento (de la entrada general o de una sesión).</summary>
internal sealed class EventDoorData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool Active { get; set; }
    public Guid? SessionId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public string Audience { get; set; } = "all";
    public int? Capacity { get; set; }
    public DateTimeOffset? OpensAt { get; set; }
    public DateTimeOffset? ClosesAt { get; set; }
    public List<string>? AllowedTypes { get; set; }
}

/// <summary>Una entrada o salida por la puerta: quién, por dónde, cómo y cuándo; deshecha si tiene <c>UndoneAt</c>.</summary>
internal sealed class CheckInData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public Guid ParticipantId { get; set; }
    public Guid? DoorId { get; set; }
    public Guid? SessionId { get; set; }
    public string Method { get; set; } = string.Empty;
    public string Direction { get; set; } = "in";
    public Guid CheckedInById { get; set; }
    public string? CheckedInByName { get; set; }
    public DateTimeOffset At { get; set; }
    public DateTimeOffset? CheckedOutAt { get; set; }
    public DateTimeOffset? UndoneAt { get; set; }
    public string? IdempotencyKey { get; set; }
}

/// <summary>Asignación temporal de personal de puerta (<c>event_staff</c>) a un evento o puerta.</summary>
internal sealed class DoorAssignmentData
{
    public Guid Id { get; set; }
    public Guid AccountId { get; set; }
    public Guid EventId { get; set; }
    public Guid UserId { get; set; }
    public Guid? DoorId { get; set; }
    public string Role { get; set; } = "write";
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    public Guid CreatedById { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}
