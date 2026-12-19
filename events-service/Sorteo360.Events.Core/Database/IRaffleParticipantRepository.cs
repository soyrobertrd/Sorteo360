using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Core.Shared;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Database;

public sealed record EventWebhookAccess(Guid EventId, Guid AccountId, string? WebhookSecret);

/// <summary>
/// Contrato de persistencia del padrón de participantes de un sorteo y su estado de check-in QR.
/// </summary>
public interface IRaffleParticipantRepository
{
    /// <summary>
    /// Resuelve la cuenta dueña y la clave de webhook propia del evento (sin filtro de usuario,
    /// para endpoints anónimos de webhook, R5).
    /// </summary>
    Task<Result<Maybe<EventWebhookAccess>, BaseError>> ResolveEventWebhookAsync(
        Guid eventId,
        CancellationToken cancellationToken);

    /// <summary>Obtiene todos los participantes registrados en el padrón del evento ordenados por nombre.</summary>
    Task<Result<IReadOnlyList<RaffleParticipant>, BaseError>> ListByEventIdAsync(
        Guid eventId,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false);

    /// <summary>
    /// Obtiene una página del padrón del evento con búsqueda y filtro de check-in resueltos en SQL,
    /// para escalar a más de 10.000 participantes sin cargar el padrón completo en memoria.
    /// </summary>
    async Task<Result<PagedResult<RaffleParticipant>, BaseError>> ListPagedByEventIdAsync(
        Guid eventId,
        int page,
        int pageSize,
        string? search,
        bool? checkedIn,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        var list = await ListByEventIdAsync(eventId, cancellationToken, bypassAccountFilter);
        if (list.IsFailure)
            return Result.Failure<PagedResult<RaffleParticipant>, BaseError>(list.Error);

        IEnumerable<RaffleParticipant> query = list.Value;
        if (checkedIn.HasValue)
            query = query.Where(p => p.CheckedIn == checkedIn.Value);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(p =>
                p.FullName.Contains(term, StringComparison.OrdinalIgnoreCase)
                || (p.Email?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false)
                || (p.EmployeeCode?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false)
                || p.QrCode.Contains(term, StringComparison.OrdinalIgnoreCase)
                || (p.Company?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false)
                || (p.Department?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false)
                || (p.Location?.Contains(term, StringComparison.OrdinalIgnoreCase) ?? false));
        }

