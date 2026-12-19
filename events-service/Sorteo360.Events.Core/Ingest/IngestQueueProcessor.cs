using System.Text.Json;
using CSharpFunctionalExtensions;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Ingest;

/// <summary>
/// Procesa ítems de <c>checkin_ingest_queue</c>: ejecuta registro, check-in o upsert+check-in
/// atómico, clasifica fallos transitorios vs. definitivos y alimenta <c>ingest_error_log</c>.
/// </summary>
public sealed class IngestQueueProcessor
{
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    private readonly IIngestRepository _ingest;
    private readonly IRaffleParticipantRepository _participants;
    private readonly IPlanLimitGuard _planLimits;
    private readonly TimeProvider _clock;
    private readonly ILogger<IngestQueueProcessor> _logger;

    public IngestQueueProcessor(
        IIngestRepository ingest,
        IRaffleParticipantRepository participants,
        IPlanLimitGuard planLimits,
        TimeProvider clock,
        ILogger<IngestQueueProcessor> logger)
    {
        _ingest = ingest;
        _participants = participants;
        _planLimits = planLimits;
        _clock = clock;
        _logger = logger;
    }

    public async Task ProcessItemAsync(CheckInQueueItem item, CancellationToken cancellationToken)
    {
        var now = _clock.GetUtcNow();
        try
        {
            var outcome = item.Operation switch
            {
                IngestOperation.Registration => await ProcessRegistrationAsync(item, now, cancellationToken),
                IngestOperation.CheckIn => await ProcessCheckInOnlyAsync(item, now, cancellationToken),
                IngestOperation.UpsertCheckIn => await ProcessUpsertCheckInAsync(item, now, cancellationToken),
                _ => Result.Failure<(string Stage, string Identifier), BaseError>(
                    new BaseError($"Operación de cola desconocida: {item.Operation}.", "INGEST_INVALID_OPERATION", ErrorKind.Invalid)),
            };

            if (outcome.IsSuccess)
            {
                await _ingest.MarkCompletedAsync(item.Id, now, cancellationToken);
                return;
            }

            await HandleFailureAsync(item, outcome.Error, stageFor(item.Operation), ExtractMaskedIdentifier(item.PayloadJson), now, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Error inesperado procesando ítem de ingesta {QueueItemId}.", item.Id);
            var err = new BaseError(ex.Message, "INGEST_UNEXPECTED_ERROR", ErrorKind.Unavailable);
            await HandleFailureAsync(item, err, stageFor(item.Operation), ExtractMaskedIdentifier(item.PayloadJson), now, cancellationToken);
        }
    }

    private async Task<Result<(string Stage, string Identifier), BaseError>> ProcessRegistrationAsync(
        CheckInQueueItem item,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        List<RaffleParticipantInput> inputs;
        try
        {
            inputs = ExtractParticipants(item.PayloadJson);
        }
        catch (JsonException)
        {
            return Result.Failure<(string, string), BaseError>(
                new BaseError("El JSON del evento de registro no es válido.", "WEBHOOK_INVALID_JSON", ErrorKind.Invalid));
        }

        if (inputs.Count == 0)
        {
            return Result.Failure<(string, string), BaseError>(
                new BaseError("El evento no contiene participantes válidos.", "INGEST_EMPTY_PAYLOAD", ErrorKind.Invalid));
        }

        var capError = await CheckParticipantPlanCapAsync(item.EventId, inputs.Count, cancellationToken);
        if (capError is not null)
            return Result.Failure<(string, string), BaseError>(capError);

        var imported = await _participants.ImportAsync(
            item.EventId,
            inputs,
            replaceExisting: false,
            markCheckedIn: false,
            source: item.Source,
            now: now,
            cancellationToken: cancellationToken,
            bypassAccountFilter: true);

        if (imported.IsFailure)
            return Result.Failure<(string, string), BaseError>(imported.Error);

        foreach (var rejection in imported.Value.Rejected ?? [])
        {
            var rawId = rejection.Row >= 1 && rejection.Row <= inputs.Count
                ? (inputs[rejection.Row - 1].Email ?? inputs[rejection.Row - 1].EmployeeCode ?? inputs[rejection.Row - 1].FullName)
                : $"fila:{rejection.Row}";

            await _ingest.LogErrorAsync(
                item.AccountId,
                item.EventId,
                IngestErrorStage.Registration,
                item.Source,
                IngestHelpers.MaskIdentifier(rawId),
                rejection.Reason.ToUpperInvariant(),
                $"Fila {rejection.Row} rechazada al registrar: {rejection.Reason}.",
                item.Id,
                retryable: false,
                now,
                cancellationToken);
        }

        return (IngestErrorStage.Registration, string.Empty);
    }

    private async Task<Result<(string Stage, string Identifier), BaseError>> ProcessCheckInOnlyAsync(
        CheckInQueueItem item,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        QueuedCheckInPayload? payload;
        try
        {
            payload = JsonSerializer.Deserialize<QueuedCheckInPayload>(item.PayloadJson, JsonOptions);
        }
        catch (JsonException)
        {
            return Result.Failure<(string, string), BaseError>(
                new BaseError("El JSON del check-in no es válido.", "WEBHOOK_INVALID_JSON", ErrorKind.Invalid));
        }

        var lookup = payload?.ResolveLookup() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(lookup))
        {
            return Result.Failure<(string, string), BaseError>(
                new BaseError("Falta código QR, código de empleado o correo para el check-in.", "CHECK_IN_CODE_MISSING", ErrorKind.Invalid));
        }

        var checkIn = await _participants.SetCheckInAsync(
            item.EventId,
            lookup,
            payload!.CheckedIn ?? true,
            now,
            cancellationToken,
            bypassAccountFilter: true,
            doorName: payload.DoorName);

        if (checkIn.IsFailure)
            return Result.Failure<(string, string), BaseError>(checkIn.Error);

        if (checkIn.Value.HasNoValue)
        {
            return Result.Failure<(string, string), BaseError>(
                new BaseError("Participante no encontrado para check-in.", "REGISTRATION_NOT_FOUND", ErrorKind.NotFound));
        }

        return (IngestErrorStage.CheckIn, IngestHelpers.MaskIdentifier(lookup));
    }

