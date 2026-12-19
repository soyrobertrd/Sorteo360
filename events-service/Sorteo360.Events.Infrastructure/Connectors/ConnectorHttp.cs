using System.Net;
using System.Net.Http.Headers;
using System.Net.Sockets;
using System.Text;
using CSharpFunctionalExtensions;
using Microsoft.Extensions.Logging;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Connectors;

/// <summary>
/// Llama al sistema del cliente. La dirección la escribe el cliente, así que se cuida del SSRF: solo
/// https, sin redirecciones, y cada IP a la que se conecta se revisa (ni privadas, ni loopback, ni
/// link-local), también después de resolver el nombre. Soporta gzip/brotli y respuestas de hasta 25 MB
/// para cubrir eventos con más de 10.000 participantes.
/// </summary>
public sealed class ConnectorHttp : IConnectorHttp
{
    public const long MaxBytes = 25 * 1024 * 1024;

    private readonly HttpClient _client;
    private readonly ILogger<ConnectorHttp> _logger;

    public ConnectorHttp(HttpClient client, ILogger<ConnectorHttp> logger)
    {
        _client = client;
        _logger = logger;
    }

    /// <summary>El manejador: conecta solo a IPs públicas, no sigue redirecciones y descomprime gzip/brotli.</summary>
    public static SocketsHttpHandler CreateHandler() => new()
    {
        AllowAutoRedirect = false,
        AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Brotli | DecompressionMethods.Deflate,
        ConnectCallback = async (context, ct) =>
        {
            var addresses = await Dns.GetHostAddressesAsync(context.DnsEndPoint.Host, ct);
            var allowed = addresses.FirstOrDefault(IsPublic)
                ?? throw new HttpRequestException("La dirección apunta a una red interna: no se permite.");
            var socket = new Socket(allowed.AddressFamily, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
            try
            {
                await socket.ConnectAsync(new IPEndPoint(allowed, context.DnsEndPoint.Port), ct);
                return new NetworkStream(socket, ownsSocket: true);
            }
            catch
            {
                socket.Dispose();
                throw;
            }
        },
    };

    public static bool IsPublic(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6)
            ip = ip.MapToIPv4();
        if (IPAddress.IsLoopback(ip) || ip.Equals(IPAddress.Any) || ip.Equals(IPAddress.IPv6Any))
            return false;
        if (ip.AddressFamily == AddressFamily.InterNetworkV6)
            return !(ip.IsIPv6LinkLocal || ip.IsIPv6SiteLocal || ip.IsIPv6UniqueLocal || ip.IsIPv6Multicast);
        var b = ip.GetAddressBytes();
        return !(b[0] == 10
            || (b[0] == 172 && b[1] >= 16 && b[1] <= 31)
            || (b[0] == 192 && b[1] == 168)
            || (b[0] == 169 && b[1] == 254)
            || (b[0] == 100 && b[1] >= 64 && b[1] <= 127)
            || b[0] == 0 || b[0] >= 224);
    }

    public Task<Result<(int Status, string Body, string? ContentType), BaseError>> GetAsync(
        string url, string authType, string? authHeaderName, string? secret, TimeSpan timeout, CancellationToken cancellationToken) =>
        SendAsync(url, authType, authHeaderName, secret, timeout, options: null, cancellationToken);

