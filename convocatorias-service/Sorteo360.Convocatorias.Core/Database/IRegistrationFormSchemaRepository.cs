using CSharpFunctionalExtensions;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Core.Database;

/// <summary>
/// Repositorio de esquemas de formulario dinámico por <c>(account_id, event_id, participant_type)</c>
/// (Fase 2, §1.1).
/// </summary>
public interface IRegistrationFormSchemaRepository
{
    /// <summary>
    /// Obtiene el esquema activo para el evento y tipo de participante dentro de la cuenta actual
    /// (respetando el <c>HasQueryFilter</c> fail-closed de <c>ConvocatoriasDbContext</c>).
    /// </summary>
    Task<Result<Maybe<RegistrationFormSchema>, BaseError>> GetActiveAsync(
        Guid eventId,
        string participantType,
        CancellationToken cancellationToken);

    /// <summary>
    /// Obtiene el esquema activo para rutas públicas anónimas (sin filtro de cuenta).
    /// </summary>
    Task<Result<Maybe<RegistrationFormSchema>, BaseError>> GetActiveForPublicAsync(
        Guid eventId,
        string participantType,
        CancellationToken cancellationToken);

    /// <summary>
    /// Guarda una nueva versión del esquema para <c>(account_id, event_id, participant_type)</c>,
    /// desactivando la versión activa anterior si existe.
    /// </summary>
    Task<Result<RegistrationFormSchema, BaseError>> UpsertAsync(
        Guid eventId,
        string participantType,
        string fieldsJson,
        bool isActive,
        CancellationToken cancellationToken);
}
