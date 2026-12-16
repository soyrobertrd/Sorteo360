using System.Security.Cryptography;
using System.Text;
using CSharpFunctionalExtensions;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Core.Modalities;

// 9. Sorteo post-encuesta (Feedback / NPS Survey-to-Win) — Ampliado con pregunta configurable, promedio y comentarios
public sealed record NpsSurveySubmission(string FullName, string Email, int Score, string? Comment, DateTimeOffset SubmittedAt);
public sealed record NpsRecentComment(string Author, int Score, string Comment, DateTimeOffset SubmittedAt);
public sealed record NpsSummary(
    string QuestionPrompt,
    int TotalResponses,
    int Promoters,
    int Passives,
    int Detractors,
    int NpsScore,
    double AverageScore,
    IReadOnlyList<NpsRecentComment> RecentComments);

public sealed class SurveyToWinTracker
{
    private readonly Dictionary<string, NpsSurveySubmission> _responses = new(StringComparer.OrdinalIgnoreCase);
    public string QuestionPrompt { get; set; } = "¿Qué tan probable es que nos recomiendes a un amigo o colega?";

    /// <summary>Lo que se guarda para sobrevivir a un reinicio.</summary>
    public sealed record State(string QuestionPrompt, List<NpsSurveySubmission> Responses);

    public State Snapshot() => new(QuestionPrompt, [.. _responses.Values]);

    public static SurveyToWinTracker Restore(State state)
    {
        var tracker = new SurveyToWinTracker { QuestionPrompt = state.QuestionPrompt };
        foreach (var response in state.Responses)
            tracker._responses[response.Email] = response;
        return tracker;
    }

    public UnitResult<BaseError> Submit(string fullName, string email, int score, string? comment, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(fullName) || string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
            return UnitResult.Failure(new BaseError("Nombre y correo válido son obligatorios.", "SURVEY_INVALID_PERSON", ErrorKind.Invalid));
        if (score is < 0 or > 10)
            return UnitResult.Failure(new BaseError("La puntuación NPS debe estar entre 0 y 10.", "SURVEY_INVALID_SCORE", ErrorKind.Invalid));

        var key = email.Trim().ToLowerInvariant();
        if (_responses.ContainsKey(key))
            return UnitResult.Failure(new BaseError("Ya registramos tu encuesta para este sorteo.", "SURVEY_ALREADY_SUBMITTED", ErrorKind.Conflict));

        _responses[key] = new NpsSurveySubmission(fullName.Trim(), key, score, comment?.Trim(), now);
        return UnitResult.Success<BaseError>();
    }

    public NpsSummary Summary()
    {
        var total = _responses.Count;
        if (total == 0)
            return new NpsSummary(QuestionPrompt, 0, 0, 0, 0, 0, 0, []);

        var promoters = _responses.Values.Count(r => r.Score >= 9);
        var detractors = _responses.Values.Count(r => r.Score <= 6);
        var passives = total - promoters - detractors;
        var nps = (int)Math.Round((promoters - detractors) * 100.0 / total);
        var avg = Math.Round(_responses.Values.Average(r => r.Score), 2);
        var recent = _responses.Values
            .Where(r => !string.IsNullOrWhiteSpace(r.Comment))
            .OrderByDescending(r => r.SubmittedAt)
            .Take(10)
            .Select(r => new NpsRecentComment(r.FullName, r.Score, r.Comment!, r.SubmittedAt))
            .ToList();

        return new NpsSummary(QuestionPrompt, total, promoters, passives, detractors, nps, avg, recent);
    }
}

// 10. Quiniela / Predicción deportiva o de eventos — Ampliada con partidos abiertos, cierre por hora y pronósticos públicos
public sealed record PickEmMatchSpec(
    string Id,
    string Label,
    IReadOnlyList<string> Options,
    int Points = 1,
    DateTimeOffset? ClosesAt = null);