    public async Task<Result<(int Status, string Body, string? ContentType), BaseError>> SendAsync(
        string url,
        string authType,
        string? authHeaderName,
        string? secret,
        TimeSpan timeout,
        ConnectorHttpOptions? options,
        CancellationToken cancellationToken)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps)
            return Result.Failure<(int, string, string?), BaseError>(ConnectorErrors.Invalid("Solo direcciones https://."));

        if (authType == ConnectorAuth.ApiKeyQuery && !string.IsNullOrEmpty(secret) && !string.IsNullOrWhiteSpace(authHeaderName))
        {
            var sep = string.IsNullOrEmpty(uri.Query) ? "?" : "&";
            var withQuery = $"{uri.AbsoluteUri}{sep}{Uri.EscapeDataString(authHeaderName.Trim())}={Uri.EscapeDataString(secret)}";
            uri = new Uri(withQuery, UriKind.Absolute);
        }

        var method = string.Equals(options?.HttpMethod?.Trim(), "POST", StringComparison.OrdinalIgnoreCase)
            ? HttpMethod.Post
            : HttpMethod.Get;

        using var request = new HttpRequestMessage(method, uri);
        request.Headers.Accept.ParseAdd("application/json, text/csv;q=0.9, */*;q=0.5");

        if (options?.CustomHeaders is { Count: > 0 } customHeaders)
        {
            foreach (var (name, value) in customHeaders)
            {
                if (string.IsNullOrWhiteSpace(name) || ConnectorHttpGuards.BlockedHeaders.Contains(name.Trim()))
                    continue;
                request.Headers.TryAddWithoutValidation(name.Trim(), value);
            }
        }

        if (method == HttpMethod.Post && !string.IsNullOrWhiteSpace(options?.RequestBody))
        {
            if (Encoding.UTF8.GetByteCount(options.RequestBody) > ConnectorHttpGuards.MaxRequestBodyBytes)
                return Result.Failure<(int, string, string?), BaseError>(ConnectorErrors.Invalid("El cuerpo POST no puede superar 64 KB."));
            request.Content = new StringContent(options.RequestBody, Encoding.UTF8, "application/json");
        }

        if (!string.IsNullOrEmpty(secret))
        {
            switch (authType)
            {
                case ConnectorAuth.ApiKey when !string.IsNullOrWhiteSpace(authHeaderName):
                    request.Headers.TryAddWithoutValidation(authHeaderName, secret);
                    break;
                case ConnectorAuth.Bearer:
                    request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", secret);
                    break;
                case ConnectorAuth.Basic:
                    request.Headers.Authorization = new AuthenticationHeaderValue(
                        "Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes(secret)));
                    break;
            }
        }

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        cts.CancelAfter(timeout);
        try
        {
            using var response = await _client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cts.Token);
            if ((int)response.StatusCode is >= 300 and < 400)
                return Result.Failure<(int, string, string?), BaseError>(ConnectorErrors.Unavailable("El sistema del cliente redirige: no se siguen redirecciones."));
            if (response.Content.Headers.ContentLength > MaxBytes)
                return Result.Failure<(int, string, string?), BaseError>(ConnectorErrors.Unavailable("La respuesta pasa de 25 MB."));
            await using var stream = await response.Content.ReadAsStreamAsync(cts.Token);
            using var buffer = new MemoryStream();
            var chunk = new byte[81920];
            int read;
            while ((read = await stream.ReadAsync(chunk, cts.Token)) > 0)
            {
                buffer.Write(chunk, 0, read);
                if (buffer.Length > MaxBytes)
                    return Result.Failure<(int, string, string?), BaseError>(ConnectorErrors.Unavailable("La respuesta pasa de 25 MB."));
            }
            var body = Encoding.UTF8.GetString(buffer.ToArray());
            var status = (int)response.StatusCode;
            if (status >= 500 || status == 401 || status == 403)
                return Result.Failure<(int, string, string?), BaseError>(ConnectorErrors.Unavailable($"El sistema del cliente respondió {status}."));
            return (status, body, response.Content.Headers.ContentType?.MediaType);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return Result.Failure<(int, string, string?), BaseError>(ConnectorErrors.Unavailable("El sistema del cliente no respondió a tiempo."));
        }
        // IOException: la respuesta se corta a medias (menos bytes que su Content-Length).
        catch (Exception ex) when (ex is HttpRequestException or IOException)
        {
            _logger.LogWarning(ex, "Falló la llamada a la conexión {Host}", uri.Host);
            return Result.Failure<(int, string, string?), BaseError>(ConnectorErrors.Unavailable($"No se pudo conectar: {ex.Message}"));
        }
    }
}
