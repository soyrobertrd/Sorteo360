using System.Security.Cryptography;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.SecretSanta;

public sealed record SecretSantaParticipant(
    string Name,
    string? Email = null,
    string? Wishlist = null);

public sealed record SecretSantaExclusion(
    string GiverName,
    string ForbiddenReceiverName);

public sealed record SecretSantaAssignment(
    string Token,
    string GiverName,
    string? GiverEmail,
    string ReceiverName,
    string? ReceiverWishlist);

/// <summary>Emparejamiento criptográfico de Angelito con exclusiones y lista de deseos (S15).</summary>
public static class SecretSantaMatcher
{
    public static Result<IReadOnlyList<SecretSantaAssignment>, BaseError> Match(
        IReadOnlyList<SecretSantaParticipant> participants,
        IReadOnlyList<SecretSantaExclusion>? exclusions = null)
    {
        if (participants is null || participants.Count < 2)
        {
            return Result.Failure<IReadOnlyList<SecretSantaAssignment>, BaseError>(new BaseError(
                "Se necesitan al menos 2 participantes para el angelito.",
                "SECRET_SANTA_TOO_FEW_PARTICIPANTS",
                ErrorKind.Invalid));
        }

        var cleaned = participants
            .Where(p => !string.IsNullOrWhiteSpace(p.Name))
            .Select(p => p with { Name = p.Name.Trim(), Email = p.Email?.Trim(), Wishlist = p.Wishlist?.Trim() })
            .ToList();

        if (cleaned.Count < 2)
        {
            return Result.Failure<IReadOnlyList<SecretSantaAssignment>, BaseError>(new BaseError(
                "Se necesitan al menos 2 participantes con nombre válido.",
                "SECRET_SANTA_TOO_FEW_PARTICIPANTS",
                ErrorKind.Invalid));
        }

        var uniqueNames = new HashSet<string>(cleaned.Select(p => p.Name), StringComparer.OrdinalIgnoreCase);
        if (uniqueNames.Count != cleaned.Count)
        {
            return Result.Failure<IReadOnlyList<SecretSantaAssignment>, BaseError>(new BaseError(
                "Los nombres de participantes deben ser únicos.",
                "SECRET_SANTA_DUPLICATE_NAME",
                ErrorKind.Invalid));
        }

        var forbidden = new HashSet<(string Giver, string Receiver)>(
            (exclusions ?? []).Select(e => (e.GiverName.Trim().ToLowerInvariant(), e.ForbiddenReceiverName.Trim().ToLowerInvariant())));

        var indices = Enumerable.Range(0, cleaned.Count).ToArray();
        var used = new bool[cleaned.Count];
        var assignment = new int[cleaned.Count];

        // Orden aleatorio criptográfico de candidatos por posición para que el backtracking sea uniforme.
        var candidateOrder = new int[cleaned.Count][];
        for (var i = 0; i < cleaned.Count; i++)
        {
            var copy = (int[])indices.Clone();
            RandomNumberGenerator.Shuffle(copy);
            candidateOrder[i] = copy;
        }

        bool Solve(int pos)
        {
            if (pos == cleaned.Count)
                return true;

            var giverKey = cleaned[pos].Name.ToLowerInvariant();
            foreach (var candidate in candidateOrder[pos])
            {
                if (used[candidate] || candidate == pos)
                    continue;
                if (forbidden.Contains((giverKey, cleaned[candidate].Name.ToLowerInvariant())))
                    continue;

                used[candidate] = true;
                assignment[pos] = candidate;
                if (Solve(pos + 1))
                    return true;
                used[candidate] = false;
            }

            return false;
        }

        if (!Solve(0))
        {
            return Result.Failure<IReadOnlyList<SecretSantaAssignment>, BaseError>(new BaseError(
                "No existe una asignación válida con las exclusiones configuradas.",
                "SECRET_SANTA_NO_VALID_ASSIGNMENT",
                ErrorKind.Conflict));
        }

        var results = new List<SecretSantaAssignment>(cleaned.Count);
        for (var i = 0; i < cleaned.Count; i++)
        {
            var giver = cleaned[i];
            var receiver = cleaned[assignment[i]];
            var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(24))
                .Replace('+', '-')
                .Replace('/', '_')
                .TrimEnd('=');

            results.Add(new SecretSantaAssignment(
                Token: token,
                GiverName: giver.Name,
                GiverEmail: giver.Email,
                ReceiverName: receiver.Name,
                ReceiverWishlist: receiver.Wishlist));
        }

        return Result.Success<IReadOnlyList<SecretSantaAssignment>, BaseError>(results);
    }
}