public sealed record PickEmFixture(string Id, string WinningOutcome, int Points = 1);
public sealed record PickEmPrediction(string FullName, string? Email, IReadOnlyDictionary<string, string> Picks);
public sealed record PickEmResult(PickEmPrediction Prediction, int CorrectPicks, int TotalScore, int TicketsEarned);

public static class PickEmEvaluator
{
    public static IReadOnlyList<PickEmResult> Grade(
        IReadOnlyList<PickEmFixture> fixtures,
        IReadOnlyList<PickEmPrediction> predictions,
        int minScore = 1)
    {
        var results = new List<PickEmResult>();
        foreach (var pred in predictions.Where(p => !string.IsNullOrWhiteSpace(p.FullName)))
        {
            var correct = 0;
            var score = 0;
            foreach (var f in fixtures)
            {
                if (pred.Picks.TryGetValue(f.Id, out var pick)
                    && string.Equals(pick?.Trim(), f.WinningOutcome.Trim(), StringComparison.OrdinalIgnoreCase))
                {
                    correct++;
                    score += Math.Max(1, f.Points);
                }
            }

            if (score >= Math.Max(1, minScore))
                results.Add(new PickEmResult(pred, correct, score, Math.Clamp(score, 1, 25)));
        }

        return results.OrderByDescending(r => r.TotalScore).ToList();
    }
}

// 11. Sorteo geolocalizado — Ampliado con nombre de recinto e información pública segura
public sealed record GeofenceConfig(double Latitude, double Longitude, double RadiusMeters, byte[] Secret, string? VenueName = null);

public static class GeofenceCheckInGuard
{
    private const double EarthRadiusMeters = 6_371_000.0;

    public static double DistanceMeters(double lat1, double lon1, double lat2, double lon2)
    {
        static double ToRad(double deg) => deg * Math.PI / 180.0;
        var dLat = ToRad(lat2 - lat1);
        var dLon = ToRad(lon2 - lon1);
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2)
              + Math.Cos(ToRad(lat1)) * Math.Cos(ToRad(lat2)) * Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        return 2 * EarthRadiusMeters * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
    }

    public static string RotatingToken(Guid eventId, byte[] secret, DateTimeOffset at, long windowOffset = 0)
    {
        var bucket = at.ToUnixTimeSeconds() / 30 + windowOffset;
        var msg = Encoding.UTF8.GetBytes($"{eventId:N}:{bucket}");
        var mac = HMACSHA256.HashData(secret, msg);
        return Convert.ToHexStringLower(mac)[..16];
    }

    public static UnitResult<BaseError> VerifyCheckIn(
        Guid eventId,
        GeofenceConfig config,
        double callerLat,
        double callerLon,
        string? token,
        DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(token))
            return UnitResult.Failure(new BaseError("Falta el código QR dinámico de pantalla.", "GEOFENCE_TOKEN_MISSING", ErrorKind.Invalid));

        var cleanToken = token.Trim().ToLowerInvariant();
        var current = RotatingToken(eventId, config.Secret, now, 0);
        var previous = RotatingToken(eventId, config.Secret, now, -1);

        if (!CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(cleanToken.PadRight(16)), Encoding.ASCII.GetBytes(current))
            && !CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(cleanToken.PadRight(16)), Encoding.ASCII.GetBytes(previous)))
        {
            return UnitResult.Failure(new BaseError("El código QR ya venció. Escanea de nuevo la pantalla en vivo.", "GEOFENCE_TOKEN_EXPIRED", ErrorKind.Conflict));
        }

        var distance = DistanceMeters(config.Latitude, config.Longitude, callerLat, callerLon);
        if (distance > config.RadiusMeters)
        {
            return UnitResult.Failure(new BaseError(
                $"Estás fuera del perímetro del evento ({Math.Round(distance)} m > {Math.Round(config.RadiusMeters)} m).",
                "GEOFENCE_OUTSIDE_RADIUS",
                ErrorKind.Forbidden));
        }

        return UnitResult.Success<BaseError>();
    }
}