    private async Task<Result<(string Stage, string Identifier), BaseError>> ProcessUpsertCheckInAsync(
        CheckInQueueItem item,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        QueuedCheckInPayload? payload;
        try
        {
            payload = JsonSerializer.Deserialize<QueuedCheckInPayload>(item.PayloadJson, JsonOptions);
        }
        catch (JsonException)
        {
            return Result.Failure<(string, string), BaseError>(
                new BaseError("El JSON de registro/check-in no es válido.", "WEBHOOK_INVALID_JSON", ErrorKind.Invalid));
        }

        if (payload?.Participant is null)
            return await ProcessCheckInOnlyAsync(item, now, cancellationToken);

        var p = payload.Participant;
        var fullName = string.IsNullOrWhiteSpace(p.FullName)
            ? $"{p.FirstName} {p.LastName}".Trim()
            : p.FullName.Trim();

        if (string.IsNullOrWhiteSpace(fullName))
        {
            return Result.Failure<(string, string), BaseError>(
                new BaseError("Falta el nombre completo del participante.", "PARTICIPANT_NAME_REQUIRED", ErrorKind.Invalid));
        }

        var checkedIn = payload.CheckedIn ?? p.CheckedIn ?? true;
        var hasDoorName = !string.IsNullOrWhiteSpace(payload.DoorName);
        var input = new RaffleParticipantInput(
            fullName,
            p.Email,
            p.Company,
            p.Department,
            p.EmployeeCode,
            p.Phone,
            p.QrCode ?? payload.QrCode ?? payload.Code,
            // Si viene nombre de puerta, diferimos el check-in a SetCheckInAsync para que registre
            // puerta + hora en el primer ingreso sin sobrescribir ingresos previos.
            hasDoorName ? false : checkedIn,
            p.FirstName,
            p.LastName,
            p.Location,
            p.Tickets);

        var capError = await CheckParticipantPlanCapAsync(item.EventId, 1, cancellationToken);
        if (capError is not null)
            return Result.Failure<(string, string), BaseError>(capError);

        var imported = await _participants.ImportAsync(
            item.EventId,
            [input],
            replaceExisting: false,
            markCheckedIn: !hasDoorName && checkedIn,
            source: item.Source,
            now: now,
            cancellationToken: cancellationToken,
            bypassAccountFilter: true);

        if (imported.IsFailure)
            return Result.Failure<(string, string), BaseError>(imported.Error);

        if (imported.Value.Rejected is { Count: > 0 } rejected)
        {
            return Result.Failure<(string, string), BaseError>(
                new BaseError($"Participante rechazado: {rejected[0].Reason}.", rejected[0].Reason.ToUpperInvariant(), ErrorKind.Invalid));
        }

        var lookup = p.QrCode ?? payload.QrCode ?? payload.Code ?? p.Email ?? p.EmployeeCode ?? string.Empty;
        if (!string.IsNullOrWhiteSpace(lookup) && (hasDoorName || !checkedIn))
        {
            var checkIn = await _participants.SetCheckInAsync(
                item.EventId,
                lookup,
                checkedIn,
                now,
                cancellationToken,
                bypassAccountFilter: true,
                doorName: payload.DoorName);

            if (checkIn.IsFailure)
                return Result.Failure<(string, string), BaseError>(checkIn.Error);
        }

        return (IngestErrorStage.CheckIn, IngestHelpers.MaskIdentifier(p.Email ?? p.EmployeeCode ?? fullName));
    }

    private async Task<BaseError?> CheckParticipantPlanCapAsync(Guid eventId, int incomingCount, CancellationToken cancellationToken)
    {
        var existingCount = await _participants.CountByEventIdAsync(eventId, cancellationToken, bypassAccountFilter: true);
        if (existingCount.IsFailure)
            return existingCount.Error;

        var check = await _planLimits.CheckParticipantLimitAsync(
            eventId,
            existingCount.Value + incomingCount,
            existingCount.Value,
            cancellationToken);
        if (check.IsFailure)
            return check.Error;

        if (!check.Value.Allowed && check.Value.Limit is { } limit)
            return AccountErrors.PlanParticipantLimit(limit, check.Value.Remaining ?? 0);

        return null;
    }

