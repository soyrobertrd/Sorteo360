using Asp.Versioning;
using CSharpFunctionalExtensions;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Files;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Invoices;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.InvoiceEndpoints;

public sealed record InvoicePromoInfo(
    string EventName,
    decimal? AmountPerTicket,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string TermsText,
    bool IsOpen);

public sealed record InvoiceSubmittedResponse(string TrackingCode);

public sealed class SubmitInvoiceRequest
{
    public IFormFile? File { get; init; }
    public string? Ncf { get; init; }
    public decimal? Amount { get; init; }
    public string? FullName { get; init; }
    public string? Cedula { get; init; }
    public string? Phone { get; init; }
    public string? Email { get; init; }
    public bool ConsentAccepted { get; init; }
}

public sealed record ApproveInvoiceRequest(string? Ncf, decimal? Amount, bool ConfirmHolder = false);

public sealed record ApproveInvoiceResponse(int Tickets);

public sealed record RejectInvoiceRequest(string? Reason);

/// <summary>Sorteo por facturas (S4): portal público con foto y cola de validación del organizador.</summary>
public sealed class InvoiceEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var portal = app.MapGroup("v{version:apiVersion}/invoice-promos/{eventId:guid}")
            .WithApiVersionSet(versionSet)
            .WithTags("Invoices")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        portal.MapGet("", GetInfo)
            .MapToApiVersion(1)
            .WithName("GetInvoicePromoInfo")
            .WithSummary("Público: las reglas y bases de la promoción por facturas.")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.Invoices)
            .Produces<InvoicePromoInfo>();

        portal.MapPost("submissions", Submit)
            .MapToApiVersion(1)
            .WithName("SubmitInvoice")
            .WithSummary("Público: envía la foto y los datos de una factura para revisión.")
            .AllowAnonymous()
            .DisableAntiforgery()
            .WithMetadata(new RequestSizeLimitAttribute(InvoiceRules.MaxFileBytes + (64 * 1024)))
            .RequireRateLimiting(PublicRateLimits.Invoices)
            .Produces<InvoiceSubmittedResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        portal.MapGet("submissions/{trackingCode}", GetStatus)
            .MapToApiVersion(1)
            .WithName("GetInvoiceStatus")
            .WithSummary("Público: estado de una factura por su código de seguimiento.")
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.Invoices)
            .Produces<InvoiceStatusView>();

        var console = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}")
            .WithApiVersionSet(versionSet)
            .WithTags("Invoices")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        console.MapGet("invoice-promo", GetPromo)
            .MapToApiVersion(1)
            .WithName("GetInvoicePromo")
            .WithSummary("La promoción por facturas del evento.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<InvoicePromo>();

        console.MapPut("invoice-promo", SavePromo)
            .MapToApiVersion(1)
            .WithName("SaveInvoicePromo")
            .WithSummary("Guarda la vigencia, las bases y las alertas de la promoción.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<InvoicePromo>()
            .ProducesProblem(StatusCodes.Status400BadRequest);

        console.MapGet("invoices", List)
            .MapToApiVersion(1)
            .WithName("ListInvoices")
            .WithSummary("Cola de validación: pending, approved, rejected o suspicious.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<InvoiceQueue>();

        console.MapGet("invoices/{invoiceId:guid}/file", GetFile)
            .MapToApiVersion(1)
            .WithName("GetInvoiceFile")
            .WithSummary("La foto o el PDF de una factura.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status200OK);

        console.MapPost("invoices/{invoiceId:guid}/approve", Approve)
            .MapToApiVersion(1)
            .WithName("ApproveInvoice")
            .WithSummary("Aprueba una factura (con NCF y monto corregidos) y asigna sus boletos.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces<ApproveInvoiceResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);

        console.MapPost("invoices/{invoiceId:guid}/reject", Reject)
            .MapToApiVersion(1)
            .WithName("RejectInvoice")
            .WithSummary("Rechaza una factura con un motivo que verá quien la envió.")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status409Conflict);
    }

    /// <summary>El evento público con la función activa y su promoción configurada.</summary>
    private static async Task<(InvoiceContext? Context, InvoicePromo? Promo, IResult? Error)> OpenPortalAsync(
        Guid eventId, IInvoiceRepository invoices, IPlanLimitGuard planLimits, CancellationToken ct)
    {
        var context = await invoices.ResolvePublicAsync(eventId, ct);
        if (context.IsFailure)
            return (null, null, context.Error.ToProblem());
        if (context.Value.HasNoValue)
            return (null, null, InvoiceErrors.PromoNotFound().ToProblem());

        var feature = await planLimits.EnsureInvoicePortalAsync(context.Value.Value.AccountId, ct);
        if (feature.IsFailure)
            return (null, null, feature.Error.ToProblem());

        var promo = await invoices.GetPromoAsync(context.Value.Value.RosterId, ct);
        if (promo.IsFailure)
            return (null, null, promo.Error.ToProblem());
        return promo.Value.HasNoValue
            ? (null, null, InvoiceErrors.PromoNotFound().ToProblem())
            : (context.Value.Value, promo.Value.Value, null);
    }

    private static async Task<IResult> GetInfo(
        [FromRoute] Guid eventId,
        [FromServices] IInvoiceRepository invoices,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] TimeProvider clock,
        CancellationToken ct)
    {
        var (context, promo, error) = await OpenPortalAsync(eventId, invoices, planLimits, ct);
        if (error is not null)
            return error;

        var rule = await entries.GetRuleAsync(context!.RosterId, ct);
        return rule.IsFailure
            ? rule.Error.ToProblem()
            : Results.Ok(new InvoicePromoInfo(
                context.EventName,
                rule.Value.HasValue ? rule.Value.Value.AmountPerTicket : null,
                promo!.StartsAt,
                promo.EndsAt,
                promo.TermsText,
                promo.IsOpen(clock.GetUtcNow())));
    }

    private static async Task<IResult> Submit(
        [FromRoute] Guid eventId,
        [FromForm] SubmitInvoiceRequest request,
        [FromServices] IInvoiceRepository invoices,
        [FromServices] InvoiceSubmissionService submissions,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] TimeProvider clock,
        CancellationToken ct)
    {
        var (context, promo, error) = await OpenPortalAsync(eventId, invoices, planLimits, ct);
        if (error is not null)
            return error;

        var now = clock.GetUtcNow();
        if (!promo!.IsOpen(now))
            return InvoiceErrors.Closed().ToProblem();

        var (errors, invoice) = InvoiceRules.Validate(
            new InvoiceSubmissionInput(
                request.Ncf, request.Amount, request.FullName, request.Cedula, request.Phone, request.Email, request.ConsentAccepted),
            context!.RosterId,
            now);
        if (request.File is not { Length: > 0 and <= InvoiceRules.MaxFileBytes })
            errors["file"] = ["Adjunta la foto o el PDF de la factura (máximo 8 MB)."];
        if (errors.Count > 0 || invoice is null)
            return Results.ValidationProblem(errors, extensions: new Dictionary<string, object?> { ["code"] = "INVOICE_INVALID" });

        await using var content = request.File!.OpenReadStream();
        var submitted = await submissions.SubmitAsync(
            invoice, context.AccountId, content, request.File.FileName, request.File.ContentType, ct);
        return submitted.IsFailure
            ? submitted.Error.ToProblem()
            : Results.Ok(new InvoiceSubmittedResponse(invoice.TrackingCode));
    }

    private static async Task<IResult> GetStatus(
        [FromRoute] Guid eventId,
        [FromRoute] string trackingCode,
        [FromServices] IInvoiceRepository invoices,
        [FromServices] IPlanLimitGuard planLimits,
        CancellationToken ct)
    {
        var (context, _, error) = await OpenPortalAsync(eventId, invoices, planLimits, ct);
        if (error is not null)
            return error;

        var status = await invoices.GetStatusAsync(context!.RosterId, trackingCode.Trim().ToUpperInvariant(), ct);
        if (status.IsFailure)
            return status.Error.ToProblem();
        return status.Value.HasValue ? Results.Ok(status.Value.Value) : InvoiceErrors.NotFound().ToProblem();
    }

    /// <summary>El padrón del evento, solo si es de la cuenta de la sesión.</summary>
    private static async Task<(Guid RosterId, IResult? Error)> RosterAsync(
        Guid eventId, IRaffleEntryRepository entries, CancellationToken ct)
    {
        var roster = await entries.ResolveRosterAsync(eventId, null, ct);
        if (roster.IsFailure)
            return (Guid.Empty, roster.Error.ToProblem());
        return roster.Value.HasNoValue
            ? (Guid.Empty, new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem())
            : (roster.Value.Value, null);
    }

    private static async Task<IResult> GetPromo(
        [FromRoute] Guid eventId,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] IInvoiceRepository invoices,
        CancellationToken ct)
    {
        var (rosterId, error) = await RosterAsync(eventId, entries, ct);
        if (error is not null)
            return error;

        var promo = await invoices.GetPromoAsync(rosterId, ct);
        if (promo.IsFailure)
            return promo.Error.ToProblem();
        return promo.Value.HasValue ? Results.Ok(promo.Value.Value) : InvoiceErrors.PromoNotFound().ToProblem();
    }

    private static async Task<IResult> SavePromo(
        [FromRoute] Guid eventId,
        [FromBody] InvoicePromo promo,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] IInvoiceRepository invoices,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] ICurrentAccount account,
        [FromServices] ICurrentUser currentUser,
        [FromServices] TimeProvider clock,
        CancellationToken ct)
    {
        var errors = InvoiceRules.Validate(promo);
        if (errors.Count > 0)
            return Results.ValidationProblem(errors);

        var (rosterId, error) = await RosterAsync(eventId, entries, ct);
        if (error is not null)
            return error;

        var feature = await planLimits.EnsureInvoicePortalAsync(account.AccountId, ct);
        if (feature.IsFailure)
            return feature.Error.ToProblem();

        var saved = await invoices.SavePromoAsync(rosterId, promo, currentUser.Id, clock.GetUtcNow(), ct);
        return saved.IsFailure ? saved.Error.ToProblem() : Results.Ok(saved.Value);
    }

    private static async Task<IResult> List(
        [FromRoute] Guid eventId,
        [FromQuery] string? status,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] IInvoiceRepository invoices,
        CancellationToken ct)
    {
        var (rosterId, error) = await RosterAsync(eventId, entries, ct);
        if (error is not null)
            return error;

        var queue = await invoices.ListAsync(rosterId, status ?? InvoiceStatus.Pending, ct);
        return queue.IsFailure ? queue.Error.ToProblem() : Results.Ok(queue.Value);
    }

    private static async Task<IResult> GetFile(
        [FromRoute] Guid eventId,
        [FromRoute] Guid invoiceId,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] IInvoiceRepository invoices,
        [FromServices] IFileService files,
        CancellationToken ct)
    {
        var (rosterId, error) = await RosterAsync(eventId, entries, ct);
        if (error is not null)
            return error;

        var fileId = await invoices.GetFileIdAsync(rosterId, invoiceId, ct);
        if (fileId.IsFailure)
            return fileId.Error.ToProblem();
        if (fileId.Value.HasNoValue)
            return InvoiceErrors.NotFound().ToProblem();

        var content = await files.OpenContentAsync(fileId.Value.Value, ct);
        if (content.IsFailure)
            return content.Error.ToProblem();
        return content.Value.HasValue
            ? Results.Stream(content.Value.Value.Content, content.Value.Value.File.ContentType)
            : InvoiceErrors.NotFound().ToProblem();
    }

    private static async Task<IResult> Approve(
        [FromRoute] Guid eventId,
        [FromRoute] Guid invoiceId,
        [FromBody] ApproveInvoiceRequest request,
        HttpContext httpContext,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] IInvoiceRepository invoices,
        [FromServices] IPlanLimitGuard planLimits,
        [FromServices] ICurrentAccount account,
        [FromServices] ICurrentUser currentUser,
        [FromServices] TimeProvider clock,
        CancellationToken ct)
    {
        var ncf = InvoiceRules.NormalizeNcf(request.Ncf);
        if (ncf is null || !InvoiceRules.IsValidAmount(request.Amount))
        {
            return Results.ValidationProblem(
                new Dictionary<string, string[]> { ["ncf"] = ["Revisa el NCF y el monto."] },
                extensions: new Dictionary<string, object?> { ["code"] = "INVOICE_INVALID" });
        }

        var (rosterId, error) = await RosterAsync(eventId, entries, ct);
        if (error is not null)
            return error;

        var feature = await planLimits.EnsureInvoicePortalAsync(account.AccountId, ct);
        if (feature.IsFailure)
            return feature.Error.ToProblem();
        var limit = await planLimits.CheckParticipantLimitAsync(rosterId, 0, 0, ct);
        if (limit.IsFailure)
            return limit.Error.ToProblem();

        var tickets = await invoices.ApproveAsync(
            rosterId, invoiceId, ncf, request.Amount!.Value, request.ConfirmHolder, currentUser.Id,
            EventEndpoints.DoorEndpoints.OperatorName(httpContext.User) ?? "organizador",
            limit.Value.Limit, clock.GetUtcNow(), ct);
        return tickets.IsFailure ? tickets.Error.ToProblem() : Results.Ok(new ApproveInvoiceResponse(tickets.Value));
    }

    private static async Task<IResult> Reject(
        [FromRoute] Guid eventId,
        [FromRoute] Guid invoiceId,
        [FromBody] RejectInvoiceRequest request,
        [FromServices] IRaffleEntryRepository entries,
        [FromServices] InvoiceSubmissionService submissions,
        [FromServices] ICurrentUser currentUser,
        [FromServices] TimeProvider clock,
        CancellationToken ct)
    {
        var reason = request.Reason?.Trim();
        if (reason is not { Length: > 0 and <= 200 })
        {
            return Results.ValidationProblem(
                new Dictionary<string, string[]> { ["reason"] = ["El motivo es obligatorio (hasta 200 caracteres)."] },
                extensions: new Dictionary<string, object?> { ["code"] = "INVOICE_INVALID" });
        }

        var (rosterId, error) = await RosterAsync(eventId, entries, ct);
        if (error is not null)
            return error;

        var rejected = await submissions.RejectAsync(rosterId, invoiceId, reason, currentUser.Id, clock.GetUtcNow(), ct);
        return rejected.IsFailure ? rejected.Error.ToProblem() : Results.NoContent();
    }
}
