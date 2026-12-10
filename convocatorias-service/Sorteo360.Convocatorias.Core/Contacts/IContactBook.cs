namespace Sorteo360.Convocatorias.Core.Contacts;

/// <summary>
/// El módulo Contactos: las personas a las que una cuenta puede invitar. Todo va acotado a la
/// cuenta de la petición; sin cuenta no se lee ni se escribe nada.
/// </summary>
public interface IContactBook
{
    Task<ContactPage> ListAsync(string? search, int page, int pageSize, CancellationToken cancellationToken);

    /// <summary>Alta o actualización por correo. Nunca toca la baja ni la marca "no invitar".</summary>
    Task<ContactImportResult> ImportAsync(IReadOnlyList<ContactInput> contacts, CancellationToken cancellationToken);

    /// <summary>Falso si la cuenta no tiene ese contacto.</summary>
    Task<bool> SetDoNotInviteAsync(Guid id, bool doNotInvite, CancellationToken cancellationToken);

    Task<ContactDeletion> DeleteAsync(Guid id, CancellationToken cancellationToken);
}

public sealed record Contact(
    Guid Id,
    string FirstName,
    string LastName,
    string Email,
    string? Phone,
    string? Company,
    bool DoNotInvite,
    DateTimeOffset? OptedOutAt,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    /// <summary>Por qué no se le puede escribir, con el vocabulario que ya entienden las campañas.</summary>
    public string? SuppressionReason => OptedOutAt is not null ? "opted_out" : DoNotInvite ? "do_not_invite" : null;
}

public sealed record ContactPage(IReadOnlyList<Contact> Items, int TotalCount, int Page, int PageSize);

public sealed record ContactInput(string? FirstName, string? LastName, string? Email, string? Phone, string? Company);

/// <summary><see cref="Skipped"/> son las filas sin nombre o sin un correo válido.</summary>
public sealed record ContactImportResult(int Created, int Updated, int Skipped);

/// <summary>Quien se dio de baja no se borra: borrarlo y volver a importarlo perdería la baja.</summary>
public enum ContactDeletion
{
    Deleted,
    NotFound,
    OptedOut,
}