        var filtered = query.ToList();
        var items = filtered.Skip((page - 1) * pageSize).Take(pageSize).ToList();
        return Result.Success<PagedResult<RaffleParticipant>, BaseError>(
            new PagedResult<RaffleParticipant>(items, filtered.Count, page, pageSize));
    }

    /// <summary>Cuenta en SQL los participantes del padrón sin traer filas a memoria.</summary>
    async Task<Result<int, BaseError>> CountByEventIdAsync(
        Guid eventId,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        var list = await ListByEventIdAsync(eventId, cancellationToken, bypassAccountFilter);
        return list.IsFailure
            ? Result.Failure<int, BaseError>(list.Error)
            : Result.Success<int, BaseError>(list.Value.Count);
    }

    /// <summary>Comprueba en SQL si un correo normalizado ya está en el padrón del evento sin cargar toda la lista.</summary>
    async Task<Result<bool, BaseError>> ExistsByEmailAsync(
        Guid eventId,
        string normalizedEmail,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        var list = await ListByEventIdAsync(eventId, cancellationToken, bypassAccountFilter);
        return list.IsFailure
            ? Result.Failure<bool, BaseError>(list.Error)
            : Result.Success<bool, BaseError>(list.Value.Any(p => string.Equals(p.Email, normalizedEmail, StringComparison.Ordinal)));
    }

    /// <summary>Busca un único participante en SQL por código QR, ID, código de empleado o correo.</summary>
    async Task<Result<Maybe<RaffleParticipant>, BaseError>> FindByLookupAsync(
        Guid eventId,
        string lookupCode,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        var list = await ListByEventIdAsync(eventId, cancellationToken, bypassAccountFilter);
        if (list.IsFailure)
            return Result.Failure<Maybe<RaffleParticipant>, BaseError>(list.Error);

        var norm = lookupCode.Trim();
        var lower = norm.ToLowerInvariant();
        var match = list.Value.FirstOrDefault(p =>
            string.Equals(p.QrCode, norm, StringComparison.OrdinalIgnoreCase)
            || string.Equals(p.Id.ToString(), norm, StringComparison.OrdinalIgnoreCase)
            || (!string.IsNullOrWhiteSpace(p.EmployeeCode)
                && string.Equals(p.EmployeeCode.Trim(), norm, StringComparison.OrdinalIgnoreCase))
            || string.Equals(p.Email, lower, StringComparison.Ordinal));

        return Result.Success<Maybe<RaffleParticipant>, BaseError>(
            match is null ? Maybe<RaffleParticipant>.None : Maybe.From(match));
    }

    /// <summary>
    /// Quienes participan en el sorteo del evento: con su modo de participación (sesiones o puertas),
    /// los que lo cumplen; sin modo, todo el padrón o solo quien entró (<paramref name="requiresCheckIn"/>).
    /// </summary>
    Task<Result<IReadOnlyList<RaffleParticipant>, BaseError>> ListEligibleAsync(
        Guid eventId,
        bool requiresCheckIn,
        CancellationToken cancellationToken);

    /// <summary>Los últimos cambios de boletos del padrón del evento, del más reciente al más viejo.</summary>
    Task<Result<IReadOnlyList<RaffleTicketChange>, BaseError>> ListTicketChangesAsync(Guid eventId, CancellationToken cancellationToken);

    /// <summary>
    /// Inserta o actualiza participantes en el padrón usando <c>employeeCode</c> como identidad principal
    /// y <c>email</c> como alternativa cuando no viene código de empleado.
    /// </summary>
    Task<Result<RaffleParticipantImportResult, BaseError>> ImportAsync(
        Guid eventId,
        IReadOnlyList<RaffleParticipantInput> participants,
        bool replaceExisting,
        bool markCheckedIn,
        string source,
        DateTimeOffset now,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false,
        Guid? changedById = null,
        string? changedByName = null,
        bool allowOverPlanLimit = false,
        // Entradas anónimas: un correo escrito no prueba identidad. A quien ya está no se le cambia
        // ningún dato; solo pueden subir sus boletos, o marcar la puerta si la fila lo pide explícito.
        bool preserveExisting = false);

    /// <summary>
    /// Suma boletos de forma atómica bajo el bloqueo del padrón (sin carrera leer-sumar-escribir).
    /// Si la persona aún no está en el padrón la inserta con <paramref name="deltaTickets"/> boletos;
    /// devuelve el total de boletos resultante.
    /// </summary>
    async Task<Result<int, BaseError>> AddTicketsAsync(
        Guid eventId,
        string normalizedEmail,
        string fullName,
        string department,
        int deltaTickets,
        string source,
        DateTimeOffset now,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false,
        bool allowOverPlanLimit = false)
    {
        var existing = await FindByLookupAsync(eventId, normalizedEmail, cancellationToken, bypassAccountFilter);
        if (existing.IsFailure)
            return Result.Failure<int, BaseError>(existing.Error);

        var current = existing.Value.HasValue ? existing.Value.Value.Tickets : 0;
        var next = Math.Min(current + deltaTickets, RaffleParticipant.MaxTickets);
        var imported = await ImportAsync(
            eventId,
            [new RaffleParticipantInput(FullName: fullName.Trim(), Email: normalizedEmail, Department: department, Tickets: next)],
            replaceExisting: false,
            markCheckedIn: true,
            source: source,
            now: now,
            cancellationToken: cancellationToken,
            bypassAccountFilter: bypassAccountFilter,
            allowOverPlanLimit: allowOverPlanLimit);
        return imported.IsFailure
            ? Result.Failure<int, BaseError>(imported.Error)
            : Result.Success<int, BaseError>(next);
    }

    /// <summary>
    /// Marca o revierte el check-in de un participante identificado por ID, token QR, correo o código de empleado.
    /// </summary>
    Task<Result<Maybe<RaffleParticipant>, BaseError>> SetCheckInAsync(
        Guid eventId,
        string lookupCode,
        bool checkedIn,
        DateTimeOffset now,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false,
        string? doorName = null);

    /// <summary>Aplica el mismo estado de check-in a todos los participantes del padrón del evento.</summary>
    Task<UnitResult<BaseError>> BulkSetCheckInAsync(
        Guid eventId,
        bool checkedIn,
        DateTimeOffset now,
        CancellationToken cancellationToken);

    /// <summary>Elimina un participante del padrón del evento por correo o código de empleado.</summary>
    Task<UnitResult<BaseError>> RemoveAsync(
        Guid eventId,
        string emailOrCode,
        CancellationToken cancellationToken);
}

