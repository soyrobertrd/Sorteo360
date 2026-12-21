using System.Security.Cryptography;
using System.Text;

namespace Sorteo360.Events.Core.Accounts;

/// <summary>Definiciones de eventos de webhook salientes de la plataforma (Fase 5).</summary>
public static class WebhookEventTypes
{
    public const string AttendeeCreated = "attendee_created";
    public const string CheckIn = "check_in";
    public const string CheckOut = "check_out";

    public static readonly IReadOnlyList<string> All = [AttendeeCreated, CheckIn, CheckOut];

    private static readonly HashSet<string> Supported = new(All, StringComparer.OrdinalIgnoreCase);

    public static bool IsSupported(string? eventType) =>
        !string.IsNullOrWhiteSpace(eventType) && Supported.Contains(eventType.Trim());
}

/// <summary>Sobre idempotente para eventos de webhook filtrables por evento y tipo.</summary>
public sealed record WebhookEventEnvelope(
    string IdempotencyKey,
    Guid EventId,
    string EventType,
    DateTimeOffset OccurredAt,
    object Payload)
{
    public static WebhookEventEnvelope Create(
        Guid eventId,
        string eventType,
        string subjectKey,
        DateTimeOffset occurredAt,
        object payload)
    {
        if (!WebhookEventTypes.IsSupported(eventType))
            throw new ArgumentException($"Tipo de evento de webhook no soportado: '{eventType}'.", nameof(eventType));

        var normalizedType = eventType.Trim().ToLowerInvariant();
        var key = ComputeIdempotencyKey(eventId, normalizedType, subjectKey, occurredAt);
        return new WebhookEventEnvelope(key, eventId, normalizedType, occurredAt, payload);
    }

    public static string ComputeIdempotencyKey(
        Guid eventId,
        string eventType,
        string subjectKey,
        DateTimeOffset occurredAt)
    {
        var canonical = $"{eventId:D}|{eventType.Trim().ToLowerInvariant()}|{subjectKey.Trim()}|{occurredAt.ToUnixTimeMilliseconds()}";
        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(canonical)));
    }
}

/// <summary>Filtro de suscripción de webhooks por evento y/o tipos de evento.</summary>
public sealed record WebhookEventFilter(
    Guid? EventId = null,
    IReadOnlyList<string>? EventTypes = null)
{
    public bool Matches(WebhookEventEnvelope envelope)
    {
        if (EventId is { } id && envelope.EventId != id)
            return false;

        if (EventTypes is null || EventTypes.Count == 0)
            return true;

        foreach (var type in EventTypes)
        {
            if (string.Equals(type?.Trim(), envelope.EventType, StringComparison.OrdinalIgnoreCase))
                return true;
        }

        return false;
    }
}
