using System.Net;
using System.Net.Http.Json;
using Shouldly;
using Sorteo360.Events.Core.DemoRequests;
using Sorteo360.Events.Tests.Integration.Infrastructure;

namespace Sorteo360.Events.Tests.Integration.Security;

/// <summary>Cada superficie anónima tiene su propio cupo por IP (<c>PublicRateLimits</c>).</summary>
public sealed class PublicRateLimitTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;

    public PublicRateLimitTests(EventsApiDbFactory factory)
    {
        _client = factory.CreateClient();
        _client.DefaultRequestHeaders.Add(TestAuthHandler.AnonymousHeader, "true");
    }

    [Fact]
    public async Task VendorPortalReads_DoNotRunOut_NorSpendTheDemoFormBudget()
    {
        // 25 lecturas: la ficha y las fotos de un proveedor con dos docenas de personas.
        for (var i = 0; i < 25; i++)
            (await _client.GetAsync($"v1/vendor-portal/no-existe/files/{Guid.NewGuid()}")).StatusCode.ShouldBe(HttpStatusCode.NotFound);

        var demo = new DemoRequestInput("Ana", "Caribe", "ana@ejemplo.com", null, null, null, null, null, null);
        for (var i = 0; i < 10; i++)
            (await _client.PostAsJsonAsync("v1/demo-requests", demo)).StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var rejected = await _client.PostAsJsonAsync("v1/demo-requests", demo);

        rejected.StatusCode.ShouldBe(HttpStatusCode.TooManyRequests);
        rejected.Headers.RetryAfter.ShouldNotBeNull();
        (await rejected.Content.ReadAsStringAsync()).ShouldContain("RATE_LIMITED");
    }
}
