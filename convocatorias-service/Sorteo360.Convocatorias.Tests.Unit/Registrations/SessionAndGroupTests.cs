using Sorteo360.Convocatorias.Core.Errors;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Convocatorias.Core.Sessions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Convocatorias.Tests.Unit.Registrations;

public sealed class SessionAndGroupTests
{
    [Theory]
    [InlineData("public", true)]
    [InlineData("registered_only", true)]
    [InlineData("checked_in_only", true)]
    [InlineData("vip_only", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void SessionAccessMode_IsValid_ReturnsExpected(string? mode, bool expected)
    {
        Assert.Equal(expected, SessionAccessMode.IsValid(mode));
    }

    [Fact]
    public void SessionAvailability_UnlimitedCapacity_IsNeverFull()
    {
        var session = new SessionAvailability
        {
            SessionId = "keynote",
            Name = "Keynote Principal",
            Capacity = null,
            AccessMode = SessionAccessMode.Public,
            ReservedCount = 500,
        };

        Assert.Null(session.RemainingCapacity);
        Assert.False(session.IsFull);
    }

    [Fact]
    public void SessionAvailability_LimitedCapacity_ComputesRemainingAndFull()
    {
        var open = new SessionAvailability
        {
            SessionId = "workshop-1",
            Name = "Taller 1",
            Capacity = 10,
            AccessMode = SessionAccessMode.RegisteredOnly,
            ReservedCount = 7,
        };
        Assert.Equal(3, open.RemainingCapacity);
        Assert.False(open.IsFull);

        var full = open with { ReservedCount = 10 };
        Assert.Equal(0, full.RemainingCapacity);
        Assert.True(full.IsFull);
    }

    [Fact]
    public void SessionAndGroupErrors_HaveExpectedCodesAndKinds()
    {
        var reqReg = new SessionRequiresRegistrationError("s1");
        Assert.Equal("SESSION_REQUIRES_REGISTRATION", reqReg.Code);
        Assert.Equal(ErrorKind.Forbidden, reqReg.Kind);

        var reqCheckIn = new SessionRequiresCheckInError("s1");
        Assert.Equal("SESSION_REQUIRES_CHECKIN", reqCheckIn.Code);
        Assert.Equal(ErrorKind.Forbidden, reqCheckIn.Kind);

        var cap = new SessionCapacityReachedError("s1");
        Assert.Equal("SESSION_CAPACITY_REACHED", cap.Code);
        Assert.Equal(ErrorKind.Conflict, cap.Kind);

        var notFound = new SessionNotFoundError("s1");
        Assert.Equal("SESSION_NOT_FOUND", notFound.Code);
        Assert.Equal(ErrorKind.NotFound, notFound.Kind);

        var dup = new GroupRegistrationDuplicateEmailError("a@b.com");
        Assert.Equal("GROUP_REGISTRATION_DUPLICATE_EMAIL", dup.Code);
        Assert.Equal(ErrorKind.Conflict, dup.Kind);
    }

    [Fact]
    public void GroupRegistrationValidator_AcceptsValidLeaderAndMembers()
    {
        var leader = new GroupMemberInput
        {
            FirstName = "Ana",
            LastName = "Pérez",
            Email = "ana@example.com",
        };
        var members = new[]
        {
            new GroupMemberInput { FirstName = "Luis", LastName = "Gómez", Email = "luis@example.com" },
            new GroupMemberInput { FirstName = "María", LastName = "Díaz", Email = "maria@example.com" },
        };

        Assert.Null(GroupRegistrationValidator.Validate(leader, members));
    }

    [Fact]
    public void GroupRegistrationValidator_RejectsEmptyMembers()
    {
        var leader = new GroupMemberInput
        {
            FirstName = "Ana",
            LastName = "Pérez",
            Email = "ana@example.com",
        };

        Assert.NotNull(GroupRegistrationValidator.Validate(leader, []));
    }

    [Fact]
    public void GroupRegistrationValidator_RejectsMoreThanMaxMembers()
    {
        var leader = new GroupMemberInput
        {
            FirstName = "Ana",
            LastName = "Pérez",
            Email = "leader@example.com",
        };
        var members = Enumerable.Range(1, 51)
            .Select(i => new GroupMemberInput
            {
                FirstName = $"M{i}",
                LastName = "Test",
                Email = $"m{i}@example.com",
            })
            .ToList();

        var err = GroupRegistrationValidator.Validate(leader, members);
        Assert.NotNull(err);
        Assert.Contains("50", err);
    }

    [Fact]
    public void GroupRegistrationValidator_RejectsDuplicateEmailInBatch()
    {
        var leader = new GroupMemberInput
        {
            FirstName = "Ana",
            LastName = "Pérez",
            Email = "ana@example.com",
        };
        var members = new[]
        {
            new GroupMemberInput { FirstName = "Ana2", LastName = "Pérez", Email = "ANA@example.com" },
        };

        var err = GroupRegistrationValidator.Validate(leader, members);
        Assert.NotNull(err);
        Assert.Contains("Duplicate", err);
    }
}
