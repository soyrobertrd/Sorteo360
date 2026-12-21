using Microsoft.Extensions.Caching.Memory;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Asp.Versioning;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Ingest;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Infrastructure.Connectors;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Events.Web.GlobalEndpoints;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.Filters;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// Endpoints persistidos del padrón de participantes, check-in QR, gafetes PDF y webhooks
/// autenticados por clave y firma HMAC.
/// </summary>
public sealed class RaffleParticipantWebhookEndpoints : IEndpoint
{
    private static readonly JsonSerializerOptions BodyOptions = new() { PropertyNameCaseInsensitive = true };

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<IValidator<ListRaffleParticipantsPagedRequest>, Validators.ListRaffleParticipantsPagedRequestValidator>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/raffle")
            .WithApiVersionSet(versionSet)
            .WithTags("Raffles")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapGet("participants", ListParticipants)
            .MapToApiVersion(1)
            .WithName("ListRaffleParticipants")
            .WithSummary(RaffleParticipantEndpointsDescriptions.ListSummary)
            .Produces<IReadOnlyList<RaffleParticipantDto>>();

        group.MapGet("participants/paged", ListParticipantsPaged)
            .MapToApiVersion(1)
            .WithName("ListRaffleParticipantsPaged")
            .WithSummary("Lista paginada del padrón con búsqueda, filtro de check-in y enmascaramiento opcional de PII")
            .WithValidation<ListRaffleParticipantsPagedRequest>()
            .Produces<PagedResponse<RaffleParticipantDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("participants/ticket-history", ListTicketHistory)
            .MapToApiVersion(1)
            .WithName("ListRaffleTicketHistory")
            .WithSummary("Quién cambió los boletos del padrón, de cuántos a cuántos y cuándo")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<IReadOnlyList<RaffleTicketChange>>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("participants/import", ImportParticipants)
            .MapToApiVersion(1)
            .WithName("ImportRaffleParticipants")
            .WithSummary(RaffleParticipantEndpointsDescriptions.ImportSummary)
            .WithDescription(RaffleParticipantEndpointsDescriptions.ImportDescription)
            .WithMetadata(new RequestSizeLimitAttribute(20 * 1024 * 1024))
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<ImportRaffleParticipantsHttpResponse>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("participants/from-invitation", EnrollInvitationGuest)
            .MapToApiVersion(1)
            .WithName("EnrollInvitationGuest")
            .WithSummary("Inscribe en el padrón a quien confirmó una invitación")
            .WithDescription(
                "Solo para convocatorias-service. Idempotente: si el correo ya está en el padrón no cambia nada.")
            .RequireAuthorization(policy => policy.RequireRole(AuthorizationPolicies.PlatformService))
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("participants/check-in", CheckInParticipant)
            .MapToApiVersion(1)
            .WithName("SetRaffleParticipantCheckIn")
            .WithSummary(RaffleParticipantEndpointsDescriptions.CheckInSummary)
            .WithDescription(RaffleParticipantEndpointsDescriptions.CheckInDescription)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<RaffleParticipantDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("participants/check-in-bulk", BulkCheckInParticipants)
            .MapToApiVersion(1)
            .WithName("BulkRaffleParticipantCheckIn")
            .WithSummary(RaffleParticipantEndpointsDescriptions.BulkCheckInSummary)
            .WithDescription(RaffleParticipantEndpointsDescriptions.BulkCheckInDescription)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("participants/remove", RemoveParticipantByBody)
            .MapToApiVersion(1)
            .WithName("RemoveRaffleParticipantByBody")
            .WithSummary(RaffleParticipantEndpointsDescriptions.RemoveSummary)
            .WithDescription(RaffleParticipantEndpointsDescriptions.RemoveDescription)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapDelete("participants", RemoveParticipantByQuery)
            .MapToApiVersion(1)
            .WithName("RemoveRaffleParticipant")
            .WithSummary(RaffleParticipantEndpointsDescriptions.RemoveSummary)
            .WithDescription(RaffleParticipantEndpointsDescriptions.RemoveDescription)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("participants/{code}/qr", GetParticipantQrPng)
            .MapToApiVersion(1)
            .WithName("GetRaffleParticipantQr")
            .WithSummary(RaffleParticipantEndpointsDescriptions.QrPngSummary)
            .Produces(StatusCodes.Status200OK, contentType: "image/png")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("participants/badges.pdf", GetParticipantsBadgesPdf)
            .MapToApiVersion(1)
            .WithName("GetRaffleParticipantsBadgesPdf")
            .WithSummary(RaffleParticipantEndpointsDescriptions.BadgesPdfSummary)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status200OK, contentType: "application/pdf")
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("audit", GetRaffleAudit)
            .MapToApiVersion(1)
            .WithName("GetRaffleAudit")
            .WithSummary(RaffleParticipantEndpointsDescriptions.AuditSummary)
            .WithDescription(RaffleParticipantEndpointsDescriptions.AuditDescription)
            .Produces<RaffleAuditSummaryHttpResponse>(StatusCodes.Status200OK);

        group.MapPost("webhooks/participants", WebhookImportParticipants)
            .MapToApiVersion(1)
            .WithName("WebhookImportRaffleParticipants")
            .WithSummary(RaffleParticipantEndpointsDescriptions.WebhookImportSummary)
            .WithDescription(RaffleParticipantEndpointsDescriptions.WebhookImportDescription)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.ApiEntries)
            .Produces<WebhookImportHttpResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status413PayloadTooLarge);

        group.MapPost("webhooks/check-in", WebhookCheckInParticipant)
            .MapToApiVersion(1)
            .WithName("WebhookCheckInRaffleParticipant")
            .WithSummary(RaffleParticipantEndpointsDescriptions.WebhookCheckInSummary)
            .WithDescription(RaffleParticipantEndpointsDescriptions.WebhookCheckInDescription)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.ApiEntries)
            .Produces<WebhookCheckInHttpResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status413PayloadTooLarge);
    }

    private static async Task<IResult> ListParticipants(
        [FromRoute] Guid eventId,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IRaffleRepository raffles,
        CancellationToken cancellationToken)
    {
        var listResult = await participants.ListByEventIdAsync(eventId, cancellationToken);
        if (listResult.IsFailure)
            return listResult.Error.ToProblem();

        var context = await LoadRaffleContextAsync(eventId, raffles, cancellationToken);
        return Results.Ok(listResult.Value.Select(p => MapToDto(p, context)).ToList());
    }

    private static async Task<IResult> ListParticipantsPaged(
        [FromRoute] Guid eventId,
        [AsParameters] ListRaffleParticipantsPagedRequest request,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IRaffleRepository raffles,
        CancellationToken cancellationToken)
    {
        var pageResult = await participants.ListPagedByEventIdAsync(
            eventId,
            request.ResolvedPage,
            request.ResolvedPageSize,
            request.Search,
            request.CheckedIn,
            cancellationToken);

        if (pageResult.IsFailure)
            return pageResult.Error.ToProblem();

        var context = await LoadRaffleContextAsync(eventId, raffles, cancellationToken);
        var maskPii = request.MaskPii == true;
        return Results.Ok(pageResult.Value.ToResponse(p =>
        {
            var dto = MapToDto(p, context);
            return maskPii ? MaskParticipantPii(dto) : dto;
        }));
    }

    internal static RaffleParticipantDto MaskParticipantPii(RaffleParticipantDto dto) => new()
    {
        Id = dto.Id,
        FullName = dto.FullName,
        FirstName = dto.FirstName,
        LastName = dto.LastName,
        Email = MaskEmail(dto.Email),
        IdentityKey = dto.IdentityKey,
        Company = dto.Company,
        Department = dto.Department,
        Location = dto.Location,
        EmployeeCode = dto.EmployeeCode,
        Phone = MaskPhone(dto.Phone),
        QrCode = dto.QrCode,
        TicketNumber = dto.TicketNumber,
        Tickets = dto.Tickets,
        CheckedIn = dto.CheckedIn,
        CheckedInAt = dto.CheckedInAt,
        CheckedInDoorName = dto.CheckedInDoorName,
        CheckedInByName = dto.CheckedInByName,
        Source = dto.Source,
        ParticipantType = dto.ParticipantType,
        Qualified = dto.Qualified,
        Override = dto.Override,
        ExclusionReason = dto.ExclusionReason,
    };

    private static string? MaskEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email))
            return email;
        var at = email.IndexOf('@', StringComparison.Ordinal);
        if (at <= 0)
            return "***";
        var local = email[..at];
        var domain = email[(at + 1)..];
        var visible = local.Length <= 2 ? local[..1] : local[..2];
        return $"{visible}***@{domain}";
    }

    private static string? MaskPhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
            return phone;
        var trimmed = phone.Trim();
        return trimmed.Length <= 4 ? "***" : $"***{trimmed[^4..]}";
    }

    private static async Task<IResult> ListTicketHistory(
        [FromRoute] Guid eventId,
        [FromServices] IRaffleParticipantRepository participants,
        CancellationToken cancellationToken)
    {
        var result = await participants.ListTicketChangesAsync(eventId, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> ImportParticipants(
        HttpContext httpContext,
        [FromRoute] Guid eventId,
        [FromBody] ImportRaffleParticipantsHttpRequest request,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IRaffleRepository raffles,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var inputs = (request.Participants ?? [])
            .Select(p => new RaffleParticipantInput(
                string.IsNullOrWhiteSpace(p.FullName)
                    ? $"{p.FirstName} {p.LastName}".Trim()
                    : p.FullName,
                p.Email,
                p.Company,
                p.Department,
                p.EmployeeCode,
                p.Phone,
                p.QrCode,
                p.CheckedIn,
                p.FirstName,
                p.LastName,
                p.Location,
                p.Tickets))
            .ToList();

        var capError = await EnforceParticipantPlanLimitAsync(
            eventId, inputs, request.ReplaceExisting ?? false, participants, planLimits, cancellationToken);
        if (capError is not null)
            return capError;

        var (actorId, actorName) = FeatureSwitchEndpoints.FeatureSwitchEndpoints.ResolveActor(httpContext.User);
        var importResult = await participants.ImportAsync(
            eventId,
            inputs,
            replaceExisting: request.ReplaceExisting ?? false,
            markCheckedIn: request.MarkCheckedIn ?? false,
            source: request.Source ?? "manual",
            now: clock.GetUtcNow(),
            cancellationToken: cancellationToken,
            changedById: actorId,
            changedByName: actorName);

        if (importResult.IsFailure)
            return importResult.Error.ToProblem();

        // Solo conteos y rechazos: no devolver el padrón completo con PII ni respuestas >5 MB (auditoría run-2 / Fase 1).
        var res = importResult.Value;
        return Results.Ok(new ImportRaffleParticipantsHttpResponse(
            res.Imported,
            res.Updated,
            res.Total,
            [],
            res.Rejected ?? [],
            res.WeakQrCodes));
    }

    private static async Task<IResult> EnrollInvitationGuest(
        [FromRoute] Guid eventId,
        [FromBody] RaffleParticipantInputDto guest,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IIngestRepository ingest,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var email = guest.Email?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(email) || string.IsNullOrWhiteSpace(guest.FullName))
            return new BaseError("Faltan el nombre o el correo.", "INVITATION_GUEST_INCOMPLETE", ErrorKind.Invalid).ToProblem();

        // La cuenta de servicio no tiene cuenta propia: se consulta en SQL sin cargar todo el padrón.
        var existsResult = await participants.ExistsByEmailAsync(eventId, email, cancellationToken, bypassAccountFilter: true);
        if (existsResult.IsFailure)
            return existsResult.Error.ToProblem();

        // Quien ya está no se toca: el formulario es público y no puede reescribir el padrón.
        if (existsResult.Value)
            return Results.NoContent();

        List<RaffleParticipantInput> inputs =
        [
            new(guest.FullName, email, guest.Company, null, null, guest.Phone, guest.QrCode, null,
                guest.FirstName, guest.LastName, null),
        ];

        var capError = await EnforceParticipantPlanLimitAsync(
            eventId, inputs, replaceExisting: false, participants, planLimits, cancellationToken, bypassAccountFilter: true);
        if (capError is not null)
        {
            await LogEnrollmentErrorAsync(eventId, email, "PLAN_PARTICIPANT_LIMIT_REACHED",
                "No se pudo agregar al sorteo por tope de participantes del plan.", participants, ingest, clock, cancellationToken);
            return capError;
        }

        var imported = await participants.ImportAsync(
            eventId,
            inputs,
            replaceExisting: false,
            markCheckedIn: false,
            source: "invitation",
            now: clock.GetUtcNow(),
            cancellationToken: cancellationToken,
            bypassAccountFilter: true);

        if (imported.IsFailure)
        {
            await LogEnrollmentErrorAsync(eventId, email, imported.Error.Code ?? "ENROLLMENT_FAILED", imported.Error.Message,
                participants, ingest, clock, cancellationToken);
            return imported.Error.ToProblem();
        }

        return Results.NoContent();
    }

    private static async Task LogEnrollmentErrorAsync(
        Guid eventId,
        string rawIdentifier,
        string errorCode,
        string errorMessage,
        IRaffleParticipantRepository participants,
        IIngestRepository ingest,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var access = await participants.ResolveEventWebhookAsync(eventId, cancellationToken);
        if (access.IsFailure || access.Value.HasNoValue)
            return;

        await ingest.LogErrorAsync(
            access.Value.Value.AccountId,
            eventId,
            IngestErrorStage.RaffleEnrollment,
            IngestSource.Invitation,
            IngestHelpers.MaskIdentifier(rawIdentifier),
            errorCode,
            errorMessage,
            queueItemId: null,
            retryable: true,
            clock.GetUtcNow(),
            cancellationToken);
    }

    private static async Task<IResult> CheckInParticipant(
        [FromRoute] Guid eventId,
        [FromBody] CheckInRaffleParticipantHttpRequest request,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var lookup = request.Code ?? request.RegistrationIdOrCode ?? request.QrCode ?? request.Email ?? request.EmployeeCode ?? string.Empty;
        var checkInResult = await participants.SetCheckInAsync(
            eventId,
            lookup,
            request.CheckedIn ?? true,
            clock.GetUtcNow(),
            cancellationToken);

        if (checkInResult.IsFailure)
            return checkInResult.Error.ToProblem();

        if (checkInResult.Value.HasNoValue)
            return new BaseError("Participante no encontrado para check-in.", "REGISTRATION_NOT_FOUND", ErrorKind.NotFound).ToProblem();

        var participant = checkInResult.Value.Value;
        return Results.Ok(new WebhookCheckInHttpResponse(participant.CheckedIn, participant.CheckedInAt));
    }

    private static async Task<IResult> BulkCheckInParticipants(
        [FromRoute] Guid eventId,
        [FromBody] BulkCheckInHttpRequest request,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var result = await participants.BulkSetCheckInAsync(
            eventId,
            request.CheckedIn,
            clock.GetUtcNow(),
            cancellationToken);

        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> RemoveParticipantByBody(
        [FromRoute] Guid eventId,
        [FromBody] RemoveRaffleParticipantHttpRequest request,
        [FromServices] IRaffleParticipantRepository participants,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
            return Results.NoContent();

        var result = await participants.RemoveAsync(eventId, request.Email, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> RemoveParticipantByQuery(
        [FromRoute] Guid eventId,
        [FromQuery] string? email,
        [FromServices] IRaffleParticipantRepository participants,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(email))
            return Results.NoContent();

        var result = await participants.RemoveAsync(eventId, email, cancellationToken);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> GetParticipantQrPng(
        [FromRoute] Guid eventId,
        [FromRoute] string code,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IRaffleBadgeRenderer renderer,
        CancellationToken cancellationToken)
    {
        var foundResult = await participants.FindByLookupAsync(eventId, code, cancellationToken);
        if (foundResult.IsFailure)
            return foundResult.Error.ToProblem();

        if (foundResult.Value.HasNoValue)
            return new BaseError("Participante no encontrado.", "REGISTRATION_NOT_FOUND", ErrorKind.NotFound).ToProblem();

        var match = foundResult.Value.Value;
        var pngBytes = renderer.RenderQrPng(match.QrCode);
        return Results.File(pngBytes, "image/png", $"{match.QrCode}.png");
    }

    private const int MaxBadgesPerPdf = 2_000;

    private static async Task<IResult> GetParticipantsBadgesPdf(
        [FromRoute] Guid eventId,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IEventRepository events,
        [FromServices] IRaffleBadgeRenderer renderer,
        CancellationToken cancellationToken)
    {
        var listResult = await participants.ListByEventIdAsync(eventId, cancellationToken);
        if (listResult.IsFailure)
            return listResult.Error.ToProblem();

        // El PDF se arma entero en memoria (~5 ms y ~30 KB por gafete): un padrón enorme ocupaba el
        // proceso que atiende los sorteos de todas las cuentas (auditoría run-2).
        if (listResult.Value.Count > MaxBadgesPerPdf)
        {
            return Results.Problem(
                title: "Demasiados gafetes para un solo PDF",
                detail: $"El PDF de gafetes admite hasta {MaxBadgesPerPdf} participantes.",
                statusCode: StatusCodes.Status409Conflict,
                extensions: new Dictionary<string, object?> { ["code"] = "BADGES_ROSTER_TOO_LARGE", ["max"] = MaxBadgesPerPdf });
        }

        var eventName = "Sorteo";
        var eventResult = await events.GetByIdAsync(eventId, cancellationToken);
        if (eventResult.IsSuccess && eventResult.Value.HasValue)
            eventName = eventResult.Value.Value.Event.Name;

        var pdfBytes = renderer.RenderBadgesPdf(eventName, listResult.Value);
        return Results.File(pdfBytes, "application/pdf", $"gafetes-{eventId}.pdf");
    }

    private static async Task<IResult> GetRaffleAudit(
        [FromRoute] Guid eventId,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IRaffleRepository raffles,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var listResult = await participants.ListByEventIdAsync(eventId, cancellationToken);
        if (listResult.IsFailure)
            return listResult.Error.ToProblem();

        var context = await LoadRaffleContextAsync(eventId, raffles, cancellationToken);
        var mapped = listResult.Value.Select(p => MapToDto(p, context)).ToList();
        var eligible = mapped.Where(p => p.Qualified && p.ExclusionReason is null).ToList();

        var prizesById = context.RaffleWithRounds?.Rounds
            .SelectMany(r => r.Prizes.Select(p => (Prize: p, Round: r)))
            .ToDictionary(x => x.Prize.Id)
            ?? [];

        var orderedDraws = (context.RaffleWithRounds?.Draws ?? [])
            .OrderBy(d => d.DrawnAt)
            .ThenBy(d => d.Id)
            .ToList();

        var drumHash = ComputeDrumHash(eligible);
        var drawChainHash = ComputeDrawChainHash(drumHash, orderedDraws);

        var entries = orderedDraws.Select(draw =>
        {
            prizesById.TryGetValue(draw.PrizeId, out var prizeInfo);
            return new RaffleAuditEntryHttpResponse(
                DrawId: draw.Id,
                PrizeId: draw.PrizeId,
                PrizeName: prizeInfo.Prize?.Name ?? string.Empty,
                RoundNumber: prizeInfo.Round?.Number ?? 0,
                RoundName: prizeInfo.Round?.Name ?? string.Empty,
                WinnerAttendeeId: draw.WinnerAttendeeId,
                WinnerName: draw.WinnerName,
                WinnerCompany: draw.WinnerCompany,
                DrawnAt: draw.DrawnAt,
                EligiblePoolSize: draw.EligiblePoolSize,
                RedemptionCode: draw.RedemptionCode,
                VoidCode: draw.VoidCode,
                VoidedAt: draw.VoidedAt);
        }).ToList();

        return Results.Ok(new RaffleAuditSummaryHttpResponse(
            EventId: eventId,
            RaffleState: context.RaffleWithRounds?.Raffle.State ?? RaffleState.Draft,
            DrumHash: drumHash,
            DrawChainHash: drawChainHash,
            TotalEligible: eligible.Count,
            TotalDraws: orderedDraws.Count,
            GeneratedAt: clock.GetUtcNow(),
            Entries: entries));
    }

    private static async Task<IResult> WebhookImportParticipants(
        HttpContext httpContext,
        [FromRoute] Guid eventId,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IIngestRepository ingest,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] IApiKeyRepository apiKeys,
        [FromServices] SecretBox secrets,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var verified = await VerifyAndReadWebhookBodyAsync(
            httpContext, eventId, participants, planLimits, apiKeys, secrets, clock, cancellationToken);
        if (verified.ErrorResult is not null)
            return verified.ErrorResult;

        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(verified.Body!);
        }
        catch (JsonException)
        {
            return WebhookInvalidJson();
        }

        using (document)
        {
            var items = ExtractWebhookParticipants(document.RootElement);
            if (items.Count > 5_000)
            {
                return Results.Problem(
                    title: "Lote de webhook demasiado grande",
                    detail: "El webhook acepta como máximo 5.000 participantes por petición.",
                    statusCode: StatusCodes.Status413PayloadTooLarge,
                    extensions: new Dictionary<string, object?> { ["code"] = "WEBHOOK_BATCH_TOO_LARGE", ["max"] = 5_000 });
            }

            var capError = await EnforceParticipantPlanLimitAsync(
                eventId, items, replaceExisting: false, participants, planLimits, cancellationToken, bypassAccountFilter: true);
            if (capError is not null)
                return capError;

            var now = clock.GetUtcNow();
            var importResult = await participants.ImportAsync(
                eventId,
                items,
                replaceExisting: false,
                markCheckedIn: false,
                source: "webhook",
                now: now,
                cancellationToken: cancellationToken,
                bypassAccountFilter: true);

            if (importResult.IsFailure)
                return importResult.Error.ToProblem();

            var res = importResult.Value;
            foreach (var rejection in res.Rejected ?? [])
            {
                var rawId = rejection.Row >= 1 && rejection.Row <= items.Count
                    ? (items[rejection.Row - 1].Email ?? items[rejection.Row - 1].EmployeeCode ?? items[rejection.Row - 1].FullName)
                    : $"fila:{rejection.Row}";
                await ingest.LogErrorAsync(
                    verified.AccountId,
                    eventId,
                    IngestErrorStage.Registration,
                    IngestSource.Webhook,
                    IngestHelpers.MaskIdentifier(rawId),
                    rejection.Reason.ToUpperInvariant(),
                    $"Fila {rejection.Row} rechazada en webhook: {rejection.Reason}.",
                    queueItemId: null,
                    retryable: false,
                    now,
                    cancellationToken);
            }

            // Solo conteos: la clave del webhook es para mandar, no para leer el padrón (auditoría run-2, NV4).
            return Results.Ok(new WebhookImportHttpResponse(res.Imported, res.Updated, res.Total, res.Rejected ?? [], res.WeakQrCodes));
        }
    }

    private static async Task<IResult> WebhookCheckInParticipant(
        HttpContext httpContext,
        [FromRoute] Guid eventId,
        [FromServices] IRaffleParticipantRepository participants,
        [FromServices] IIngestRepository ingest,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] IApiKeyRepository apiKeys,
        [FromServices] SecretBox secrets,
        [FromServices] TimeProvider clock,
        CancellationToken cancellationToken)
    {
        var verified = await VerifyAndReadWebhookBodyAsync(
            httpContext, eventId, participants, planLimits, apiKeys, secrets, clock, cancellationToken);
        if (verified.ErrorResult is not null)
            return verified.ErrorResult;

        CheckInRaffleParticipantHttpRequest? request;
        try
        {
            request = JsonSerializer.Deserialize<CheckInRaffleParticipantHttpRequest>(verified.Body!, BodyOptions);
        }
        catch (JsonException)
        {
            return WebhookInvalidJson();
        }

        if (request is null)
            return WebhookInvalidJson();

        var now = clock.GetUtcNow();
        var lookup = request.Code ?? request.RegistrationIdOrCode ?? request.QrCode ?? request.Email ?? request.EmployeeCode ?? string.Empty;
        var checkInResult = await participants.SetCheckInAsync(
            eventId,
            lookup,
            request.CheckedIn ?? true,
            now,
            cancellationToken,
            bypassAccountFilter: true,
            doorName: request.DoorName);

        if (checkInResult.IsFailure)
            return checkInResult.Error.ToProblem();

        if (checkInResult.Value.HasNoValue)
        {
            await ingest.LogErrorAsync(
                verified.AccountId,
                eventId,
                IngestErrorStage.CheckIn,
                IngestSource.Webhook,
                IngestHelpers.MaskIdentifier(lookup),
                "REGISTRATION_NOT_FOUND",
                "Participante no encontrado para check-in.",
                queueItemId: null,
                retryable: false,
                now,
                cancellationToken);
            return new BaseError("Participante no encontrado para check-in.", "REGISTRATION_NOT_FOUND", ErrorKind.NotFound).ToProblem();
        }

        var participant = checkInResult.Value.Value;
        return Results.Ok(new WebhookCheckInHttpResponse(participant.CheckedIn, participant.CheckedInAt));
    }

    internal static async Task<(byte[]? Body, Guid AccountId, IResult? ErrorResult)> VerifyAndReadWebhookBodyAsync(
        HttpContext httpContext,
        Guid eventId,
        IRaffleParticipantRepository participants,
        IPlanLimitGuard planLimits,
        IApiKeyRepository apiKeys,
        SecretBox secrets,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        // R5: resolver cuenta y clave propia del evento (sin depender del usuario actual).
        var accessResult = await participants.ResolveEventWebhookAsync(eventId, cancellationToken);
        if (accessResult.IsFailure)
            return (null, Guid.Empty, accessResult.Error.ToProblem());

        // Un evento inexistente responde igual que una clave mala: el webhook anónimo no revela qué
        // eventos existen ni qué plan tienen hasta que la clave cuadra (auditoría run-2).
        if (accessResult.Value.HasNoValue)
            return (null, Guid.Empty, WebhookUnauthorized());

        var access = accessResult.Value.Value;
        var presentedKey = RaffleWebhookSignature.ReadPresentedKey(httpContext.Request.Headers);

        // Una clave de cuenta (ADR-0038) vale para sus eventos y exige firma; si no tiene su forma,
        // se compara con la clave propia del evento.
        ApiKey? accountKey = null;
        if (ApiKey.PrefixOf(presentedKey) is not null)
        {
            var found = await AccountKeyAuth.FindAsync(apiKeys, presentedKey, cancellationToken);
            if (found.IsFailure)
                return (null, Guid.Empty, found.Error.ToProblem());
            if (found.Value.HasNoValue || found.Value.Value.AccountId != access.AccountId)
            {
                return (null, Guid.Empty, WebhookUnauthorized());
            }

            accountKey = found.Value.Value;
        }
        else if (!RaffleWebhookSignature.KeyMatches(access.WebhookSecret, presentedKey))
        {
            return (null, Guid.Empty, WebhookUnauthorized());
        }

        var apiFeatureCheck = await planLimits.EnsureFeatureEnabledAsync(access.AccountId, "api", cancellationToken);
        if (apiFeatureCheck.IsFailure)
            return (null, Guid.Empty, apiFeatureCheck.Error.ToProblem());

        if (httpContext.Request.ContentLength > RaffleWebhookSignature.MaxBodyBytes)
            return (null, Guid.Empty, WebhookBodyTooLarge());

        var body = await AccountKeyAuth.ReadBodyAsync(httpContext.Request.Body, cancellationToken);
        if (body is null)
            return (null, Guid.Empty, WebhookBodyTooLarge());

        if (accountKey is not null)
        {
            if (!secrets.Available)
                return (null, Guid.Empty, ConnectorErrors.SecretKeyMissing().ToProblem());

            if (!AccountKeyAuth.SignatureOk(accountKey, secrets, httpContext.Request.Headers, body, clock.GetUtcNow()))
            {
                return (null, Guid.Empty, WebhookUnauthorized());
            }

            if (!WebhookReplayGuard.FirstUse(
                    httpContext.RequestServices.GetRequiredService<IMemoryCache>(), eventId,
                    RaffleWebhookSignature.ReadPresentedSignature(httpContext.Request.Headers)))
            {
                return (null, Guid.Empty, WebhookUnauthorized());
            }

            var touched = await apiKeys.TouchAsync(accountKey.Id, clock.GetUtcNow(), cancellationToken);
            if (touched.IsFailure)
                return (null, Guid.Empty, touched.Error.ToProblem());
        }
        else
        {
            // La clave propia del evento no exige firma (integraciones ya hechas), pero quien la
            // manda la respeta: firmada, no se puede repetir un cuerpo viejo ni alterarlo.
            var signature = RaffleWebhookSignature.ReadPresentedSignature(httpContext.Request.Headers);
            if (signature.Length > 0
                && !RaffleWebhookSignature.SignatureMatches(access.WebhookSecret, signature, body, clock.GetUtcNow()))
            {
                return (null, Guid.Empty, WebhookUnauthorized());
            }

            if (signature.Length > 0
                && !WebhookReplayGuard.FirstUse(
                    httpContext.RequestServices.GetRequiredService<IMemoryCache>(), eventId, signature))
            {
                return (null, Guid.Empty, WebhookUnauthorized());
            }
        }

        return (body, access.AccountId, null);
    }

    private static IResult WebhookUnauthorized() => Results.Problem(
        title: "Webhook no autorizado",
        statusCode: StatusCodes.Status401Unauthorized,
        extensions: new Dictionary<string, object?> { ["code"] = "WEBHOOK_UNAUTHORIZED" });

    private static IResult WebhookBodyTooLarge() => Results.Problem(
        title: "Cuerpo de webhook demasiado grande",
        detail: $"El webhook acepta como máximo {RaffleWebhookSignature.MaxBodyBytes} bytes.",
        statusCode: StatusCodes.Status413PayloadTooLarge,
        extensions: new Dictionary<string, object?> { ["code"] = "WEBHOOK_BODY_TOO_LARGE" });

    private static IResult WebhookInvalidJson() => Results.Problem(
        title: "JSON de webhook inválido",
        statusCode: StatusCodes.Status400BadRequest,
        extensions: new Dictionary<string, object?> { ["code"] = "WEBHOOK_INVALID_JSON" });

    private static async Task<RaffleParticipantContext> LoadRaffleContextAsync(
        Guid eventId,
        IRaffleRepository raffles,
        CancellationToken cancellationToken)
    {
        var raffleResult = await raffles.GetWithRoundsByEventIdAsync(eventId, cancellationToken);
        var withRounds = raffleResult.IsSuccess && raffleResult.Value.HasValue
            ? raffleResult.Value.Value
            : null;

        Dictionary<string, string> overrides = new(StringComparer.Ordinal);
        if (withRounds is not null)
        {
            var overridesResult = await raffles.ListOverridesAsync(withRounds.Raffle.Id, cancellationToken);
            if (overridesResult.IsSuccess)
            {
                overrides = overridesResult.Value.ToDictionary(
                    o => o.IdentityKey,
                    o => o.Decision,
                    StringComparer.Ordinal);
            }
        }

        var liveDraws = (withRounds?.Draws ?? []).Where(d => d.IsLive).ToList();
        var winnerKeys = liveDraws
            .Select(d => d.WinnerIdentityKey.Trim().ToLowerInvariant())
            .ToHashSet(StringComparer.Ordinal);

        var winnerCompanyKeys = liveDraws
            .Select(d => CompanyKey.Normalize(d.WinnerCompany))
            .Where(k => k.HasValue)
            .Select(k => k.Value)
            .ToHashSet(StringComparer.Ordinal);

        IReadOnlySet<string> linkedWinnerKeys = new HashSet<string>(StringComparer.Ordinal);
        if (withRounds is not null)
        {
            var linkedResult = await raffles.ListLinkedWinnerKeysAsync(withRounds.Raffle, cancellationToken);
            if (linkedResult.IsSuccess)
                linkedWinnerKeys = linkedResult.Value;
        }

        return new RaffleParticipantContext(withRounds, overrides, winnerKeys, winnerCompanyKeys, linkedWinnerKeys);
    }

    internal static RaffleParticipantDto MapToDto(
        RaffleParticipant participant,
        RaffleParticipantContext context)
    {
        context.Overrides.TryGetValue(participant.IdentityKey, out var manualDecision);
        var exclusionReason = ResolveExclusionReason(participant, manualDecision, context);

        var qualified = manualDecision switch
        {
            AttendeeOverrideDecision.Excluded => false,
            AttendeeOverrideDecision.Included => true,
            _ => exclusionReason is null,
        };

        return new RaffleParticipantDto
        {
            Id = participant.Id.ToString(),
            FullName = participant.FullName,
            FirstName = participant.FirstName,
            LastName = participant.LastName,
            Email = participant.Email,
            IdentityKey = participant.IdentityKey,
            Company = participant.Company,
            Department = participant.Department,
            Location = participant.Location,
            EmployeeCode = participant.EmployeeCode,
            Phone = participant.Phone,
            QrCode = participant.QrCode,
            TicketNumber = string.IsNullOrWhiteSpace(participant.TicketNumber) ? null : participant.TicketNumber,
            Tickets = participant.Tickets,
            CheckedIn = participant.CheckedIn,
            CheckedInAt = participant.CheckedInAt?.ToString("O"),
            CheckedInDoorName = participant.CheckedInDoorName,
            CheckedInByName = participant.CheckedInByName,
            Source = participant.Source,
            ParticipantType = participant.ParticipantType,
            Qualified = qualified,
            Override = manualDecision,
            ExclusionReason = exclusionReason,
        };
    }

    internal static string? ResolveExclusionReason(
        RaffleParticipant participant,
        string? manualDecision,
        RaffleParticipantContext context)
    {
        if (manualDecision == AttendeeOverrideDecision.Excluded)
            return "manually_excluded";

        var raffle = context.RaffleWithRounds?.Raffle;
        var requiresCheckIn = raffle?.RequiresCheckIn ?? true;

        if (requiresCheckIn && !participant.CheckedIn && manualDecision != AttendeeOverrideDecision.Included)
            return "not_checked_in";

        if ((raffle?.OnePrizePerPerson ?? true)
            && context.LiveWinnerIdentityKeys.Contains(participant.IdentityKey))
        {
            return "already_won";
        }

        // Ganó en un sorteo vinculado (mismo evento): tampoco entra a este bombo.
        if (context.LinkedWinnerIdentityKeys?.Contains(participant.IdentityKey) == true)
            return "won_in_linked_raffle";

        if (raffle?.OnePrizePerCompany ?? false)
        {
            var participantKey = CompanyKey.Normalize(participant.RuleGroup);
            if (participantKey.HasValue && context.LiveWinnerCompanyKeys.Contains(participantKey.Value))
                return "same_department";
        }

        return null;
    }

    internal static string ComputeDrumHash(IReadOnlyList<RaffleParticipantDto> eligible)
    {
        var canonical = string.Join('\n', eligible
            .OrderBy(p => p.Id, StringComparer.Ordinal)
            .ThenBy(p => p.Email, StringComparer.Ordinal)
            .ThenBy(p => p.EmployeeCode ?? string.Empty, StringComparer.Ordinal)
            .ThenBy(p => p.FullName, StringComparer.Ordinal)
            .Select(p => $"{p.Id}|{p.Email}|{p.EmployeeCode ?? string.Empty}|{p.Department ?? p.Company ?? string.Empty}"));

        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(canonical)));
    }

    internal static string ComputeDrawChainHash(string initialHash, IReadOnlyList<PrizeDraw> orderedDraws)
    {
        var current = initialHash;
        foreach (var draw in orderedDraws)
        {
            var payload = $"{current}|{draw.Id:D}|{draw.PrizeId:D}|{draw.WinnerAttendeeId:D}|{draw.DrawnAt:O}|{draw.RedemptionCode}|{draw.VoidedAt:O}";
            current = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(payload)));
        }

        return current;
    }

    internal sealed record RaffleParticipantContext(
        RaffleWithRounds? RaffleWithRounds,
        IReadOnlyDictionary<string, string> Overrides,
        IReadOnlySet<string> LiveWinnerIdentityKeys,
        IReadOnlySet<string> LiveWinnerCompanyKeys,
        IReadOnlySet<string>? LinkedWinnerIdentityKeys = null);

    private static async Task<IResult?> EnforceParticipantPlanLimitAsync(
        Guid eventId,
        IReadOnlyList<RaffleParticipantInput> incoming,
        bool replaceExisting,
        IRaffleParticipantRepository participants,
        IPlanLimitGuard planLimits,
        CancellationToken cancellationToken,
        bool bypassAccountFilter = false)
    {
        var validIncoming = incoming.Where(p => !string.IsNullOrWhiteSpace(p.FullName)).ToList();
        if (validIncoming.Count == 0)
            return null;

        // Todas las cargas con boletos pasan por aquí; 1 boleto o ninguno es el sorteo de siempre.
        if (validIncoming.Any(p => p.Tickets is > 1))
        {
            var weighted = await planLimits.EnsureWeightedTicketsAsync(eventId, cancellationToken);
            if (weighted.IsFailure)
                return weighted.Error.ToProblem();
        }

        int existingCount;
        int netNew;

        if (replaceExisting)
        {
            // Al reemplazar el padrón no hace falta leer las filas existentes: solo contar
            // identidades únicas entrantes.
            existingCount = 0;
            var seenCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var seenEmails = new HashSet<string>(StringComparer.Ordinal);
            netNew = 0;
            foreach (var item in validIncoming)
            {
                var code = string.IsNullOrWhiteSpace(item.EmployeeCode) ? null : item.EmployeeCode.Trim();
                var email = string.IsNullOrWhiteSpace(item.Email) ? null : item.Email.Trim().ToLowerInvariant();
                var isDuplicate = (code is not null && seenCodes.Contains(code))
                    || (email is not null && seenEmails.Contains(email));
                if (!isDuplicate)
                {
                    netNew++;
                    if (code is not null) seenCodes.Add(code);
                    if (email is not null) seenEmails.Add(email);
                }
            }
        }
        else if (validIncoming.Count == 1)
        {
            // Camino caliente (webhooks y registro público QR): COUNT(*) + búsqueda puntual en SQL
            // en vez de cargar todo el padrón en memoria.
            var countRes = await participants.CountByEventIdAsync(eventId, cancellationToken, bypassAccountFilter);
            if (countRes.IsFailure)
                return countRes.Error.ToProblem();
            existingCount = countRes.Value;

            var single = validIncoming[0];
            var lookupKey = !string.IsNullOrWhiteSpace(single.EmployeeCode)
                ? single.EmployeeCode.Trim()
                : single.Email?.Trim().ToLowerInvariant();
            var alreadyExists = false;
            if (!string.IsNullOrWhiteSpace(lookupKey))
            {
                var found = await participants.FindByLookupAsync(eventId, lookupKey, cancellationToken, bypassAccountFilter);
                if (found.IsFailure)
                    return found.Error.ToProblem();
                alreadyExists = found.Value.HasValue;
            }
            netNew = alreadyExists ? 0 : 1;
        }
        else
        {
            var existingResult = await participants.ListByEventIdAsync(eventId, cancellationToken, bypassAccountFilter);
            if (existingResult.IsFailure)
                return existingResult.Error.ToProblem();

            var existing = existingResult.Value;
            existingCount = existing.Count;
            var existingCodes = existing
                .Where(p => !string.IsNullOrWhiteSpace(p.EmployeeCode))
                .Select(p => p.EmployeeCode!.Trim())
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            var existingEmails = existing
                .Where(p => p.Email is not null)
                .Select(p => p.Email!)
                .ToHashSet(StringComparer.Ordinal);

            netNew = 0;
            foreach (var item in validIncoming)
            {
                var code = string.IsNullOrWhiteSpace(item.EmployeeCode) ? null : item.EmployeeCode.Trim();
                var email = string.IsNullOrWhiteSpace(item.Email) ? null : item.Email.Trim().ToLowerInvariant();
                var isExisting = (code is not null && existingCodes.Contains(code))
                    || (email is not null && existingEmails.Contains(email));
                if (!isExisting)
                {
                    netNew++;
                    if (code is not null)
                        existingCodes.Add(code);
                    if (email is not null)
                        existingEmails.Add(email);
                }
            }
        }

        var resultingTotal = existingCount + netNew;
        var check = await planLimits.CheckParticipantLimitAsync(eventId, resultingTotal, existingCount, cancellationToken);
        if (check.IsFailure)
            return check.Error.ToProblem();

        if (!check.Value.Allowed && check.Value.Limit is { } limit)
        {
            var remaining = check.Value.Remaining ?? 0;
            var error = AccountErrors.PlanParticipantLimit(limit, remaining);
            return Results.Problem(
                title: "Límite de participantes del plan alcanzado",
                detail: error.Message,
                statusCode: StatusCodes.Status409Conflict,
                extensions: new Dictionary<string, object?>
                {
                    ["code"] = error.Code,
                    ["limit"] = limit,
                    ["remaining"] = remaining,
                });
        }

        return null;
    }

    private static List<RaffleParticipantInput> ExtractWebhookParticipants(JsonElement root)
    {
        var list = new List<RaffleParticipantInput>();
        var arrayElement = root;

        if (root.ValueKind == JsonValueKind.Object)
        {
            if (TryGetPropertyIgnoreCase(root, "participants", out var participantsProp) && participantsProp.ValueKind == JsonValueKind.Array)
                arrayElement = participantsProp;
            else if (TryGetPropertyIgnoreCase(root, "data", out var dataProp) && dataProp.ValueKind == JsonValueKind.Array)
                arrayElement = dataProp;
            else if (TryGetPropertyIgnoreCase(root, "items", out var itemsProp) && itemsProp.ValueKind == JsonValueKind.Array)
                arrayElement = itemsProp;
            else
            {
                var single = ParseParticipant(root);
                if (single is not null)
                    list.Add(single);
                return list;
            }
        }

        if (arrayElement.ValueKind != JsonValueKind.Array)
            return list;

        foreach (var item in arrayElement.EnumerateArray())
        {
            if (item.ValueKind != JsonValueKind.Object)
                continue;
            var parsed = ParseParticipant(item);
            if (parsed is not null)
                list.Add(parsed);
        }

        return list;
    }

    private static RaffleParticipantInput? ParseParticipant(JsonElement obj)
    {
        var firstName = ReadString(obj, "firstName", "first_name", "nombres");
        var lastName = ReadString(obj, "lastName", "last_name", "apellido", "apellidos");
        var fullName = ReadString(obj, "fullName", "name", "nombre", "nombreCompleto")
            ?? (string.IsNullOrWhiteSpace($"{firstName} {lastName}") ? null : $"{firstName} {lastName}".Trim());
        var email = ReadString(obj, "email", "correo", "mail");
        var employeeCode = ReadString(obj, "employeeCode", "codigo", "code", "id");
        if (string.IsNullOrWhiteSpace(fullName) && string.IsNullOrWhiteSpace(email) && string.IsNullOrWhiteSpace(employeeCode))
            return null;

        return new RaffleParticipantInput(
            FullName: fullName ?? email ?? employeeCode!,
            Email: email,
            Company: ReadString(obj, "company", "empresa", "organization"),
            Department: ReadString(obj, "department", "departamento", "area"),
            EmployeeCode: employeeCode,
            Phone: ReadString(obj, "phone", "telefono", "celular"),
            QrCode: ReadString(obj, "qrCode", "qr"),
            CheckedIn: ReadBool(obj, "checkedIn", "asistencia", "presente"),
            FirstName: firstName,
            LastName: lastName,
            Location: ReadString(obj, "location", "ubicacion", "sucursal", "localidad", "oficina"),
            Tickets: ReadTickets(obj, "tickets", "boletos"));
    }

    private static bool TryGetPropertyIgnoreCase(JsonElement obj, string name, out JsonElement value)
    {
        foreach (var prop in obj.EnumerateObject())
        {
            if (string.Equals(prop.Name, name, StringComparison.OrdinalIgnoreCase))
            {
                value = prop.Value;
                return true;
            }
        }
        value = default;
        return false;
    }

    private static string? ReadString(JsonElement obj, params string[] candidates)
    {
        foreach (var candidate in candidates)
        {
            if (TryGetPropertyIgnoreCase(obj, candidate, out var prop) && prop.ValueKind == JsonValueKind.String)
            {
                var str = prop.GetString();
                if (!string.IsNullOrWhiteSpace(str))
                    return str.Trim();
            }
        }
        return null;
    }

    /// <summary>Nulo si no viene; 0 si viene pero no es un entero, para que la fila se rechace.</summary>
    private static int? ReadTickets(JsonElement obj, params string[] candidates)
    {
        foreach (var candidate in candidates)
        {
            if (!TryGetPropertyIgnoreCase(obj, candidate, out var prop) || prop.ValueKind == JsonValueKind.Null)
                continue;
            if (prop.ValueKind == JsonValueKind.Number)
                return prop.TryGetInt32(out var number) ? number : 0;
            return prop.ValueKind == JsonValueKind.String && int.TryParse(prop.GetString(), out var parsed) ? parsed : 0;
        }

        return null;
    }

    private static bool? ReadBool(JsonElement obj, params string[] candidates)
    {
        foreach (var candidate in candidates)
        {
            if (!TryGetPropertyIgnoreCase(obj, candidate, out var prop))
                continue;
            if (prop.ValueKind == JsonValueKind.True)
                return true;
            if (prop.ValueKind == JsonValueKind.False)
                return false;
            if (prop.ValueKind == JsonValueKind.String && bool.TryParse(prop.GetString(), out var parsed))
                return parsed;
        }
        return null;
    }
}

