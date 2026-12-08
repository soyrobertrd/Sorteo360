namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Una sesión del evento (conferencia, sala, zona).</summary>
internal sealed class SessionData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
    public string? Location { get; set; }
    public int? Capacity { get; set; }
    public bool RequiresRegistration { get; set; }
    public bool AllowsOverlap { get; set; }
    public bool PublicRegistration { get; set; }
    public DateTimeOffset? CancelledAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

/// <summary>Una persona inscrita en una sesión; cancelada si tiene <c>CancelledAt</c>.</summary>
internal sealed class SessionRegistrationData
{
    public Guid Id { get; set; }
    public Guid SessionId { get; set; }
    public Guid ParticipantId { get; set; }
    public string Source { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? CancelledAt { get; set; }
}
