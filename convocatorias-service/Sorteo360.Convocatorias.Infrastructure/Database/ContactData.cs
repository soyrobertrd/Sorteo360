namespace Sorteo360.Convocatorias.Infrastructure.Database;

internal sealed class ContactData
{
    public Guid Id { get; set; }

    public Guid AccountId { get; set; }

    public required string FirstName { get; set; }

    public required string LastName { get; set; }

    /// <summary>Recortado y en minúsculas: es la identidad del contacto dentro de la cuenta.</summary>
    public required string Email { get; set; }

    public string? Phone { get; set; }

    public string? Company { get; set; }

    public bool DoNotInvite { get; set; }

    public DateTimeOffset? OptedOutAt { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}
