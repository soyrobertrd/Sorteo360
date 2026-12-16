using System.Security.Cryptography;
using System.Text;

namespace Sorteo360.Events.Core.Raffles;

public sealed record PoolFingerprintResult(
    Guid EventId,
    int ParticipantCount,
    int TotalTickets,
    string Sha256);

/// <summary>Huella criptográfica SHA-256 del bombo y código de verificación pública (May–Jun 2027).</summary>
public static class RaffleFingerprint
{
    public static PoolFingerprintResult Compute(Guid eventId, IReadOnlyList<RaffleParticipant> participants) =>
        Compute(eventId, participants.Select(p => (p.Id, p.FullName, p.Tickets)).ToList());

    public static PoolFingerprintResult Compute(Guid eventId, IReadOnlyList<(Guid Id, string FullName, int Tickets)> participants)
    {
        var sb = new StringBuilder();
        sb.Append(eventId.ToString("N")).Append('\n');

        var ordered = participants
            .OrderBy(p => p.Id)
            .ToList();

        var totalTickets = 0;
        foreach (var p in ordered)
        {
            var tickets = Math.Max(1, p.Tickets);
            totalTickets += tickets;
            sb.Append(p.Id.ToString("N"))
              .Append('|')
              .Append(p.FullName.Trim())
              .Append('|')
              .Append(tickets)
              .Append('\n');
        }

        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(sb.ToString()));
        return new PoolFingerprintResult(
            EventId: eventId,
            ParticipantCount: ordered.Count,
            TotalTickets: totalTickets,
            Sha256: Convert.ToHexStringLower(hash));
    }

    public static string VerificationCodeOf(Guid drawId, Guid eventId, DateTimeOffset drawnAt)
    {
        var payload = $"{drawId:N}|{eventId:N}|{drawnAt.ToUnixTimeSeconds()}";
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(payload));
        var hex = Convert.ToHexString(hash);
        return $"S360-{hex[..4]}-{hex[4..8]}";
    }
}
