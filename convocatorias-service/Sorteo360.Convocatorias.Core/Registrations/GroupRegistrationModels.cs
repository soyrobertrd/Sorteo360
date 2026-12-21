namespace Sorteo360.Convocatorias.Core.Registrations;

/// <summary>
/// Datos de un integrante (o líder) en una inscripción grupal (Fase 2).
/// </summary>
public sealed record GroupMemberInput
{
    public required string FirstName { get; init; }
    public required string LastName { get; init; }
    public required string Email { get; init; }
    public string? Phone { get; init; }
    public string? Company { get; init; }
    public string? JobTitle { get; init; }
    public string? Country { get; init; }
    public string? ParticipantType { get; init; }
}

/// <summary>
/// Resultado individual de cada integrante creado dentro de una inscripción grupal.
/// </summary>
public sealed record GroupRegistrationMemberResult
{
    public Guid RegistrationId { get; init; }
    public bool IsLeader { get; init; }
    public required string FirstName { get; init; }
    public required string LastName { get; init; }
    public required string Email { get; init; }
    public required string Reference { get; init; }
    public required string QrCode { get; init; }
}

/// <summary>
/// Resultado atómico de una inscripción grupal.
/// </summary>
public sealed record GroupRegistrationResult
{
    public Guid GroupId { get; init; }
    public Guid EventId { get; init; }
    public int TotalRegistered { get; init; }
    public required IReadOnlyList<GroupRegistrationMemberResult> Members { get; init; }
}

/// <summary>
/// Validador todo-o-nada para inscripciones grupales (Fase 2).
/// </summary>
public static class GroupRegistrationValidator
{
    public const int MinMembers = 1;
    public const int DefaultMaxMembers = 50;

    public static string? Validate(
        GroupMemberInput? leader,
        IReadOnlyList<GroupMemberInput>? members,
        int maxMembers = DefaultMaxMembers)
    {
        if (leader is null)
            return "Leader information is required.";

        var leaderError = ValidatePerson(leader, "leader");
        if (leaderError is not null)
            return leaderError;

        if (members is null || members.Count < MinMembers)
            return $"At least {MinMembers} group member is required.";

        if (members.Count > maxMembers)
            return $"Group cannot exceed {maxMembers} members.";

        var seenEmails = new HashSet<string>(StringComparer.Ordinal)
        {
            NormalizeEmail(leader.Email)
        };

        for (var i = 0; i < members.Count; i++)
        {
            var memberError = ValidatePerson(members[i], $"members[{i}]");
            if (memberError is not null)
                return memberError;

            var normalized = NormalizeEmail(members[i].Email);
            if (!seenEmails.Add(normalized))
                return $"Duplicate email '{members[i].Email}' in group registration.";
        }

        return null;
    }

    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    private static string? ValidatePerson(GroupMemberInput person, string label)
    {
        if (string.IsNullOrWhiteSpace(person.FirstName))
            return $"{label}.firstName is required.";
        if (string.IsNullOrWhiteSpace(person.LastName))
            return $"{label}.lastName is required.";
        if (string.IsNullOrWhiteSpace(person.Email) || !person.Email.Contains('@', StringComparison.Ordinal))
            return $"{label}.email must be a valid email address.";
        return null;
    }
}
