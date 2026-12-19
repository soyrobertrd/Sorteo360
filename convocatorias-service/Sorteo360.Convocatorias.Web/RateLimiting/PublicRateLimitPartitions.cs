using Microsoft.Net.Http.Headers;
using System.Text.Json;
using Sorteo360.Convocatorias.Core.Shared;
using Sorteo360.Convocatorias.Web.Routing;

namespace Sorteo360.Convocatorias.Web.RateLimiting;

/// <summary>
/// Lo que llena las claves de partición que <see cref="PublicRateLimiting"/> reparte: el token y
/// la dirección de correo, leídos del cuerpo de la petición.
/// <para>
/// Vive aparte de las políticas a propósito. Ahí se decide <b>cuánto</b> se permite y por qué eje;
/// acá se lee un cuerpo JSON con tope y se rebobina. Son dos motivos distintos para tocar un
/// archivo, y juntos era uno solo que cambiaba por los dos.
/// </para>
/// </summary>
public static class PublicRateLimitPartitions
{
    /// <summary>
    /// Los nombres de las dos propiedades del cuerpo que particionan. Son las que escribe el
    /// portal en <c>resolve</c> y en el formulario de inscripción.
    /// </summary>
    private const string TokenProperty = "token";

    private const string EmailProperty = "email";

    /// <summary>
    /// Cuánto cuerpo se lee para sacar la clave. Un formulario de inscripción no llega ni a
    /// una décima parte; lo que esto impide es que alguien haga que el limitador —que corre
    /// antes de cualquier tope de tamaño del endpoint— se coma un cuerpo enorme por petición.
    /// Un cuerpo JSON más largo se rechaza con 413 antes del limitador.
    /// </summary>
    private const int MaxPartitionBodyBytes = 8 * 1024;

    /// <summary>
    /// Deja en <c>HttpContext.Items</c> el token y la dirección que particionan los dos ejes de
    /// la spec <c>06</c> §3, leyéndolos del cuerpo.
    /// <para>
    /// <b>Tiene que ir antes de <c>UseRateLimiter</c>.</b> El particionador del limitador es
    /// síncrono y corre antes de que exista un endpoint, así que no puede leer el cuerpo por su
    /// cuenta; dejarlo desde el handler llegaría una petición tarde, porque para entonces el
    /// permiso de esta ya se pidió.
    /// </para>
    /// <para>
    /// <b>Y por eso los dos ejes existen.</b> Sin ellos, enganchar la política por correo a la
    /// inscripción sería un segundo límite por IP mucho más estrecho que el global, y una
    /// oficina entera inscribiéndose desde una sola salida a internet rebotaría a la sexta
    /// persona.
    /// </para>
    /// </summary>
    public static IApplicationBuilder UsePublicRateLimitPartitions(this IApplicationBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);

