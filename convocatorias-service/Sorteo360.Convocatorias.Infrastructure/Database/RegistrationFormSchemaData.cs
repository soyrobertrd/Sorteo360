namespace Sorteo360.Convocatorias.Infrastructure.Database;

/// <summary>
/// Fila de <c>convocatorias.registration_form_schema</c> (Fase 2, §1.1).
/// </summary>
internal sealed class RegistrationFormSchemaData
{
    public Guid Id { get; set; }

    public Guid AccountId { get; set; }

    public Guid EventId { get; set; }

    public required string ParticipantType { get; set; }

    public int Version { get; set; } = 1;

    public bool IsActive { get; set; } = true;

    public required string FieldsJson { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}
