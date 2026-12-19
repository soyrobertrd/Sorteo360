using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Referrals;
using Sorteo360.Events.Web.Configuration;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class ReferralEndpoints : IEndpoint
{
    public sealed record RegisterReferralRequest(
        string ReferrerCode,
        string FullName,
        string Email,
        string? Phone = null,
        string? Company = null);

    public sealed record RegisterReferralResponse(
        Guid EventId,
        string ReferrerName,
        int BonusTicketsAwarded,
        int ReferrerTotalTickets);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/public/events/{eventId:guid}/referrals", HandleRegisterReferralAsync)
            .WithSummary("Registra a una persona referida.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .AllowAnonymous()
            .RequireRateLimiting(PublicRateLimits.EventRegistration)
            .WithTags("Referrals");
    }

    private static async Task<IResult> HandleRegisterReferralAsync(
        Guid eventId,
        [FromBody] RegisterReferralRequest request,
        IEventRepository events,
        EventReadScope readScope,
        IRaffleParticipantRepository participants,
        IFeatureSwitchRepository switches,
        IModalityStateStore store,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.ReferrerCode)
            || string.IsNullOrWhiteSpace(request.FullName)
            || string.IsNullOrWhiteSpace(request.Email))
        {
            return new BaseError(
                "Debe indicar el código de quien refiere, nombre completo y correo del referido.",
                "REFERRAL_INVALID_INPUT",
                ErrorKind.Invalid).ToProblem();
        }

        readScope.AllAccounts = true;
        var ev = await events.GetByIdAsync(eventId, cancellationToken);
        if (ev.IsFailure)
            return ev.Error.ToProblem();
        if (ev.Value.HasNoValue)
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

        var referrerLookup = await participants.FindByLookupAsync(
            eventId,
            request.ReferrerCode,
            cancellationToken,
            bypassAccountFilter: true);

        if (referrerLookup.IsFailure)
            return referrerLookup.Error.ToProblem();

        if (referrerLookup.Value.HasNoValue)
        {
            return new BaseError(
                "El enlace de referido no corresponde a un participante válido de este evento.",
                "REFERRER_NOT_FOUND",
                ErrorKind.NotFound).ToProblem();
        }

        var referrer = referrerLookup.Value.Value;
        var validation = ReferralRules.ValidateReferral(referrer.Email, request.Email, referrer.Tickets);
        if (validation.IsFailure)
            return validation.Error.ToProblem();

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var alreadyExists = await participants.ExistsByEmailAsync(
            eventId,
            normalizedEmail,
            cancellationToken,
            bypassAccountFilter: true);

        if (alreadyExists.IsFailure)
            return alreadyExists.Error.ToProblem();

        if (alreadyExists.Value)
        {
            return new BaseError(
                "Este correo ya está registrado en el evento.",
                "REFERRAL_ALREADY_REGISTERED",
                ErrorKind.Conflict).ToProblem();
        }

        var import = await participants.ImportAsync(
            eventId,
            [new RaffleParticipantInput(
                FullName: request.FullName.Trim(),
                Email: normalizedEmail,
                Phone: request.Phone?.Trim(),
                Company: request.Company?.Trim(),
                Department: "Referido",
                Location: $"ref:{referrer.Id:N}",
                EmployeeCode: null,
                Tickets: 1)],
            replaceExisting: false,
            markCheckedIn: true,
            source: "referred",
            now: clock.GetUtcNow(),
            cancellationToken: cancellationToken,
            bypassAccountFilter: true,
            preserveExisting: true);

        if (import.IsFailure)
            return import.Error.ToProblem();

        var bonus = ReferralRules.BonusTicketsToAward(referrer.Tickets);
        var newTotal = referrer.Tickets;

        if (bonus > 0 && !string.IsNullOrWhiteSpace(referrer.Email))
        {
            var added = await participants.AddTicketsAsync(
                eventId,
                referrer.Email,
                referrer.FullName,
                referrer.Department ?? "Referido",
                bonus,
                source: "referral_bonus",
                now: clock.GetUtcNow(),
                cancellationToken: cancellationToken,
                bypassAccountFilter: true,
                allowOverPlanLimit: true);
            if (added.IsFailure)
                return added.Error.ToProblem();
            newTotal = added.Value;
        }
        else if (bonus > 0)
        {
            newTotal = Math.Min(referrer.Tickets + bonus, Sorteo360.Events.Core.Raffles.RaffleParticipant.MaxTickets);
            var bonusImport = await participants.ImportAsync(
                eventId,
                [new RaffleParticipantInput(
                    FullName: referrer.FullName,
                    Email: referrer.Email,
                    Phone: referrer.Phone,
                    Company: referrer.Company,
                    Department: referrer.Department,
                    Location: referrer.Location,
                    EmployeeCode: referrer.EmployeeCode,
                    Tickets: newTotal)],
                replaceExisting: false,
                markCheckedIn: referrer.CheckedIn,
                source: "referral_bonus",
                now: clock.GetUtcNow(),
                cancellationToken: cancellationToken,
                bypassAccountFilter: true,
                allowOverPlanLimit: true);
            if (bonusImport.IsFailure)
                return bonusImport.Error.ToProblem();
        }

        return Results.Ok(new RegisterReferralResponse(
            EventId: eventId,
            // El nombre solo se devuelve a quien presenta el código QR; un correo o un ID se adivinan.
            ReferrerName: string.Equals(referrer.QrCode, request.ReferrerCode.Trim(), StringComparison.OrdinalIgnoreCase)
                ? referrer.FullName
                : string.Empty,
            BonusTicketsAwarded: bonus,
            ReferrerTotalTickets: newTotal));
    }
}
