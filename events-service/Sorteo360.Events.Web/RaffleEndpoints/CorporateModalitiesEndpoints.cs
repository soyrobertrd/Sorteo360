using System.Collections.Concurrent;
using CSharpFunctionalExtensions;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class CorporateModalitiesEndpoints : IEndpoint
{
    public sealed record ImportTenureKpiRequest(
        IReadOnlyList<TenureKpiEntry> Employees,
        IReadOnlyList<TenureTier>? CustomTiers = null,
        int ComplianceBonusTickets = 1,
        bool PreviewOnly = false,
        bool ReplaceExisting = false);

    public sealed record ConfigurePassportRequest(
        IReadOnlyList<string>? StationIds,
        int MinStationsRequired,
        IReadOnlyList<PassportStation>? Stations = null);

    public sealed record ScanPassportRequest(string FullName, string Email, string StationId);
    public sealed record DrawPerksRequest(IReadOnlyList<PerkDefinition> Perks, IReadOnlyList<PerkApplicant> Applicants);
    public sealed record ImportSpeedTriviaRequest(IReadOnlyList<SpeedTriviaQuestion> Questions, IReadOnlyList<SpeedTriviaPlayer> Players, int MinCorrect = 1);
    public sealed record ConfigureLiveTriviaRequest(string Title, IReadOnlyList<SpeedTriviaQuestion> Questions);
    public sealed record SubmitLiveTriviaPlayerRequest(string FullName, string Email, IReadOnlyList<SpeedTriviaAnswer> Answers);

    private sealed class LiveTriviaRoom(string title, IReadOnlyList<SpeedTriviaQuestion> questions)
    {
        public string Title { get; } = title;
        public IReadOnlyList<SpeedTriviaQuestion> Questions { get; } = questions;
        public ConcurrentDictionary<string, SpeedTriviaPlayer> Submissions { get; } = new(StringComparer.OrdinalIgnoreCase);
    }

    private static readonly ModalityMap<BoothPassportTracker, BoothPassportTracker.State> Passports =
        new("passport", t => t.Snapshot(), BoothPassportTracker.Restore);
    private static readonly ModalityMap<IReadOnlyList<PerkWinner>, List<PerkWinner>> LastPerksDraws =
        new("perks", w => [.. w], w => w);
    private sealed record LiveTriviaState(
        string Title, List<SpeedTriviaQuestion> Questions, Dictionary<string, SpeedTriviaPlayer> Submissions)
    {
        public static LiveTriviaState From(LiveTriviaRoom room) =>
            new(room.Title, [.. room.Questions], new Dictionary<string, SpeedTriviaPlayer>(room.Submissions));

        public static LiveTriviaRoom ToRoom(LiveTriviaState state)
        {
            var room = new LiveTriviaRoom(state.Title, state.Questions);
            foreach (var (key, player) in state.Submissions)
                room.Submissions[key] = player;
            return room;
        }
    }

    private static readonly ModalityMap<LiveTriviaRoom, LiveTriviaState> LiveTrivias =
        new("live-trivia", LiveTriviaState.From, LiveTriviaState.ToRoom);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/modalities/tenure-kpi", HandleTenureKpiAsync)
            .WithSummary("Sortea con peso por antigüedad y cumplimiento de metas.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/passport", HandleConfigurePassport)
            .WithSummary("Configura el pasaporte de estaciones.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/public/events/{eventId:guid}/passport", HandleGetPassportPublic)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("El pasaporte de estaciones visible al público.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/passport/scan", HandleScanPassportAsync)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("Sella una estación en el pasaporte de una persona.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/perks/draw", HandleDrawPerks)
            .WithSummary("Sortea beneficios entre los participantes.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/perks/history", HandleGetPerksHistory)
            .WithSummary("Historial de beneficios sorteados.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/modalities/speed-trivia", HandleSpeedTriviaAsync)
            .WithSummary("Sortea por rapidez de respuesta en una trivia.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/speed-trivia/live", HandleConfigureLiveTrivia)
            .WithSummary("Configura la trivia en vivo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/public/events/{eventId:guid}/speed-trivia/live", HandleGetLiveTriviaPublic)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("La pregunta de la trivia en vivo, para el público.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/speed-trivia/answer", HandleSubmitLiveTriviaPublicAsync)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("Envía una respuesta de la trivia en vivo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");
    }

    private static async Task<IResult> HandleTenureKpiAsync(
        Guid eventId,
        [FromBody] ImportTenureKpiRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var validEmployees = (request.Employees ?? []).Where(e => !string.IsNullOrWhiteSpace(e.FullName)).ToList();
        var breakdown = validEmployees
            .Select(e => (Entry: e, Eval: TenureKpiCalculator.Evaluate(e, request.CustomTiers, request.ComplianceBonusTickets)))
            .ToList();

        if (request.PreviewOnly)
        {
            return Results.Ok(new
            {
                PreviewOnly = true,
                EmployeesCount = breakdown.Count,
                TotalTickets = breakdown.Sum(x => x.Eval.FinalTickets),
                Breakdown = breakdown.Select(x => x.Eval),
            });
        }

        var inputs = breakdown
            .Select(x => new RaffleParticipantInput(
                FullName: x.Entry.FullName.Trim(),
                Email: x.Entry.Email?.Trim().ToLowerInvariant(),
                Phone: null,
                Company: null,
                Department: x.Entry.Department?.Trim(),
                Location: $"{x.Entry.YearsOfService:0.#}y",
                EmployeeCode: x.Entry.EmployeeCode?.Trim(),
                Tickets: x.Eval.FinalTickets))
            .ToList();

        var import = await participants.ImportAsync(eventId, inputs, request.ReplaceExisting, true, "tenure_kpi", clock.GetUtcNow(), cancellationToken);
        return import.IsFailure
            ? import.Error.ToProblem()
            : Results.Ok(new
            {
                PreviewOnly = false,
                import.Value.Imported,
                import.Value.Updated,
                TotalTickets = breakdown.Sum(x => x.Eval.FinalTickets),
                Breakdown = breakdown.Select(x => x.Eval),
            });
    }

    private static IResult HandleConfigurePassport(Guid eventId, [FromBody] ConfigurePassportRequest request)
    {
        var tracker = request.Stations is { Count: > 0 }
            ? new BoothPassportTracker(request.Stations, request.MinStationsRequired)
            : new BoothPassportTracker(request.StationIds ?? [], request.MinStationsRequired);
        Passports[eventId] = tracker;
        return Results.Ok(new { EventId = eventId, tracker.MinStationsRequired, Stations = tracker.Stations });
    }

    // El id de un stand es el código que se lee en el stand: hacia fuera solo va su posición.
    private static string PublicStationKey(int index) => $"p{index + 1}";

    private static IEnumerable<string> PublicStationKeys(PassportProgress progress) =>
        progress.Stations
            .Select((s, i) => (s.Id, Key: PublicStationKey(i)))
            .Where(s => progress.VisitedStationIds.Contains(s.Id, StringComparer.OrdinalIgnoreCase))
            .Select(s => s.Key);

    private static IResult HandleGetPassportPublic(Guid eventId, [FromQuery] string? email)
    {
        if (!Passports.TryGetValue(eventId, out var tracker))
            return new BaseError("El pasaporte de stands no está configurado.", "PASSPORT_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        lock (tracker)
        {
            var progress = tracker.GetProgress(email);
            return Results.Ok(new
            {
                EventId = eventId,
                Stations = progress.Stations.Select((s, i) => new PassportStation(PublicStationKey(i), s.Name)),
                VisitedStationIds = PublicStationKeys(progress),
                progress.VisitedCount,
                progress.MinStationsRequired,
                progress.UnlockedRaffle,
                tracker.TotalParticipants,
                tracker.CompletedParticipants,
            });
        }
    }

    private static async Task<IResult> HandleScanPassportAsync(
        Guid eventId,
        [FromBody] ScanPassportRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (!Passports.TryGetValue(eventId, out var tracker))
            return new BaseError("El pasaporte de stands no está configurado.", "PASSPORT_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        BoothPassportTracker.State before;
        Result<(int VisitedCount, bool UnlockedRaffle), BaseError> scan;
        PassportProgress progress;
        lock (tracker)
        {
            before = tracker.Snapshot();
            scan = tracker.RecordScan(request.Email, request.StationId);
            progress = tracker.GetProgress(request.Email);
        }

        if (scan.IsFailure)
            return scan.Error.ToProblem();

        if (scan.Value.UnlockedRaffle)
        {
            var imported = await participants.ImportAsync(
                eventId,
                [new RaffleParticipantInput(FullName: request.FullName.Trim(), Email: request.Email.Trim().ToLowerInvariant(), Department: "Pasaporte", Tickets: 1)],
                replaceExisting: false,
                markCheckedIn: true,
                source: "passport",
                now: clock.GetUtcNow(),
                cancellationToken: cancellationToken,
                bypassAccountFilter: true, preserveExisting: true);
            if (imported.IsFailure)
            {
                Passports[eventId] = BoothPassportTracker.Restore(before);
                return imported.Error.ToProblem();
            }
        }

        return Results.Ok(new
        {
            scan.Value.VisitedCount,
            tracker.MinStationsRequired,
            scan.Value.UnlockedRaffle,
            VisitedStationIds = PublicStationKeys(progress),
        });
    }

    private static IResult HandleDrawPerks(Guid eventId, [FromBody] DrawPerksRequest request)
    {
        var winners = PerksRaffleEngine.Draw(request.Perks ?? [], request.Applicants ?? []);
        LastPerksDraws[eventId] = winners;
        return Results.Ok(new
        {
            EventId = eventId,
            PrimaryWinnersCount = winners.Count(w => !w.IsAlternate),
            AlternatesCount = winners.Count(w => w.IsAlternate),
            Winners = winners,
        });
    }

    private static IResult HandleGetPerksHistory(Guid eventId)
    {
        var winners = LastPerksDraws.TryGetValue(eventId, out var list) ? list : [];
        return Results.Ok(new { EventId = eventId, Winners = winners });
    }

    private static async Task<IResult> HandleSpeedTriviaAsync(
        Guid eventId,
        [FromBody] ImportSpeedTriviaRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var scored = (request.Players ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p.FullName))
            .Select(p => SpeedTriviaScorer.ScorePlayer(request.Questions ?? [], p))
            .Where(s => s.CorrectCount >= Math.Max(1, request.MinCorrect))
            .OrderByDescending(s => s.Points)
            .ToList();

        var inputs = scored.Select((s, idx) => new RaffleParticipantInput(
            FullName: s.Player.FullName.Trim(),
            Email: s.Player.Email?.Trim().ToLowerInvariant(),
            Phone: null,
            Company: null,
            Department: "SpeedTrivia",
            Location: $"{s.Points}pts",
            EmployeeCode: string.IsNullOrWhiteSpace(s.Player.Email) ? $"kahoot:{idx + 1}" : null,
            Tickets: s.TicketsEarned)).ToList();

        var import = await participants.ImportAsync(eventId, inputs, false, true, "speed_trivia", clock.GetUtcNow(), cancellationToken);
        return import.IsFailure
            ? import.Error.ToProblem()
            : Results.Ok(new
            {
                QualifiedCount = scored.Count,
                import.Value.Imported,
                import.Value.Updated,
                Leaderboard = scored.Take(15).Select(s => new { s.Player.FullName, s.CorrectCount, s.MaxStreak, s.Points, s.TicketsEarned }),
            });
    }

    private static IResult HandleConfigureLiveTrivia(Guid eventId, [FromBody] ConfigureLiveTriviaRequest request)
    {
        var room = new LiveTriviaRoom(
            string.IsNullOrWhiteSpace(request.Title) ? "Trivia en Vivo" : request.Title.Trim(),
            request.Questions ?? []);
        LiveTrivias[eventId] = room;
        return Results.Ok(new { EventId = eventId, room.Title, QuestionsCount = room.Questions.Count });
    }

    private static IResult HandleGetLiveTriviaPublic(Guid eventId)
    {
        if (!LiveTrivias.TryGetValue(eventId, out var room))
            return new BaseError("No hay trivia en vivo activa.", "LIVE_TRIVIA_NOT_ACTIVE", ErrorKind.NotFound).ToProblem();

        // Nunca exponer CorrectOptionIndex al cliente público
        var safeQuestions = room.Questions.Select(q => new
        {
            q.Id,
            Prompt = q.Prompt ?? $"Pregunta {q.Id}",
            Options = q.Options ?? ["Opción A", "Opción B", "Opción C", "Opción D"],
            q.TimeLimitMs,
        });

        return Results.Ok(new { EventId = eventId, room.Title, Questions = safeQuestions });
    }

    private static async Task<IResult> HandleSubmitLiveTriviaPublicAsync(
        Guid eventId,
        [FromBody] SubmitLiveTriviaPlayerRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (!LiveTrivias.TryGetValue(eventId, out var room))
            return new BaseError("No hay trivia en vivo activa.", "LIVE_TRIVIA_NOT_ACTIVE", ErrorKind.NotFound).ToProblem();

        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.Email))
            return new BaseError("Nombre y correo son obligatorios.", "TRIVIA_INVALID_PLAYER", ErrorKind.Invalid).ToProblem();

        var key = request.Email.Trim().ToLowerInvariant();
        var player = new SpeedTriviaPlayer(request.FullName.Trim(), key, request.Answers ?? []);
        if (room.Submissions.ContainsKey(key))
            return new BaseError("Ya enviaste tus respuestas en esta trivia.", "TRIVIA_ALREADY_SUBMITTED", ErrorKind.Conflict).ToProblem();

        var score = SpeedTriviaScorer.ScorePlayer(room.Questions, player);
        if (score.TicketsEarned > 0)
        {
            var imported = await participants.ImportAsync(
                eventId,
                [new RaffleParticipantInput(FullName: player.FullName, Email: key, Department: "SpeedTrivia", Location: $"{score.Points}pts", Tickets: score.TicketsEarned)],
                false, true, "speed_trivia", clock.GetUtcNow(), cancellationToken, bypassAccountFilter: true, preserveExisting: true);
            if (imported.IsFailure)
                return imported.Error.ToProblem();
        }

        if (!room.Submissions.TryAdd(key, player))
            return new BaseError("Ya enviaste tus respuestas en esta trivia.", "TRIVIA_ALREADY_SUBMITTED", ErrorKind.Conflict).ToProblem();

        return Results.Ok(new { score.CorrectCount, score.MaxStreak, score.Points, score.TicketsEarned });
    }
}