public sealed record RaffleParticipantInputDto(
    string? FullName = null,
    string? Email = null,
    string? Company = null,
    string? Department = null,
    string? EmployeeCode = null,
    string? Phone = null,
    string? QrCode = null,
    bool? CheckedIn = null,
    string? FirstName = null,
    string? LastName = null,
    string? Location = null,
    int? Tickets = null);

public sealed record ImportRaffleParticipantsHttpRequest(
    IReadOnlyList<RaffleParticipantInputDto>? Participants,
    bool? ReplaceExisting = null,
    bool? MarkCheckedIn = null,
    string? Source = null);

public sealed record CheckInRaffleParticipantHttpRequest(
    string? Code = null,
    string? RegistrationIdOrCode = null,
    string? QrCode = null,
    string? Email = null,
    string? EmployeeCode = null,
    bool? CheckedIn = true,
    // El sistema del cliente puede decir por qué puerta entró la persona.
    string? DoorName = null);

public sealed record BulkCheckInHttpRequest(bool CheckedIn);

public sealed record RemoveRaffleParticipantHttpRequest(string Email);

public sealed class RaffleParticipantDto
{
    public required string Id { get; init; }
    public int Tickets { get; init; }
    public required string FullName { get; init; }
    public string? FirstName { get; init; }
    public string? LastName { get; init; }
    /// <summary>Nulo si la persona entró solo con su ID.</summary>
    public string? Email { get; init; }

