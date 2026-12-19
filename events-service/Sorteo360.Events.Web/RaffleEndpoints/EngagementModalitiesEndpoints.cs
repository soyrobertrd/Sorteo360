using System.Collections.Concurrent;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class EngagementModalitiesEndpoints : IEndpoint
{
    public sealed record ConfigureSurveyRequest(string QuestionPrompt);
    public sealed record SubmitSurveyRequest(string FullName, string Email, int Score, string? Comment = null);
    public sealed record ConfigurePickEmRequest(string Title, IReadOnlyList<PickEmMatchSpec> Matches);
    public sealed record SubmitPublicPickEmRequest(string FullName, string Email, IReadOnlyDictionary<string, string> Picks);
    public sealed record GradePickEmRequest(IReadOnlyList<PickEmFixture> Fixtures, IReadOnlyList<PickEmPrediction>? Predictions = null, int MinScore = 1);
    public sealed record ConfigureGeofenceRequest(double Latitude, double Longitude, double RadiusMeters = 250, string? VenueName = null);
    public sealed record GeofenceCheckInRequest(string FullName, string Email, double Latitude, double Longitude, string RotatingToken);

    private sealed class PickEmBoard(string title, IReadOnlyList<PickEmMatchSpec> matches)
    {
        public string Title { get; } = title;
        public IReadOnlyList<PickEmMatchSpec> Matches { get; } = matches;
        public ConcurrentDictionary<string, PickEmPrediction> Predictions { get; } = new(StringComparer.OrdinalIgnoreCase);
    }

    private static readonly ModalityMap<SurveyToWinTracker, SurveyToWinTracker.State> Surveys =
        new("survey", t => t.Snapshot(), SurveyToWinTracker.Restore);
    private sealed record PickEmState(
        string Title, List<PickEmMatchSpec> Matches, Dictionary<string, PickEmPrediction> Predictions)
    {
        public static PickEmState From(PickEmBoard board) =>
            new(board.Title, [.. board.Matches], new Dictionary<string, PickEmPrediction>(board.Predictions));

        public static PickEmBoard ToBoard(PickEmState state)
        {
            var board = new PickEmBoard(state.Title, state.Matches);
            foreach (var (key, prediction) in state.Predictions)
                board.Predictions[key] = prediction;
            return board;
        }
    }

    private static readonly ModalityMap<PickEmBoard, PickEmState> PickEmBoards =
        new("pickem", PickEmState.From, PickEmState.ToBoard);
    private static readonly PersistentModality<GeofenceConfig, GeofenceConfig> Geofences = new("geofence", c => c, c => c);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/survey-config", HandleConfigureSurvey)
            .WithSummary("Configura la encuesta que da entrada al sorteo.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/public/events/{eventId:guid}/survey-config", HandleGetSurveyConfigPublic)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("La encuesta, para el público.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/survey-entry", HandleSurveySubmitAsync)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("Envía la encuesta y suma la entrada.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/survey-entry/summary", HandleSurveySummary)
            .WithSummary("Resumen de las respuestas de la encuesta.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/pickem/fixtures", HandleConfigurePickEm)
            .WithSummary("Configura los partidos del pronóstico.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/public/events/{eventId:guid}/pickem/fixtures", HandleGetPickEmPublic)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("Los partidos del pronóstico, para el público.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/pickem/predict", HandleSubmitPublicPickEm)
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithSummary("Envía el pronóstico de una persona.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/modalities/pickem-grade", HandleGradePickEmAsync)
            .WithSummary("Califica los pronósticos y sortea entre los acertados.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .AddEndpointFilter<ModalityPersistenceFilter>()
            .WithTags("Modalities");

        app.MapPut("v{version:apiVersion}/events/{eventId:guid}/geofence", HandleConfigureGeofence)
            .WithSummary("Configura la zona geográfica de participación.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/public/events/{eventId:guid}/geofence/info", HandleGetGeofenceInfoPublic)
            .WithSummary("La zona geográfica, para el público.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");

        app.MapGet("v{version:apiVersion}/events/{eventId:guid}/geofence/token", HandleGetRotatingToken)
            .WithSummary("El código rotativo del lugar.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .AddEndpointFilter<OwnedEventFilter>()
            .AddEndpointFilter<DinamicasSwitchFilter>()
            .WithTags("Modalities");

        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/geofence/check-in", HandleGeofenceCheckInAsync)
            .WithSummary("Confirma la presencia de una persona en la zona.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Modalities");
    }

    private static IResult HandleConfigureSurvey(Guid eventId, [FromBody] ConfigureSurveyRequest request)
    {
        var tracker = Surveys.GetOrAdd(eventId, _ => new SurveyToWinTracker());
        lock (tracker)
        {
            if (!string.IsNullOrWhiteSpace(request.QuestionPrompt))
                tracker.QuestionPrompt = request.QuestionPrompt.Trim();
            return Results.Ok(new { EventId = eventId, tracker.QuestionPrompt });
        }
    }

    private static IResult HandleGetSurveyConfigPublic(Guid eventId)
    {
        var prompt = Surveys.TryGetValue(eventId, out var tracker)
            ? tracker.QuestionPrompt
            : "¿Qué tan probable es que nos recomiendes a un amigo o colega?";
        return Results.Ok(new { EventId = eventId, QuestionPrompt = prompt });
    }

    private static async Task<IResult> HandleSurveySubmitAsync(
        Guid eventId,
        [FromBody] SubmitSurveyRequest request,
        IEventRepository events,
        EventReadScope readScope,
        IRaffleParticipantRepository participants,
        IFeatureSwitchRepository switches,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        readScope.AllAccounts = true;
        var ev = await events.GetByIdAsync(eventId, cancellationToken);
        if (ev.IsFailure || ev.Value.HasNoValue)
            return new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem();

        var item = ev.Value.Value.Event;
        if (!string.Equals(item.Visibility, EventVisibility.Public, StringComparison.OrdinalIgnoreCase)
            || string.Equals(item.Status, EventStatus.Cancelled, StringComparison.OrdinalIgnoreCase)
            || string.Equals(item.Status, EventStatus.Closed, StringComparison.OrdinalIgnoreCase))
        {
            return new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem();
        }

        if (!await DinamicasSwitchFilter.IsEnabledAsync(switches, store, item.AccountId, cancellationToken))
            return new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem();

        // La encuesta solo existe si el organizador la configuró.
        if (!Surveys.TryGetValue(eventId, out var tracker))
            return new BaseError("La encuesta no está activa en este evento.", "SURVEY_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        SurveyToWinTracker.State before;
        lock (tracker)
        {
            before = tracker.Snapshot();
            var res = tracker.Submit(request.FullName, request.Email, request.Score, request.Comment, clock.GetUtcNow());
            if (res.IsFailure)
                return res.Error.ToProblem();
        }

        var imported = await participants.ImportAsync(
            eventId,
            [new RaffleParticipantInput(FullName: request.FullName.Trim(), Email: request.Email.Trim().ToLowerInvariant(), Department: "EncuestaNPS", Location: $"NPS:{request.Score}", Tickets: 1)],
            false, true, "nps_survey", clock.GetUtcNow(), cancellationToken, bypassAccountFilter: true, preserveExisting: true);
        if (imported.IsFailure)
        {
            Surveys[eventId] = SurveyToWinTracker.Restore(before);
            return imported.Error.ToProblem();
        }

        return Results.Ok(new { Enrolled = true });
    }

    private static IResult HandleSurveySummary(Guid eventId)
    {
        if (!Surveys.TryGetValue(eventId, out var tracker))
            return Results.Ok(new NpsSummary("¿Qué tan probable es que nos recomiendes?", 0, 0, 0, 0, 0, 0, []));
        lock (tracker)
            return Results.Ok(tracker.Summary());
    }

    private static IResult HandleConfigurePickEm(Guid eventId, [FromBody] ConfigurePickEmRequest request)
    {
        var board = new PickEmBoard(
            string.IsNullOrWhiteSpace(request.Title) ? "Quiniela Oficial" : request.Title.Trim(),
            request.Matches ?? []);
        PickEmBoards[eventId] = board;
        return Results.Ok(new { EventId = eventId, board.Title, MatchesCount = board.Matches.Count });
    }

    private static IResult HandleGetPickEmPublic(Guid eventId)
    {
        if (!PickEmBoards.TryGetValue(eventId, out var board))
            return new BaseError("No hay quiniela activa para este evento.", "PICKEM_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        return Results.Ok(new { EventId = eventId, board.Title, board.Matches, PredictionsCount = board.Predictions.Count });
    }

    private static IResult HandleSubmitPublicPickEm(
        Guid eventId,
        [FromBody] SubmitPublicPickEmRequest request,
        TimeProvider clock)
    {
        if (!PickEmBoards.TryGetValue(eventId, out var board))
            return new BaseError("No hay quiniela activa para este evento.", "PICKEM_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(request.Email))
            return new BaseError("Nombre y correo son obligatorios.", "PICKEM_INVALID_PERSON", ErrorKind.Invalid).ToProblem();

        var now = clock.GetUtcNow();
        var closedMatches = board.Matches.Where(m => m.ClosesAt is not null && now >= m.ClosesAt.Value).Select(m => m.Id).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var validPicks = (request.Picks ?? new Dictionary<string, string>())
            .Where(kvp => !closedMatches.Contains(kvp.Key))
            .ToDictionary(kvp => kvp.Key, kvp => kvp.Value, StringComparer.OrdinalIgnoreCase);

        if (validPicks.Count == 0)
            return new BaseError("Los pronósticos para estos partidos ya cerraron.", "PICKEM_CLOSED", ErrorKind.Conflict).ToProblem();

        var key = request.Email.Trim().ToLowerInvariant();
        if (!board.Predictions.TryAdd(key, new PickEmPrediction(request.FullName.Trim(), key, validPicks)))
            return new BaseError("Ya enviaste tu pronóstico.", "PICKEM_ALREADY_SUBMITTED", ErrorKind.Conflict).ToProblem();
        return Results.Ok(new { Saved = true, PicksSaved = validPicks.Count });
    }

    private static async Task<IResult> HandleGradePickEmAsync(
        Guid eventId,
        [FromBody] GradePickEmRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var predictions = request.Predictions is { Count: > 0 }
            ? request.Predictions
            : PickEmBoards.TryGetValue(eventId, out var board)
                ? board.Predictions.Values.ToList()
                : [];

        var graded = PickEmEvaluator.Grade(request.Fixtures ?? [], predictions, request.MinScore);
        var inputs = graded.Select((g, idx) => new RaffleParticipantInput(
            FullName: g.Prediction.FullName.Trim(),
            Email: g.Prediction.Email?.Trim().ToLowerInvariant(),
            Phone: null,
            Company: null,
            Department: "Quiniela",
            Location: $"{g.TotalScore}pts",
            EmployeeCode: string.IsNullOrWhiteSpace(g.Prediction.Email) ? $"pickem:{idx + 1}" : null,
            Tickets: g.TicketsEarned)).ToList();

        var import = await participants.ImportAsync(eventId, inputs, false, true, "pickem", clock.GetUtcNow(), cancellationToken);
        return import.IsFailure
            ? import.Error.ToProblem()
            : Results.Ok(new
            {
                QualifiedCount = graded.Count,
                import.Value.Imported,
                import.Value.Updated,
                Leaderboard = graded.Take(15).Select(g => new { g.Prediction.FullName, g.CorrectPicks, g.TotalScore, g.TicketsEarned }),
            });
    }

    private static async Task<IResult> HandleConfigureGeofence(
        Guid eventId, [FromBody] ConfigureGeofenceRequest request,
        IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var radius = Math.Clamp(request.RadiusMeters, 25, 25_000);
        await Geofences.PutAsync(store, eventId.ToString(),
            new GeofenceConfig(request.Latitude, request.Longitude, radius, RandomNumberGenerator.GetBytes(32), request.VenueName?.Trim()),
            clock.GetUtcNow(), cancellationToken);
        return Results.Ok(new { EventId = eventId, request.Latitude, request.Longitude, RadiusMeters = radius, VenueName = request.VenueName?.Trim() });
    }

    private static async Task<IResult> HandleGetGeofenceInfoPublic(Guid eventId, IModalityStateStore store, CancellationToken cancellationToken)
    {
        var cfg = await Geofences.GetAsync(store, eventId.ToString(), cancellationToken);
        if (cfg is null)
            return new BaseError("La geocerca no está configurada.", "GEOFENCE_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        return Results.Ok(new { EventId = eventId, cfg.Latitude, cfg.Longitude, cfg.RadiusMeters, cfg.VenueName });
    }

    private static async Task<IResult> HandleGetRotatingToken(
        Guid eventId, IModalityStateStore store, TimeProvider clock, CancellationToken cancellationToken)
    {
        var cfg = await Geofences.GetAsync(store, eventId.ToString(), cancellationToken);
        if (cfg is null)
            return new BaseError("La geocerca no está configurada.", "GEOFENCE_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        var now = clock.GetUtcNow();
        var token = GeofenceCheckInGuard.RotatingToken(eventId, cfg.Secret, now);
        return Results.Ok(new { EventId = eventId, RotatingToken = token, ExpiresInSeconds = 30 - (now.ToUnixTimeSeconds() % 30) });
    }

    private static async Task<IResult> HandleGeofenceCheckInAsync(
        Guid eventId,
        [FromBody] GeofenceCheckInRequest request,
        IRaffleParticipantRepository participants,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var cfg = await Geofences.GetAsync(store, eventId.ToString(), cancellationToken);
        if (cfg is null)
            return new BaseError("La geocerca no está activa en este evento.", "GEOFENCE_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();

        var now = clock.GetUtcNow();
        var verify = GeofenceCheckInGuard.VerifyCheckIn(eventId, cfg, request.Latitude, request.Longitude, request.RotatingToken, now);
        if (verify.IsFailure)
            return verify.Error.ToProblem();

        var imported = await participants.ImportAsync(
            eventId,
            [new RaffleParticipantInput(FullName: request.FullName.Trim(), Email: request.Email.Trim().ToLowerInvariant(), Department: "Geofence", Tickets: 1, CheckedIn: true)],
            false, true, "geofence", now, cancellationToken, bypassAccountFilter: true, preserveExisting: true);
        if (imported.IsFailure)
            return imported.Error.ToProblem();

        return Results.Ok(new { CheckedIn = true });
    }
}
