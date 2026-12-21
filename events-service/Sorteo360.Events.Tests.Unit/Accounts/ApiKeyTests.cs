using Shouldly;
using Sorteo360.Events.Core.Accounts;

namespace Sorteo360.Events.Tests.Unit.Accounts;

public sealed class ApiKeyTests
{
    [Fact]
    public void GeneratedKeyCarriesItsPrefixAndOnlyItMatches()
    {
        var (key, prefix) = ApiKey.Generate();
        var stored = new ApiKey(Guid.NewGuid(), Guid.NewGuid(), "POS", prefix, ApiKey.Hash(key), "x", DateTimeOffset.UnixEpoch, null);

        ApiKey.PrefixOf(key).ShouldBe(prefix);
        stored.Matches(key).ShouldBeTrue();
        stored.Matches(ApiKey.Generate().Key).ShouldBeFalse();
        (stored with { RevokedAt = DateTimeOffset.UnixEpoch }).Matches(key).ShouldBeFalse();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("s360_")]
    [InlineData("s360_0123456789abcdef")]
    [InlineData("0123456789abcdef0123456789abcdef")] // la forma de la clave propia de un evento
    public void WhatIsNotAnAccountKeyHasNoPrefix(string? presented) => ApiKey.PrefixOf(presented).ShouldBeNull();

    [Fact]
    public void ApiKeyWithoutExplicitScopesRetainsFullAccess()
    {
        var (key, prefix) = ApiKey.Generate();
        var legacy = new ApiKey(Guid.NewGuid(), Guid.NewGuid(), "Legacy", prefix, ApiKey.Hash(key), "x", DateTimeOffset.UnixEpoch, null);

        legacy.Scopes.ShouldBeNull();
        legacy.HasScope("attendees:write").ShouldBeTrue();
        legacy.HasScope("checkpoints:write").ShouldBeTrue();
        legacy.HasScope("webhooks:write").ShouldBeTrue();
    }

    [Fact]
    public void ApiKeyWithScopesOnlyAuthorizesMatchingScopes()
    {
        var (key, prefix) = ApiKey.Generate();
        var scoped = new ApiKey(
            Guid.NewGuid(), Guid.NewGuid(), "Scanner", prefix, ApiKey.Hash(key), "x", DateTimeOffset.UnixEpoch, null,
            Scopes: [ApiKeyScopes.AttendeesAll, ApiKeyScopes.CheckpointsAll]);

        scoped.HasScope("attendees:read").ShouldBeTrue();
        scoped.HasScope("attendees:*").ShouldBeTrue();
        scoped.HasScope("checkpoints:write").ShouldBeTrue();
        scoped.HasScope("webhooks:write").ShouldBeFalse();
    }

    [Fact]
    public void NormalizeScopesTrimsDeduplicatesAndRejectsInvalid()
    {
        var ok = ApiKeyScopes.Normalize([" Attendees:* ", "attendees:*", "WEBHOOKS:*"]);
        ok.IsSuccess.ShouldBeTrue();
        ok.Value.ShouldBe([ApiKeyScopes.AttendeesAll, ApiKeyScopes.WebhooksAll]);

        ApiKeyScopes.Normalize(null).Value.ShouldBeNull();
        ApiKeyScopes.Normalize([]).Value.ShouldBeNull();

        var bad = ApiKeyScopes.Normalize(["attendees:*", "admin:*"]);
        bad.IsFailure.ShouldBeTrue();
        bad.Error.Code.ShouldBe("INVALID_API_KEY_SCOPE");
    }

    [Fact]
    public void WebhookEnvelopeIsIdempotentAndFilterableByEventAndType()
    {
        var eventA = Guid.NewGuid();
        var eventB = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        var first = WebhookEventEnvelope.Create(eventA, WebhookEventTypes.CheckIn, "emp-1", now, new { code = "emp-1" });
        var duplicate = WebhookEventEnvelope.Create(eventA, "CHECK_IN", "emp-1", now, new { code = "emp-1" });
        var checkout = WebhookEventEnvelope.Create(eventA, WebhookEventTypes.CheckOut, "emp-1", now, new { code = "emp-1" });
        var otherEvent = WebhookEventEnvelope.Create(eventB, WebhookEventTypes.AttendeeCreated, "emp-2", now, new { code = "emp-2" });

        first.IdempotencyKey.ShouldBe(duplicate.IdempotencyKey);
        first.IdempotencyKey.ShouldNotBe(checkout.IdempotencyKey);

        var filterByEventAndType = new WebhookEventFilter(eventA, [WebhookEventTypes.CheckIn]);
        filterByEventAndType.Matches(first).ShouldBeTrue();
        filterByEventAndType.Matches(checkout).ShouldBeFalse();
        filterByEventAndType.Matches(otherEvent).ShouldBeFalse();

        new WebhookEventFilter().Matches(otherEvent).ShouldBeTrue();
        Should.Throw<ArgumentException>(() =>
            WebhookEventEnvelope.Create(eventA, "unknown_event", "emp-1", now, new { }));
    }
}