    /// <summary>La clave interna de la persona en el evento: con ella se la excluye o incluye a mano.</summary>
    public required string IdentityKey { get; init; }
    public string? Company { get; init; }
    public string? Department { get; init; }
    public string? Location { get; init; }
    public string? EmployeeCode { get; init; }
    public string? Phone { get; init; }
    public required string QrCode { get; init; }
    public string? TicketNumber { get; init; }
    public bool CheckedIn { get; init; }
    public string? CheckedInAt { get; init; }
    public string? CheckedInDoorName { get; init; }
    public string? CheckedInByName { get; init; }
    public string Source { get; init; } = "manual";

    /// <summary>El tipo de asistente que trajo la carga (<c>vip</c>, <c>prensa</c>…), en minúsculas; nulo si no lo trae.</summary>
    public string? ParticipantType { get; init; }
    public bool Qualified { get; init; }
    public string? Override { get; init; }
    public string? ExclusionReason { get; init; }
}

/// <summary>Lo que el webhook de importación le contesta al integrador: conteos y rechazos, sin datos del padrón.</summary>
public sealed record WebhookImportHttpResponse(
    int Imported,
    int Updated,
    int Total,
    IReadOnlyList<RaffleParticipantImportRejection> Rejected,
    int WeakQrCodes = 0);

