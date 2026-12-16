using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Branding;

/// <summary>
/// El diseño de pantallas de una empresa: el mismo objeto que cada sorteo guarda en
/// <c>displaySettings</c> (formato, tipografía, marco, colores y los módulos de cada pantalla), pero a
/// nivel de cuenta. Un sorteo nuevo arranca con una copia; cambiar la plantilla después no mueve los
/// sorteos que ya existen. El servicio lo guarda tal cual: solo el frontend lo interpreta.
/// </summary>
public sealed record ScreenTemplate(string Json, DateTimeOffset UpdatedAt);

public interface IScreenTemplateRepository
{
    /// <summary>La plantilla de la cuenta de la petición; nula si nunca guardó una.</summary>
    Task<Result<Maybe<ScreenTemplate>, BaseError>> GetAsync(CancellationToken cancellationToken);

    /// <summary>La plantilla de otra cuenta, para el personal de la plataforma.</summary>
    Task<Result<Maybe<ScreenTemplate>, BaseError>> GetForAccountAsync(Guid accountId, CancellationToken cancellationToken);

    /// <summary>Crea o reemplaza la plantilla de <paramref name="accountId"/>. Falla si la cuenta no existe.</summary>
    Task<UnitResult<BaseError>> SaveAsync(Guid accountId, string json, DateTimeOffset now, CancellationToken cancellationToken);
}

public static class ScreenTemplateErrors
{
    public static BaseError Invalid(string message) => new(message, "SCREEN_TEMPLATE_INVALID", ErrorKind.Invalid);
    public static BaseError AccountNotFound() => new("La cuenta no existe.", "ACCOUNT_NOT_FOUND", ErrorKind.NotFound);
}

/// <summary>Las reglas de la plantilla: forma, tamaño y quién puede asignar una pantalla a la medida.</summary>
public static partial class ScreenTemplateRules
{
    public const int MaxBytes = 16 * 1024;

    /// <summary>La propiedad que nombra la pantalla diseñada a la medida de la empresa.</summary>
    public const string CustomScreenProperty = "pantallaPropia";

    [GeneratedRegex("^[a-z0-9][a-z0-9-]{0,39}$")]
    private static partial Regex KeyPattern();

    /// <summary>
    /// Valida y devuelve el objeto normalizado. <paramref name="customScreenKey"/> es la pantalla que el
    /// equipo de Sorteo360 asignó a la cuenta: la plantilla que llega de la empresa no la cambia, por
    /// eso se sobrescribe aquí (nula la quita). Solo quien administra la plataforma la fija.
    /// </summary>
    public static Result<string, BaseError> Normalize(JsonElement template, string? customScreenKey)
    {
        if (template.ValueKind != JsonValueKind.Object)
            return Result.Failure<string, BaseError>(ScreenTemplateErrors.Invalid("La plantilla debe ser un objeto JSON."));

        if (customScreenKey is not null && !KeyPattern().IsMatch(customScreenKey))
        {
            return Result.Failure<string, BaseError>(ScreenTemplateErrors.Invalid(
                "La pantalla a la medida lleva solo minúsculas, números y guiones (hasta 40)."));
        }

        var node = JsonNode.Parse(template.GetRawText())!.AsObject();
        node.Remove(CustomScreenProperty);
        if (customScreenKey is not null)
            node[CustomScreenProperty] = customScreenKey;

        var json = node.ToJsonString();
        return System.Text.Encoding.UTF8.GetByteCount(json) > MaxBytes
            ? Result.Failure<string, BaseError>(ScreenTemplateErrors.Invalid("La plantilla admite hasta 16 KB."))
            : json;
    }

    /// <summary>La pantalla a la medida que ya tiene la plantilla guardada, o nula.</summary>
    public static string? CustomScreenOf(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
            return null;
        try
        {
            return JsonNode.Parse(json) is JsonObject o && o[CustomScreenProperty] is JsonValue v && v.TryGetValue<string>(out var key)
                && KeyPattern().IsMatch(key)
                ? key
                : null;
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
