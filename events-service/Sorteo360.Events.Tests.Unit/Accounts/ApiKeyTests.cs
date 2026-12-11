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
}
