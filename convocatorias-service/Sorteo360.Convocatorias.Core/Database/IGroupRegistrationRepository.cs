using CSharpFunctionalExtensions;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Core.Database;

/// <summary>
/// Persistencia atómica de inscripciones grupales (Fase 2).
/// </summary>
public interface IGroupRegistrationRepository
{
    Task<Result<GroupRegistrationResult, BaseError>> RegisterGroupAsync(
        Guid eventId,
        GroupMemberInput leader,
        IReadOnlyList<GroupMemberInput> members,
        CancellationToken cancellationToken);
}