        return app.Use(async (context, next) =>
        {
            // Un cuerpo que no se puede leer para la clave caería por IP y dejaría esquivar el eje
            // por correo (auditoría run-2, F2, y run-3).
            var refusal = await ReadPartitionKeysAsync(context);

            if (refusal is not null)
            {
                await refusal.ExecuteAsync(context);
                return;
            }

            await next(context);
        });
    }

    /// <summary>
    /// Lee las dos claves del cuerpo. Un JSON sin esas propiedades deja las claves sin poner, y
    /// entonces el eje reparte por IP: eso lo contesta el validador después. Devuelve la respuesta
    /// de rechazo cuando el cuerpo pasa de <see cref="MaxPartitionBodyBytes"/> (413) o no es JSON
    /// en UTF-8 sin BOM (400): el binder sí aceptaría un BOM o UTF-16 y se saltaría el eje.
    /// </summary>
    private static async Task<IResult?> ReadPartitionKeysAsync(HttpContext context)
    {
        var request = context.Request;

        if (!HttpMethods.IsPost(request.Method)
            || !ApiRoutes.IsPublicPath(request.Path)
            || !request.HasJsonContentType())
        {
            return null;
        }

        if (request.ContentLength > MaxPartitionBodyBytes)
            return TooLarge();

        // El cuerpo se lee una vez y se rebobina: detrás viene el binder del endpoint, que
        // espera encontrarlo entero y desde el principio.
        // El limitador lee UTF-8; el binder transcodifica según el charset. Con otro charset verían
        // cuerpos distintos y el eje por correo se esquivaría.
        if (MediaTypeHeaderValue.TryParse(request.ContentType, out var media)
            && media.Charset.HasValue
            && !media.Charset.Value.Trim('"').Equals("utf-8", StringComparison.OrdinalIgnoreCase))
        {
            return Results.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "El cuerpo de la petición no es JSON válido en UTF-8.",
                extensions: new Dictionary<string, object?> { ["code"] = "PUBLIC_BODY_INVALID" });
        }

        request.EnableBuffering();

        try
        {
            // Se lee con tope propio y no confiando en `Content-Length`: una petición en
            // `chunked` no lo declara, y saltarse el eje por eso lo dejaría sin más trabajo que
            // no mandar la cabecera.
            var body = await ReadCappedAsync(request.Body, context.RequestAborted);

            if (body is null)
                return TooLarge();

            // Sin cuerpo no hay a quién inscribir: lo contesta el endpoint.
            if (body.Length == 0)
                return null;

            using var document = JsonDocument.Parse(body);

            if (document.RootElement.ValueKind is not JsonValueKind.Object)
                return null;

            // `AllowDuplicateProperties = false` en System.Text.Json es sensible a mayúsculas,
            // mientras que el binder de Minimal APIs no lo es. Rechazar propiedades duplicadas
            // sin distinguir mayúsculas evita que un payload como `{"email":"a","Email":"b"}`
            // burle el eje de rate limiting.
            if (HasCaseInsensitiveDuplicateProperties(document.RootElement))
            {
                return Results.Problem(
                    statusCode: StatusCodes.Status400BadRequest,
                    title: "El cuerpo de la petición contiene propiedades duplicadas.",
                    extensions: new Dictionary<string, object?> { ["code"] = "PUBLIC_BODY_INVALID" });
            }

            CapturePartitionKey(
                context,
                PublicRateLimiting.TokenPartitionItemKey,
                document.RootElement,
                TokenProperty,
                NormalizeToken);

            CapturePartitionKey(
                context,
                PublicRateLimiting.EmailPartitionItemKey,
                document.RootElement,
                EmailProperty,
                EmailAddressShape.Normalize);
        }
        catch (JsonException)
        {
            return Results.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "El cuerpo de la petición no es JSON válido en UTF-8.",
                extensions: new Dictionary<string, object?> { ["code"] = "PUBLIC_BODY_INVALID" });
        }
        finally
        {
            request.Body.Position = 0;
        }

        return null;
    }

    private static IResult TooLarge() => Results.Problem(
        statusCode: StatusCodes.Status413PayloadTooLarge,
        title: "El cuerpo de la petición es demasiado grande.",
        extensions: new Dictionary<string, object?> { ["code"] = "PUBLIC_BODY_TOO_LARGE" });

    /// <summary>
    /// Hasta <see cref="MaxPartitionBodyBytes"/> del cuerpo, o <c>null</c> si hay más (la petición
    /// se rechaza con 413).
    /// </summary>
    private static async Task<byte[]?> ReadCappedAsync(Stream body, CancellationToken cancellationToken)
    {
        var buffer = new byte[MaxPartitionBodyBytes + 1];
        var read = await body.ReadAtLeastAsync(buffer, buffer.Length, throwOnEndOfStream: false, cancellationToken);

        return read > MaxPartitionBodyBytes ? null : buffer[..read];
    }

    /// <summary>
    /// Guarda el valor de una propiedad del cuerpo como clave de partición, normalizado con lo
    /// que le pase quien llama.
    /// <para>
    /// <b>La propiedad se busca sin distinguir mayúsculas</b>, porque el binder de Minimal APIs
    /// tampoco las distingue: un cuerpo con <c>"Email"</c> se inscribe igual, y una búsqueda
    /// sensible acá lo dejaría sin clave y repartiendo por IP. El eje se esquivaría escribiendo
    /// el nombre del campo con otra caja.
    /// </para>
    /// </summary>
    private static void CapturePartitionKey(
        HttpContext context,
        string itemKey,
        JsonElement body,
        string property,
        Func<string, string> normalize)
    {
        var match = body
            .EnumerateObject()
            .FirstOrDefault(candidate =>
                string.Equals(candidate.Name, property, StringComparison.OrdinalIgnoreCase));

        if (match.Value.ValueKind is not JsonValueKind.String)
            return;

        var value = match.Value.GetString();

        if (string.IsNullOrWhiteSpace(value))
            return;

        context.Items[itemKey] = normalize(value);
    }

    /// <summary>
    /// Lo que se le hace al token para usarlo de clave: recortarlo y nada más. <b>Distingue
    /// mayúsculas</b> y tiene que seguir haciéndolo: dos tokens que solo se diferencien en una
    /// son dos tokens distintos.
    /// </summary>
    private static bool HasCaseInsensitiveDuplicateProperties(JsonElement body)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var property in body.EnumerateObject())
        {
            if (!seen.Add(property.Name))
                return true;
        }

        return false;
    }

    private static string NormalizeToken(string value) => value.Trim();
}
