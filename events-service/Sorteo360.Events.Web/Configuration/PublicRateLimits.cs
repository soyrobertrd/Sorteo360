using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Sorteo360.Events.Core.QuickRaffles;

namespace Sorteo360.Events.Web.Configuration;

/// <summary>
/// Límite por IP de las rutas anónimas, con un cupo propio para cada una: así abrir el portal del
/// proveedor (una petición por foto) no gasta el del formulario de demo ni al revés. IPv6 cuenta
/// por /64, como el sorteo rápido, para que rotar direcciones no lo salte.
/// </summary>
public static class PublicRateLimits
{
    /// <summary>Alta y activación de cuentas, y solicitudes de demo.</summary>
    public const string Accounts = "accounts-public";

    /// <summary>Portal del proveedor: hasta 500 personas, cada una con su foto.</summary>
    public const string VendorPortal = "vendor-portal-public";

    /// <summary>Inscripción a sesiones: en el evento muchas personas salen por la misma IP del wifi.</summary>
    public const string EventRegistration = "event-registration-public";

    public const string QuickRaffle = "quick-raffle-public";

    /// <summary>Repartos: los enlaces del amigo secreto se abren juntos desde la misma wifi.</summary>
    public const string QuickSplit = "quick-split-public";

    /// <summary>Facturas del sistema del cliente: una por venta, desde una sola IP.</summary>
    public const string ApiEntries = "api-entries";

    /// <summary>Registro público de la ruleta de premios en stand (ferias).</summary>
    public const string PrizeWheel = "prize-wheel-public";

    /// <summary>Portal público de facturas: envío con foto y consulta por código.</summary>
    public const string Invoices = "invoices-public";

    /// <summary>Mensajes entre compañeros: toda la fiesta sale por la IP del wifi.</summary>
    public const string PeerMessages = "peer-messages-public";

    public static IServiceCollection AddPublicRateLimits(this IServiceCollection services) =>
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = OnRejected;
            Add(options, Accounts, reads: 10, writes: 10);
            Add(options, VendorPortal, reads: 600, writes: 60);
            Add(options, EventRegistration, reads: 300, writes: 30);
            Add(options, QuickRaffle, reads: 30, writes: 10);
            Add(options, QuickSplit, reads: 300, writes: 10);
            Add(options, ApiEntries, reads: 600, writes: 600);
            Add(options, Invoices, reads: 300, writes: 10);
            Add(options, PrizeWheel, reads: 300, writes: 30);
            Add(options, PeerMessages, reads: 1200, writes: 120);
        });

    /// <summary>Peticiones por minuto, contando aparte las lecturas (GET) y las escrituras.</summary>
    private static void Add(RateLimiterOptions options, string policy, int reads, int writes) =>
        options.AddPolicy(policy, context =>
        {
            var read = HttpMethods.IsGet(context.Request.Method);
            var key = (QuickRaffleLimits.ClientKey(context.Connection.RemoteIpAddress), read);
            return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = read ? reads : writes,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true,
            });
        });

    private static async ValueTask OnRejected(OnRejectedContext context, CancellationToken cancellationToken)
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            context.HttpContext.Response.Headers.RetryAfter =
                ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);

        await Results.Problem(
                title: "Demasiadas peticiones",
                detail: "Espera un momento antes de volver a intentarlo.",
                statusCode: StatusCodes.Status429TooManyRequests,
                extensions: new Dictionary<string, object?> { ["code"] = "RATE_LIMITED" })
            .ExecuteAsync(context.HttpContext);
    }
}
