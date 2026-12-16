namespace Sorteo360.Events.Core.Privacy;

public sealed record PersonParticipationRecord(
    Guid EventId,
    string FullName,
    string? Email,
    string? Phone,
    string? Company,
    string TicketNumber,
    int Tickets,
    DateTimeOffset CreatedAt);

public sealed record PersonDataExport(
    string Email,
    int TotalRecords,
    IReadOnlyList<PersonParticipationRecord> Participations);

public sealed record PersonErasureResult(
    string Email,
    int AnonymizedCount);

/// <summary>Exportación y anonimización de datos personales por cuenta (Ley 172-13).</summary>
public interface IPrivacyRepository
{
    Task<PersonDataExport> ExportByEmailAsync(string normalizedEmail, CancellationToken cancellationToken);

    Task<PersonErasureResult> EraseByEmailAsync(string normalizedEmail, CancellationToken cancellationToken);
}
