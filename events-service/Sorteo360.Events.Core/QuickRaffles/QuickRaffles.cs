using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.QuickRaffles;

/// <summary>
/// El sorteo rápido de la web pública: sin cuenta, hasta 30 participantes y 20 premios, y uno cada
/// 24 horas por IP. Es el gancho gratuito del producto; no toca eventos, padrones ni actas.
/// </summary>
public static class QuickRaffleLimits
{
    public const int MaxParticipants = 30;
    public const int MaxPrizes = 20;
    public const int MaxTextLength = 80;
    public static readonly TimeSpan Window = TimeSpan.FromHours(24);

    /// <summary>
    /// A quién se le cuenta el cupo. En IPv6 una conexión recibe un /64 entero y rota de dirección
    /// sola: se cuenta el prefijo, no la dirección.
    /// </summary>
    public static string ClientKey(IPAddress? ip)
    {
        if (ip is null)
            return "unknown";
        if (ip.IsIPv4MappedToIPv6)
            return ip.MapToIPv4().ToString();
        if (ip.AddressFamily != AddressFamily.InterNetworkV6)
            return ip.ToString();
        var bytes = ip.GetAddressBytes();
        Array.Clear(bytes, 8, 8);
        return new IPAddress(bytes) + "/64";
    }
}

/// <summary>Lo que manda la página. <c>Website</c> es una trampa para bots: una persona no lo ve.</summary>
public sealed record QuickRaffleInput(IReadOnlyList<string>? Participants, IReadOnlyList<string>? Prizes, string? Website);

public sealed record QuickRaffleWinner(string Prize, string Winner);

public sealed record QuickRaffleResult(IReadOnlyList<QuickRaffleWinner> Winners, DateTimeOffset NextAvailableAt);

public sealed record QuickRaffleStatus(bool Available, DateTimeOffset? NextAvailableAt);

public static class QuickRaffleErrors
{
    public static BaseError Invalid(string message) => new(message, "QUICK_RAFFLE_INVALID", ErrorKind.Invalid);

    public static BaseError Locked() => new(
        "Esta conexión ya hizo un sorteo en las últimas 24 horas. Vuelve mañana o pide una demo para sortear sin límite.",
        "QUICK_RAFFLE_LOCKED",
        ErrorKind.Conflict);
}

public interface IQuickRaffleUsageRepository
{
    /// <summary>Reserva el sorteo del día de esa IP, de un golpe. <c>false</c> si ya lo usó dentro de la ventana.</summary>
    Task<Result<bool, BaseError>> TryClaimAsync(string ipHash, DateTimeOffset now, TimeSpan window, CancellationToken ct);

    Task<Result<DateTimeOffset?, BaseError>> LastUseAsync(string ipHash, CancellationToken ct);
}

public sealed class QuickRaffleService
{
    private readonly IQuickRaffleUsageRepository _usage;
    private readonly TimeProvider _clock;

    public QuickRaffleService(IQuickRaffleUsageRepository usage, TimeProvider clock)
    {
        _usage = usage;
        _clock = clock;
    }

    public async Task<Result<QuickRaffleStatus, BaseError>> StatusAsync(string ipHash, CancellationToken ct)
    {
        var last = await _usage.LastUseAsync(ipHash, ct);
        if (last.IsFailure)
            return Result.Failure<QuickRaffleStatus, BaseError>(last.Error);
        var next = last.Value + QuickRaffleLimits.Window;
        return next > _clock.GetUtcNow() ? new QuickRaffleStatus(false, next) : new QuickRaffleStatus(true, null);
    }

    public async Task<Result<QuickRaffleResult, BaseError>> DrawAsync(QuickRaffleInput input, string ipHash, CancellationToken ct)
    {
        // Un bot que llena la trampa recibe un sorteo creíble y no gasta el cupo de nadie.
        var trap = !string.IsNullOrWhiteSpace(input.Website);
        var participants = Clean(input.Participants);
        var prizes = Clean(input.Prizes);
        if (participants.Count is < 1 or > QuickRaffleLimits.MaxParticipants)
            return Fail($"Escribe entre 1 y {QuickRaffleLimits.MaxParticipants} participantes.");
        if (prizes.Count is < 1 or > QuickRaffleLimits.MaxPrizes)
            return Fail($"Escribe entre 1 y {QuickRaffleLimits.MaxPrizes} premios.");
        if (prizes.Count > participants.Count)
            return Fail("No puede haber más premios que participantes.");
        if (participants.Concat(prizes).Any(t => t.Length > QuickRaffleLimits.MaxTextLength))
            return Fail($"Cada nombre o premio admite hasta {QuickRaffleLimits.MaxTextLength} caracteres.");

        if (participants.Distinct(StringComparer.OrdinalIgnoreCase).Count() != participants.Count)
            return Fail("Hay nombres repetidos: agrega un apellido o una inicial para distinguirlos.");

        var now = _clock.GetUtcNow();
        if (!trap)
        {
            var claimed = await _usage.TryClaimAsync(ipHash, now, QuickRaffleLimits.Window, ct);
            if (claimed.IsFailure)
                return Result.Failure<QuickRaffleResult, BaseError>(claimed.Error);
            if (!claimed.Value)
                return Result.Failure<QuickRaffleResult, BaseError>(QuickRaffleErrors.Locked());
        }

        // Fisher-Yates con el generador criptográfico: ningún participante tiene ventaja.
        for (var i = participants.Count - 1; i > 0; i--)
        {
            var j = RandomNumberGenerator.GetInt32(i + 1);
            (participants[i], participants[j]) = (participants[j], participants[i]);
        }
        var winners = prizes.Select((prize, i) => new QuickRaffleWinner(prize, participants[i])).ToList();
        return new QuickRaffleResult(winners, now + QuickRaffleLimits.Window);
    }

    private static Result<QuickRaffleResult, BaseError> Fail(string message) =>
        Result.Failure<QuickRaffleResult, BaseError>(QuickRaffleErrors.Invalid(message));

    private static List<string> Clean(IReadOnlyList<string>? items) =>
        (items ?? []).Select(s => s?.Trim() ?? string.Empty).Where(s => s.Length > 0).ToList();
}
