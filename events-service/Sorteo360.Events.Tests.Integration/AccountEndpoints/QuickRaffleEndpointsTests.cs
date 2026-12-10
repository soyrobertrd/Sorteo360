using System.Net;
using System.Net.Http.Json;
using Shouldly;
using Sorteo360.Events.Core.QuickRaffles;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.Auth;

namespace Sorteo360.Events.Tests.Integration.AccountEndpoints;

/// <summary>El sorteo rápido público: el primero de la IP sortea, el segundo del mismo día es un 409 con su código.</summary>
public sealed class QuickRaffleEndpointsTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;

    public QuickRaffleEndpointsTests(EventsApiDbFactory factory) => _client = factory.CreateClient();

    private Task<HttpResponseMessage> Send(HttpMethod method, string url, object? body = null)
    {
        var req = new HttpRequestMessage(method, url) { Content = body is null ? null : JsonContent.Create(body) };
        req.Headers.Add(TestAuthHandler.AnonymousHeader, "true");
        return _client.SendAsync(req);
    }

    [Fact]
    public async Task Draw_WorksOnceAndThenLocksTheIpForADay()
    {
        var input = new QuickRaffleInput(["Ana", "Luis", "Marta"], ["Premio 1", "Premio 2"], null);

        var first = await Send(HttpMethod.Post, "v1/quick-raffle", input);
        first.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await first.Content.ReadFromJsonAsync<QuickRaffleResult>())!.Winners.Count.ShouldBe(2);

        var second = await Send(HttpMethod.Post, "v1/quick-raffle", input);
        second.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await second.Content.ReadAsStringAsync()).ShouldContain("QUICK_RAFFLE_LOCKED");

        var status = await (await Send(HttpMethod.Get, "v1/quick-raffle/status")).Content.ReadFromJsonAsync<QuickRaffleStatus>();
        status!.Available.ShouldBeFalse();
        status.NextAvailableAt.ShouldNotBeNull();
    }

    [Fact]
    public async Task Split_SavesTheResultBehindItsLinkAndLocksThatModeOnly()
    {
        var input = new QuickSplitInput(QuickSplitModes.SecretFriend, ["Ana", "Luis", "Marta"], null, null, null);

        var first = await Send(HttpMethod.Post, "v1/quick-split", input);
        first.StatusCode.ShouldBe(HttpStatusCode.OK);
        var view = (await first.Content.ReadFromJsonAsync<QuickSplitView>())!;

        var link = await Send(HttpMethod.Get, $"v1/quick-split/{view.Groups[0].Items[0]}");
        var pair = (await link.Content.ReadFromJsonAsync<QuickSplitView>())!.Groups.ShouldHaveSingleItem();
        pair.Name.ShouldBe("Ana");
        pair.Items[0].ShouldNotBe("Ana");

        var second = await Send(HttpMethod.Post, "v1/quick-split", input);
        second.StatusCode.ShouldBe(HttpStatusCode.Conflict);

        var turns = await Send(HttpMethod.Post, "v1/quick-split", input with { Mode = QuickSplitModes.Turns });
        turns.StatusCode.ShouldBe(HttpStatusCode.OK);

        (await Send(HttpMethod.Get, "v1/quick-split/NOEXISTE")).StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }
}
