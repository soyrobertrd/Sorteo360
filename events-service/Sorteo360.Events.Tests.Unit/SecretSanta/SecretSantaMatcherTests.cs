using Shouldly;
using Sorteo360.Events.Core.SecretSanta;

namespace Sorteo360.Events.Tests.Unit.SecretSanta;

public sealed class SecretSantaMatcherTests
{
    [Fact]
    public void Match_RespectsExclusionsAndPreservesWishlist()
    {
        var participants = new[]
        {
            new SecretSantaParticipant("Ana", "ana@ejemplo.com", "Libro de cocina"),
            new SecretSantaParticipant("Luis", "luis@ejemplo.com", "Café dominicano"),
            new SecretSantaParticipant("María", "maria@ejemplo.com", "Audífonos"),
        };

        var exclusions = new[]
        {
            new SecretSantaExclusion("Ana", "Luis"),
        };

        var result = SecretSantaMatcher.Match(participants, exclusions);
        result.IsSuccess.ShouldBeTrue();
        result.Value.Count.ShouldBe(3);

        var ana = result.Value.Single(a => a.GiverName == "Ana");
        ana.ReceiverName.ShouldBe("María");
        ana.ReceiverWishlist.ShouldBe("Audífonos");
        ana.Token.ShouldNotBeNullOrWhiteSpace();

        result.Value.All(a => a.GiverName != a.ReceiverName).ShouldBeTrue();
        result.Value.Select(a => a.ReceiverName).Distinct().Count().ShouldBe(3);
    }

    [Fact]
    public void Match_ReturnsConflict_WhenExclusionsMakeAssignmentImpossible()
    {
        var participants = new[]
        {
            new SecretSantaParticipant("Ana"),
            new SecretSantaParticipant("Luis"),
        };

        var exclusions = new[]
        {
            new SecretSantaExclusion("Ana", "Luis"),
        };

        var result = SecretSantaMatcher.Match(participants, exclusions);
        result.IsFailure.ShouldBeTrue();
        result.Error.Code.ShouldBe("SECRET_SANTA_NO_VALID_ASSIGNMENT");
    }
}
