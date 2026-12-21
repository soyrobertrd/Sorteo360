using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Sorteo360.Convocatorias.Core.Registrations;

/// <summary>
/// Esquema de formulario dinámico/condicional por <c>(account_id, event_id, participant_type)</c>
/// (Fase 2, §1.1).
/// </summary>
public sealed record RegistrationFormSchema
{
    public Guid Id { get; init; }
    public Guid AccountId { get; init; }
    public Guid EventId { get; init; }
    public string ParticipantType { get; init; } = RegistrationFormValidator.DefaultParticipantType;
    public int Version { get; init; } = 1;
    public bool IsActive { get; init; } = true;
    public string FieldsJson { get; init; } = "[]";
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>Descriptor de un campo dinámico en <c>fields_json</c>.</summary>
public sealed record RegistrationFormField
{
    [JsonPropertyName("key")]
    public required string Key { get; init; }

    [JsonPropertyName("label")]
    public required string Label { get; init; }

    [JsonPropertyName("type")]
    public required string Type { get; init; }

    [JsonPropertyName("required")]
    public bool Required { get; init; }

    [JsonPropertyName("maxLength")]
    public int? MaxLength { get; init; }

    [JsonPropertyName("min")]
    public double? Min { get; init; }

    [JsonPropertyName("max")]
    public double? Max { get; init; }

    [JsonPropertyName("options")]
    public IReadOnlyList<string>? Options { get; init; }

    [JsonPropertyName("visibleWhen")]
    public FieldVisibilityCondition? VisibleWhen { get; init; }
}

/// <summary>Condición de visibilidad de profundidad 1 (<c>eq</c>, <c>neq</c>, <c>in</c>, <c>not_empty</c>).</summary>
public sealed record FieldVisibilityCondition
{
    [JsonPropertyName("field")]
    public required string Field { get; init; }

    [JsonPropertyName("operator")]
    public required string Operator { get; init; }

    [JsonPropertyName("value")]
    public JsonElement? Value { get; init; }
}

/// <summary>Resultado de validar respuestas personalizadas contra un esquema activo.</summary>
public sealed record FormValidationResult(
    bool IsValid,
    string? ErrorCode,
    string? Field,
    string? Message,
    string NormalizedJson)
{
    public static FormValidationResult Success(string normalizedJson) =>
        new(true, null, null, null, normalizedJson);

    public static FormValidationResult Failure(string errorCode, string? field, string message) =>
        new(false, errorCode, field, message, "{}");
}

/// <summary>
/// Validador server-side de respuestas personalizadas (Fase 2, §1.3).
/// </summary>
public static class RegistrationFormValidator
{
    public const string DefaultParticipantType = "general";
    public const int MaxCustomAnswersBytes = 16 * 1024;

    public const string ErrorFieldRequired = "FORM_FIELD_REQUIRED";
    public const string ErrorFieldInvalid = "FORM_FIELD_INVALID";
    public const string ErrorFieldUnknown = "FORM_FIELD_UNKNOWN";
    public const string ErrorAnswersTooLarge = "FORM_ANSWERS_TOO_LARGE";

    private static readonly HashSet<string> SupportedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "text", "textarea", "email", "phone", "number", "select", "multiselect", "checkbox", "date",
    };

    public static FormValidationResult Validate(
        IReadOnlyList<RegistrationFormField> fields,
        IReadOnlyDictionary<string, object?>? answers)
    {
        ArgumentNullException.ThrowIfNull(fields);

        var knownKeys = new HashSet<string>(fields.Select(f => f.Key), StringComparer.Ordinal);
        var incoming = answers ?? new Dictionary<string, object?>();

        foreach (var key in incoming.Keys)
        {
            if (!knownKeys.Contains(key))
                return FormValidationResult.Failure(ErrorFieldUnknown, key, $"Unknown form field '{key}'.");
        }

        var accepted = new Dictionary<string, object?>(StringComparer.Ordinal);

        foreach (var field in fields)
        {
            if (!IsVisible(field.VisibleWhen, accepted, incoming))
                continue;

            incoming.TryGetValue(field.Key, out var rawValue);
            var normalized = Unwrap(rawValue);

            if (IsEmpty(normalized))
            {
                if (field.Required)
                    return FormValidationResult.Failure(ErrorFieldRequired, field.Key, $"Field '{field.Key}' is required.");

                continue;
            }

            if (!SupportedTypes.Contains(field.Type))
                return FormValidationResult.Failure(ErrorFieldInvalid, field.Key, $"Unsupported field type '{field.Type}'.");

            var typeError = ValidateValue(field, normalized!);
            if (typeError is not null)
                return FormValidationResult.Failure(ErrorFieldInvalid, field.Key, typeError);

            accepted[field.Key] = normalized;
        }

        var json = JsonSerializer.Serialize(accepted);
        if (Encoding.UTF8.GetByteCount(json) > MaxCustomAnswersBytes)
            return FormValidationResult.Failure(ErrorAnswersTooLarge, null, "Custom answers exceed the 16 KB limit.");

        return FormValidationResult.Success(json);
    }