/// <summary>Lo que el webhook de check-in contesta: el estado que quedó, sin datos de la persona.</summary>
public sealed record WebhookCheckInHttpResponse(bool CheckedIn, DateTimeOffset? CheckedInAt);

public sealed record ImportRaffleParticipantsHttpResponse(
    int Imported,
    int Updated,
    int Total,
    IReadOnlyList<RaffleParticipantDto> Participants,
    IReadOnlyList<RaffleParticipantImportRejection> Rejected,
    int WeakQrCodes = 0);

public sealed record RaffleAuditEntryHttpResponse(
    Guid DrawId,
    Guid PrizeId,
    string PrizeName,
    int RoundNumber,
    string RoundName,
    Guid WinnerAttendeeId,
    string WinnerName,
    string? WinnerCompany,
    DateTimeOffset DrawnAt,
    int EligiblePoolSize,
    string RedemptionCode,
    string? VoidCode,
    DateTimeOffset? VoidedAt);

public sealed record RaffleAuditSummaryHttpResponse(
    Guid EventId,
    string RaffleState,
    string DrumHash,
    string DrawChainHash,
    int TotalEligible,
    int TotalDraws,
    DateTimeOffset GeneratedAt,
    IReadOnlyList<RaffleAuditEntryHttpResponse> Entries);
