using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Shouldly;

namespace Sorteo360.Events.Tests.Integration.Auth;

/// <summary>Comprueba que las únicas rutas anónimas, fuera de la salud y la documentación, son las rutas públicas explícitas del portal/webhooks.</summary>
public sealed class AnonymousRoutesTests : IClassFixture<EventsApiFactory>
{
    /// <summary>Los primeros segmentos de las rutas de salud y de documentación, que son anónimas desde antes.</summary>
    /// <remarks>Se compara el primer segmento porque Scalar monta sus propios recursos, y una lista literal se rompería con su próxima versión.</remarks>
    private static readonly string[] HealthAndDocsPrefixes = ["_alive", "_ready", "_health", "openapi", "scalar"];

    private readonly EventsApiFactory _factory;

    public AnonymousRoutesTests(EventsApiFactory factory) => _factory = factory;

    [Fact]
    public void MapEndpoints_ReturnsOnlyPublicAndWebhookRoutesAsAnonymous_WhenHealthAndDocsAreLeftOut()
    {
        var anonymous = AnonymousEndpoints()
            .Select(endpoint => (endpoint.RoutePattern.RawText ?? string.Empty).TrimStart('/'))
            .Where(route => !HealthAndDocsPrefixes.Contains(route.Split('/', 2)[0], StringComparer.Ordinal))
            .Order(StringComparer.Ordinal)
            .ToArray();

        // Sin Accounts:SignupEnabled el registro de cuentas es un 404 fijo (SignupGateTests).
        anonymous.ShouldBe([
            "v{version:apiVersion}/accounts/{**path}",
            "v{version:apiVersion}/branding/",
            // El formulario "Solicitar una demo" del landing (con límite de peticiones por IP).
            "v{version:apiVersion}/demo-requests",
            // El formulario público de inscripción a las sesiones (con límite de peticiones por IP).
            "v{version:apiVersion}/event-registration/{eventId:guid}/",
            "v{version:apiVersion}/event-registration/{eventId:guid}/sessions",
            "v{version:apiVersion}/events/{eventId:guid}/entries",
            "v{version:apiVersion}/events/{eventId:guid}/entries/batch",
            "v{version:apiVersion}/events/{eventId:guid}/entries/void",
            "v{version:apiVersion}/events/{eventId:guid}/raffle/webhooks/check-in",
            "v{version:apiVersion}/events/{eventId:guid}/raffle/webhooks/ingest",
            "v{version:apiVersion}/events/{eventId:guid}/raffle/webhooks/participants",
            // Portal público de facturas (S4): reglas, envío con foto y consulta por código (con límite por IP).
            "v{version:apiVersion}/invoice-promos/{eventId:guid}/",
            "v{version:apiVersion}/invoice-promos/{eventId:guid}/submissions",
            "v{version:apiVersion}/invoice-promos/{eventId:guid}/submissions/{trackingCode}",
            // Registro público de feria para la ruleta de premios en stand (con límite por IP).
            "v{version:apiVersion}/prize-wheels/{wheelId:guid}/public-info",
            "v{version:apiVersion}/prize-wheels/{wheelId:guid}/register",
            // Rutas públicas de las dinámicas y del calendario: abiertas por diseño (la persona no inicia sesión).
            "v{version:apiVersion}/public/events/{eventId:guid}/album",
            "v{version:apiVersion}/public/events/{eventId:guid}/album/claim",
            "v{version:apiVersion}/public/events/{eventId:guid}/baskets",
            "v{version:apiVersion}/public/events/{eventId:guid}/baskets/allocate",
            "v{version:apiVersion}/public/events/{eventId:guid}/calendar.ics",
            "v{version:apiVersion}/public/events/{eventId:guid}/geofence/check-in",
            "v{version:apiVersion}/public/events/{eventId:guid}/geofence/info",
            "v{version:apiVersion}/public/events/{eventId:guid}/passport",
            "v{version:apiVersion}/public/events/{eventId:guid}/passport/scan",
            "v{version:apiVersion}/public/events/{eventId:guid}/peer-messages/",
            "v{version:apiVersion}/public/events/{eventId:guid}/peer-messages/inbox",
            "v{version:apiVersion}/public/events/{eventId:guid}/peer-messages/options",
            "v{version:apiVersion}/public/events/{eventId:guid}/peer-messages/peers",
            "v{version:apiVersion}/public/events/{eventId:guid}/peer-messages/wall",
            "v{version:apiVersion}/public/events/{eventId:guid}/peer-messages/{messageId:guid}/report",
            "v{version:apiVersion}/public/events/{eventId:guid}/pickem/fixtures",
            "v{version:apiVersion}/public/events/{eventId:guid}/pickem/predict",
            "v{version:apiVersion}/public/events/{eventId:guid}/promo-pins/redeem",
            "v{version:apiVersion}/public/events/{eventId:guid}/referrals",
            "v{version:apiVersion}/public/events/{eventId:guid}/sessions/{sessionId:guid}/cancel-registration",
            "v{version:apiVersion}/public/events/{eventId:guid}/sessions/{sessionId:guid}/waitlist",
            "v{version:apiVersion}/public/events/{eventId:guid}/speed-trivia/answer",
            "v{version:apiVersion}/public/events/{eventId:guid}/speed-trivia/live",
            "v{version:apiVersion}/public/events/{eventId:guid}/survey-config",
            "v{version:apiVersion}/public/events/{eventId:guid}/survey-entry",
            "v{version:apiVersion}/public/feature-switches/",
            "v{version:apiVersion}/public/raffles/verify/{code}",
            "v{version:apiVersion}/public/secret-santa/{token}",
            "v{version:apiVersion}/public/team-links/resolve",
            // El sorteo rápido de la web pública: hasta 30 y 20, uno por IP cada 24 horas.
            "v{version:apiVersion}/quick-raffle/",
            "v{version:apiVersion}/quick-raffle/status",
            // Los repartos públicos: el identificador al azar del enlace es la credencial; vencen a las 24 horas.
            "v{version:apiVersion}/quick-split/",
            "v{version:apiVersion}/quick-split/{id}",
            // El portal del proveedor: el enlace con su token es la credencial (con límite por IP).
            "v{version:apiVersion}/vendor-portal/{token}/",
            "v{version:apiVersion}/vendor-portal/{token}/documents",
            "v{version:apiVersion}/vendor-portal/{token}/documents/{documentId:guid}",
            "v{version:apiVersion}/vendor-portal/{token}/files/{fileId:guid}",
            "v{version:apiVersion}/vendor-portal/{token}/staff",
            "v{version:apiVersion}/vendor-portal/{token}/staff/{staffId:guid}/photo",
        ]);
    }

    /// <summary>Lista los endpoints registrados que llevan <c>AllowAnonymous</c>.</summary>
    private IEnumerable<RouteEndpoint> AnonymousEndpoints() =>
        _factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Where(endpoint => endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null);
}