    private static bool IsVisible(
        FieldVisibilityCondition? condition,
        IReadOnlyDictionary<string, object?> accepted,
        IReadOnlyDictionary<string, object?> incoming)
    {
        if (condition is null)
            return true;

        object? raw = accepted.TryGetValue(condition.Field, out var a)
            ? a
            : incoming.TryGetValue(condition.Field, out var i) ? i : null;

        var value = Unwrap(raw);
        var op = condition.Operator?.ToLowerInvariant();

        return op switch
        {
            "not_empty" => !IsEmpty(value),
            "eq" => condition.Value is { } eqTarget && ValuesEqual(value, UnwrapJson(eqTarget)),
            "neq" => condition.Value is { } neqTarget && !ValuesEqual(value, UnwrapJson(neqTarget)),
            "in" => condition.Value is { ValueKind: JsonValueKind.Array } arr
                && arr.EnumerateArray().Any(item => ValuesEqual(value, UnwrapJson(item))),
            _ => false,
        };
    }

    private static string? ValidateValue(RegistrationFormField field, object value)
    {
        var type = field.Type.ToLowerInvariant();
        switch (type)
        {
            case "text":
            case "textarea":
            case "phone":
            case "date":
                if (value is not string s)
                    return $"Field '{field.Key}' must be a string.";
                if (field.MaxLength is { } maxLen && s.Length > maxLen)
                    return $"Field '{field.Key}' exceeds maxLength {maxLen}.";
                return null;

            case "email":
                if (value is not string email || !email.Contains('@', StringComparison.Ordinal))
                    return $"Field '{field.Key}' must be a valid email.";
                if (field.MaxLength is { } eMax && email.Length > eMax)
                    return $"Field '{field.Key}' exceeds maxLength {eMax}.";
                return null;

            case "number":
                if (!TryGetDouble(value, out var num))
                    return $"Field '{field.Key}' must be a number.";
                if (field.Min is { } min && num < min)
                    return $"Field '{field.Key}' must be >= {min}.";
                if (field.Max is { } max && num > max)
                    return $"Field '{field.Key}' must be <= {max}.";
                return null;

            case "checkbox":
                return value is bool ? null : $"Field '{field.Key}' must be a boolean.";

            case "select":
                if (value is not string choice)
                    return $"Field '{field.Key}' must be a string option.";
                if (field.Options is { Count: > 0 } opts && !opts.Contains(choice, StringComparer.Ordinal))
                    return $"Field '{field.Key}' value '{choice}' is not an allowed option.";
                return null;

            case "multiselect":
                if (value is not IEnumerable<object?> items || value is string)
                    return $"Field '{field.Key}' must be an array of options.";
                foreach (var item in items)
                {
                    if (Unwrap(item) is not string opt)
                        return $"Field '{field.Key}' options must be strings.";
                    if (field.Options is { Count: > 0 } mOpts && !mOpts.Contains(opt, StringComparer.Ordinal))
                        return $"Field '{field.Key}' value '{opt}' is not an allowed option.";
                }
                return null;

            default:
                return $"Unsupported field type '{field.Type}'.";
        }
    }

    private static bool IsEmpty(object? value) => value switch
    {
        null => true,
        string s => string.IsNullOrWhiteSpace(s),
        ICollection<object?> c => c.Count == 0,
        _ => false,
    };

    private static bool ValuesEqual(object? left, object? right) =>
        string.Equals(left?.ToString(), right?.ToString(), StringComparison.Ordinal);

    private static bool TryGetDouble(object value, out double result)
    {
        switch (value)
        {
            case double d:
                result = d;
                return true;
            case float f:
                result = f;
                return true;
            case int i:
                result = i;
                return true;
            case long l:
                result = l;
                return true;
            case decimal m:
                result = (double)m;
                return true;
            default:
                result = 0;
                return false;
        }
    }

    private static object? Unwrap(object? raw) =>
        raw is JsonElement je ? UnwrapJson(je) : raw;

    private static object? UnwrapJson(JsonElement element) => element.ValueKind switch
    {
        JsonValueKind.Null or JsonValueKind.Undefined => null,
        JsonValueKind.String => element.GetString(),
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        JsonValueKind.Number => element.TryGetInt64(out var l) ? l : element.GetDouble(),
        JsonValueKind.Array => element.EnumerateArray().Select(UnwrapJson).ToList(),
        _ => element.GetRawText(),
    };
}
