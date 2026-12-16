using System.Text;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Sessions;

public sealed record RoomOverlapWarning(
    Guid FirstSessionId,
    string FirstSessionName,
    Guid SecondSessionId,
    string SecondSessionName,
    string Location,
    DateTimeOffset OverlapStartsAt,
    DateTimeOffset OverlapEndsAt);

public sealed record WaitlistEntry(
    Guid Id,
    Guid SessionId,
    string FullName,
    string Email,
    DateTimeOffset AcceptedTermsAt,
    DateTimeOffset JoinedAt,
    DateTimeOffset? PromotedAt = null);

public static class SessionRoomOverlapDetector
{
    public static IReadOnlyList<RoomOverlapWarning> Detect(IReadOnlyList<EventSession> sessions)
    {
        var active = sessions
            .Where(s => s.CancelledAt is null && !string.IsNullOrWhiteSpace(s.Location))
            .OrderBy(s => s.StartsAt)
            .ToList();

        var warnings = new List<RoomOverlapWarning>();
        for (var i = 0; i < active.Count; i++)
        {
            for (var j = i + 1; j < active.Count; j++)
            {
                var a = active[i];
                var b = active[j];
                if (!string.Equals(a.Location!.Trim(), b.Location!.Trim(), StringComparison.OrdinalIgnoreCase))
                    continue;
                if (!a.Overlaps(b))
                    continue;

                var start = a.StartsAt > b.StartsAt ? a.StartsAt : b.StartsAt;
                var end = a.EndsAt < b.EndsAt ? a.EndsAt : b.EndsAt;
                warnings.Add(new RoomOverlapWarning(
                    a.Id, a.Name, b.Id, b.Name, a.Location.Trim(), start, end));
            }
        }

        return warnings;
    }

    public static bool IsBelowMinimumAttendance(int registeredCount, int? minimumRequired) =>
        minimumRequired is > 0 && registeredCount < minimumRequired.Value;
}

/// <summary>
/// Lista de espera de sesiones llenas. <b>Vive en memoria del proceso</b>: se pierde al reiniciar y no
/// se comparte entre réplicas. El endpoint la usa solo para sesiones que existen y están llenas, y
/// cada sesión admite <see cref="MaxPerSession"/> personas, así que la memoria tiene techo.
/// </summary>
public sealed class SessionWaitlistQueue
{
    public const int MaxPerSession = 200;
    public const int MaxNameLength = 160;
    public const int MaxEmailLength = 200;
    public const int MaxReasonLength = 500;

    private readonly List<WaitlistEntry> _entries = [];

    public IReadOnlyList<WaitlistEntry> ListForSession(Guid sessionId) =>
        _entries.Where(e => e.SessionId == sessionId && e.PromotedAt is null).OrderBy(e => e.JoinedAt).ToList();

    public Result<WaitlistEntry, BaseError> Enqueue(
        Guid sessionId,
        string fullName,
        string email,
        bool acceptedTerms,
        DateTimeOffset now)
    {
        if (!acceptedTerms)
        {
            return Result.Failure<WaitlistEntry, BaseError>(new BaseError(
                "Debe aceptar los términos y el tratamiento de datos (Ley 172-13) para inscribirse.",
                "TERMS_ACCEPTANCE_REQUIRED",
                ErrorKind.Invalid));
        }

        if (string.IsNullOrWhiteSpace(fullName) || string.IsNullOrWhiteSpace(email) || !email.Contains('@')
            || fullName.Trim().Length > MaxNameLength || email.Trim().Length > MaxEmailLength)
        {
            return Result.Failure<WaitlistEntry, BaseError>(new BaseError(
                "Debe indicar nombre completo y correo válido.",
                "WAITLIST_INVALID_INPUT",
                ErrorKind.Invalid));
        }

        var normEmail = email.Trim().ToLowerInvariant();
        var existing = _entries.FirstOrDefault(e => e.SessionId == sessionId && e.Email == normEmail && e.PromotedAt is null);
        if (existing is not null)
            return Result.Success<WaitlistEntry, BaseError>(existing);

        if (ListForSession(sessionId).Count >= MaxPerSession)
        {
            return Result.Failure<WaitlistEntry, BaseError>(new BaseError(
                "La lista de espera de esta sesión está llena.",
                "WAITLIST_FULL",
                ErrorKind.Conflict));
        }

        var entry = new WaitlistEntry(Guid.CreateVersion7(), sessionId, fullName.Trim(), normEmail, now, now);
        _entries.Add(entry);
        return Result.Success<WaitlistEntry, BaseError>(entry);
    }

