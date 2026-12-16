using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Privacy;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.AccountEndpoints;

public sealed class PrivacyEndpoints : IEndpoint
{
    public sealed record ErasePersonRequest(string Email);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<IPrivacyRepository, PrivacyRepository>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("v{version:apiVersion}/privacy/export", HandleExportAsync)
            .WithSummary("Exporta los datos personales de una persona (Ley 172-13).")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.UsersManage)
            .WithTags("Privacy");

        app.MapPost("v{version:apiVersion}/privacy/erase", HandleEraseAsync)
            .WithSummary("Borra los datos personales de una persona (Ley 172-13).")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.UsersManage)
            .WithTags("Privacy");
    }

    private static async Task<IResult> HandleExportAsync(
        [FromQuery] string? email,
        IPrivacyRepository privacy,
        CancellationToken cancellationToken)
    {
        var normalized = NormalizeEmail(email);
        if (normalized is null)
            return InvalidEmail();

        var export = await privacy.ExportByEmailAsync(normalized, cancellationToken);
        return Results.Ok(export);
    }

    private static async Task<IResult> HandleEraseAsync(
        [FromBody] ErasePersonRequest request,
        IPrivacyRepository privacy,
        CancellationToken cancellationToken)
    {
        var normalized = NormalizeEmail(request.Email);
        if (normalized is null)
            return InvalidEmail();

        var result = await privacy.EraseByEmailAsync(normalized, cancellationToken);
        return Results.Ok(result);
    }

    private static string? NormalizeEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email))
            return null;
        var trimmed = email.Trim().ToLowerInvariant();
        return trimmed.Contains('@') ? trimmed : null;
    }

    private static IResult InvalidEmail() =>
        new BaseError("Debe indicar un correo electrónico válido.", "PRIVACY_INVALID_EMAIL", ErrorKind.Invalid).ToProblem();
}
