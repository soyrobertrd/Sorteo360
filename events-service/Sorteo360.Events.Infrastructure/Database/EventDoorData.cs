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
}

/// <summary>Una entrada por la puerta: quién, por dónde, cómo y cuándo; deshecha si tiene <c>UndoneAt</c>.</summary>
internal sealed class CheckInData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public Guid ParticipantId { get; set; }
    public Guid? DoorId { get; set; }
    public Guid? SessionId { get; set; }
    public string Method { get; set; } = string.Empty;
    public Guid CheckedInById { get; set; }
    public string? CheckedInByName { get; set; }
    public DateTimeOffset At { get; set; }
    public DateTimeOffset? UndoneAt { get; set; }
}