    /// <summary>El motivo recortado; obligatorio y de hasta <see cref="MaxReasonLength"/> caracteres.</summary>
    public static Result<string, BaseError> ValidateReason(string? cancelReason)
    {
        if (string.IsNullOrWhiteSpace(cancelReason) || cancelReason.Trim().Length > MaxReasonLength)
        {
            return Result.Failure<string, BaseError>(new BaseError(
                $"Debe indicar el motivo de cancelación (hasta {MaxReasonLength} caracteres).",
                "CANCEL_REASON_REQUIRED",
                ErrorKind.Invalid));
        }

        return cancelReason.Trim();
    }

    public Result<WaitlistEntry?, BaseError> CancelAndPromoteNext(
        Guid sessionId,
        string? cancelReason,
        DateTimeOffset now)
    {
        var reason = ValidateReason(cancelReason);
        if (reason.IsFailure)
            return Result.Failure<WaitlistEntry?, BaseError>(reason.Error);

        var nextIdx = _entries.FindIndex(e => e.SessionId == sessionId && e.PromotedAt is null);
        if (nextIdx < 0)
            return Result.Success<WaitlistEntry?, BaseError>(null);

        var promoted = _entries[nextIdx] with { PromotedAt = now };
        _entries[nextIdx] = promoted;
        return Result.Success<WaitlistEntry?, BaseError>(promoted);
    }

    public List<WaitlistEntry> Snapshot() => [.. _entries];

    public static SessionWaitlistQueue Restore(List<WaitlistEntry>? entries)
    {
        var queue = new SessionWaitlistQueue();
        if (entries is not null)
            queue._entries.AddRange(entries);
        return queue;
    }
}

/// <summary>Generador RFC 5545 (.ics) sin dependencias externas.</summary>
public static class CalendarIcsGenerator
{
    public static string Build(
        string uid,
        string title,
        string? description,
        string? location,
        DateTimeOffset startsAt,
        DateTimeOffset endsAt)
    {
        static string Esc(string? s) =>
            (s ?? "").Replace("\\", "\\\\").Replace(";", "\\;").Replace(",", "\\,").Replace("\r\n", "\\n").Replace("\n", "\\n");
        static string Utc(DateTimeOffset dt) => dt.UtcDateTime.ToString("yyyyMMdd'T'HHmmss'Z'");

        var sb = new StringBuilder();
        sb.Append("BEGIN:VCALENDAR\r\n");
        sb.Append("VERSION:2.0\r\n");
        sb.Append("PRODID:-//Sorteo360//Events//ES\r\n");
        sb.Append("CALSCALE:GREGORIAN\r\n");
        sb.Append("METHOD:PUBLISH\r\n");
        sb.Append("BEGIN:VEVENT\r\n");
        sb.Append($"UID:{Esc(uid)}@sorteo360\r\n");
        sb.Append($"DTSTAMP:{Utc(DateTimeOffset.UtcNow)}\r\n");
        sb.Append($"DTSTART:{Utc(startsAt)}\r\n");
        sb.Append($"DTEND:{Utc(endsAt)}\r\n");
        sb.Append($"SUMMARY:{Esc(title)}\r\n");
        if (!string.IsNullOrWhiteSpace(description))
            sb.Append($"DESCRIPTION:{Esc(description)}\r\n");
        if (!string.IsNullOrWhiteSpace(location))
            sb.Append($"LOCATION:{Esc(location)}\r\n");
        sb.Append("END:VEVENT\r\n");
        sb.Append("END:VCALENDAR\r\n");
        return sb.ToString();
    }
}
