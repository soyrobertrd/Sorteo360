using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.EventEndpoints;

/// <summary>Paquete Navidad: plantilla corporativa de fiesta, angelito y rifa de empleados (Oct–Nov 2027).</summary>
public sealed class ChristmasPresetEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapGet("v{version:apiVersion}/events/presets/christmas-party", HandleGetPreset)
            .WithSummary("La plantilla de evento para la fiesta de Navidad.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.EventsWrite)
            .WithTags("Events");
    }

    private static IResult HandleGetPreset() => Results.Ok(new
    {
        PresetKey = "christmas-party",
        SuggestedTitle = "Fiesta Navideña Corporativa",
        Modules = new[] { "walk_ins", "door_qr", "secret_santa" },
        Branding = new
        {
            PrimaryColor = "#7F1D1D",
            AccentColor = "#D97706",
            Theme = "navidad",
        },
        Raffle = new
        {
            VisualStyle = RaffleVisualStyle.MysteryBoxes,
            OnePrizePerPerson = true,
            RequiresPresenceConfirmation = true,
            SuggestedRounds = new[]
            {
                new { Name = "Ronda de Bienvenida (Early Bird)", Prizes = new[] { "Bono Supermercado RD$5,000", "Tarjeta de Regalo RD$5,000" } },
                new { Name = "Premios Intermedios", Prizes = new[] { " Fin de Semana en Resort", "Televisor Smart 55\"" } },
                new { Name = "Gran Premio Navideño", Prizes = new[] { "Gran Bono Navideño RD$100,000" } },
            },
        },
        SecretSanta = new
        {
            SuggestedBudget = "RD$1,500",
            AllowWishlist = true,
            AllowDepartmentExclusions = true,
        },
    });
}