    private async Task HandleFailureAsync(
        CheckInQueueItem item,
        BaseError error,
        string stage,
        string identifierMasked,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var errorCode = string.IsNullOrWhiteSpace(error.Code) ? "INGEST_ERROR" : error.Code;
        var isPermanent = error.Kind is ErrorKind.Invalid or ErrorKind.NotFound or ErrorKind.Conflict or ErrorKind.Forbidden;
        await _ingest.MarkRetryOrDeadLetterAsync(item.Id, errorCode, error.Message, isPermanent, now, cancellationToken);

        var exhausted = !isPermanent && (item.Attempts + 1 >= item.MaxAttempts);
        if (isPermanent || exhausted)
        {
            await _ingest.LogErrorAsync(
                item.AccountId,
                item.EventId,
                stage,
                item.Source,
                identifierMasked,
                errorCode,
                error.Message,
                item.Id,
                retryable: !isPermanent,
                now,
                cancellationToken);
        }
    }

    private static string stageFor(string operation) => operation switch
    {
        IngestOperation.Registration => IngestErrorStage.Registration,
        _ => IngestErrorStage.CheckIn,
    };

    private static string ExtractMaskedIdentifier(string payloadJson)
    {
        try
        {
            using var doc = JsonDocument.Parse(payloadJson);
            var root = doc.RootElement;
            if (root.ValueKind == JsonValueKind.Object)
            {
                foreach (var key in new[] { "email", "employeeCode", "qrCode", "code", "registrationIdOrCode" })
                {
                    if (root.TryGetProperty(key, out var val) && val.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(val.GetString()))
                        return IngestHelpers.MaskIdentifier(val.GetString());
                }
                if (root.TryGetProperty("participant", out var p) && p.ValueKind == JsonValueKind.Object)
                {
                    foreach (var key in new[] { "email", "employeeCode", "fullName" })
                    {
                        if (p.TryGetProperty(key, out var val) && val.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(val.GetString()))
                            return IngestHelpers.MaskIdentifier(val.GetString());
                    }
                }
            }
        }
        catch (JsonException)
        {
            // Ignorar JSON malformado al extraer identificador de diagnóstico.
        }
        return "(lote)";
    }

    private static List<RaffleParticipantInput> ExtractParticipants(string payloadJson)
    {
        using var doc = JsonDocument.Parse(payloadJson);
        var root = doc.RootElement;
        JsonElement listElement;
        if (root.ValueKind == JsonValueKind.Array)
        {
            listElement = root;
        }
        else if (root.ValueKind == JsonValueKind.Object)
        {
            if (root.TryGetProperty("participants", out var arr) && arr.ValueKind == JsonValueKind.Array)
                listElement = arr;
            else if (root.TryGetProperty("participant", out var single) && single.ValueKind == JsonValueKind.Object)
                return ParseSingle(single) is { } one ? [one] : [];
            else
                return ParseSingle(root) is { } direct ? [direct] : [];
        }
        else
        {
            return [];
        }

        var result = new List<RaffleParticipantInput>();
        foreach (var el in listElement.EnumerateArray())
        {
            if (ParseSingle(el) is { } parsed)
                result.Add(parsed);
        }
        return result;
    }

    private static RaffleParticipantInput? ParseSingle(JsonElement el)
    {
        if (el.ValueKind != JsonValueKind.Object)
            return null;
        var p = JsonSerializer.Deserialize<QueuedParticipantDto>(el.GetRawText(), JsonOptions);
        if (p is null)
            return null;
        var fullName = string.IsNullOrWhiteSpace(p.FullName)
            ? $"{p.FirstName} {p.LastName}".Trim()
            : p.FullName.Trim();
        if (string.IsNullOrWhiteSpace(fullName))
            return null;
        return new RaffleParticipantInput(
            fullName,
            p.Email,
            p.Company,
            p.Department,
            p.EmployeeCode,
            p.Phone,
            p.QrCode,
            p.CheckedIn,
            p.FirstName,
            p.LastName,
            p.Location,
            p.Tickets);
    }

    private sealed record QueuedCheckInPayload(
        string? Code,
        string? RegistrationIdOrCode,
        string? QrCode,
        string? Email,
        string? EmployeeCode,
        bool? CheckedIn,
        string? DoorName,
        QueuedParticipantDto? Participant)
    {
        public string ResolveLookup() =>
            Code ?? RegistrationIdOrCode ?? QrCode ?? Email ?? EmployeeCode ?? string.Empty;
    }

    private sealed record QueuedParticipantDto(
        string? FullName,
        string? FirstName,
        string? LastName,
        string? Email,
        string? Company,
        string? Department,
        string? Location,
        string? EmployeeCode,
        string? Phone,
        string? QrCode,
        bool? CheckedIn,
        int? Tickets);
}
