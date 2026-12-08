using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.EventEndpoints;

/// <summary>
/// Las conexiones del evento con el sistema del cliente: la consulta por código (la usa la puerta
/// cuando no encuentra a alguien) y la lista por enlace (JSON o CSV, a mano o cada cierto tiempo).
/// El secreto se escribe pero nunca se devuelve: la respuesta solo dice si hay uno.
/// </summary>
public sealed class ConnectorEndpoints : IEndpoint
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

        var group = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/connectors")
            .WithApiVersionSet(versionSet)
            .WithTags("Connectors")
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("", List)
            .MapToApiVersion(1)
            .WithName("ListEventConnectors")
            .WithSummary("Lista las conexiones del evento con el sistema del cliente.")
            .Produces<IReadOnlyList<ConnectorResponse>>();

        group.MapPut("{kind}", Save)
            .MapToApiVersion(1)
            .WithName("SaveEventConnector")
            .WithSummary("Crea o reemplaza la conexión lookup o roster_url.")
            .WithDescription("Solo https. secret nulo conserva el guardado y vacío lo borra; guardar uno exige Connectors__SecretKey (CONNECTOR_SECRET_KEY_MISSING).")
            .Produces<ConnectorResponse>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        group.MapDelete("{kind}", Delete)
            .MapToApiVersion(1)
            .WithName("DeleteEventConnector")
            .WithSummary("Borra una conexión.")
            .Produces(StatusCodes.Status204NoContent);

        group.MapPost("{kind}/test", Test)
            .MapToApiVersion(1)
            .WithName("TestEventConnector")
            .WithSummary("Prueba la conexión guardada: la respuesta cruda y las personas que se entienden.")
            .Produces<ConnectorTestResult>();

        group.MapPost("roster_url/sync", Sync)
            .MapToApiVersion(1)
            .WithName("SyncEventConnectorRoster")
            .WithSummary("Trae ahora la lista del enlace y la suma a la del evento (no borra a nadie).")
            .Produces<ConnectorSyncResponse>()
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
    }

    private static async Task<IResult> List([FromRoute] Guid eventId, [FromServices] ConnectorService service, CancellationToken ct)
    {
        var result = await service.ListAsync(eventId, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value.Select(ConnectorResponse.From).ToList());
    }

    private static async Task<IResult> Save(
        [FromRoute] Guid eventId, [FromRoute] string kind, [FromBody] ConnectorInput request,
        [FromServices] ConnectorService service, CancellationToken ct)
    {
        var result = await service.SaveAsync(eventId, kind, request, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(ConnectorResponse.From(result.Value));
    }

    private static async Task<IResult> Delete(
        [FromRoute] Guid eventId, [FromRoute] string kind, [FromServices] ConnectorService service, CancellationToken ct)
    {
        var result = await service.DeleteAsync(eventId, kind, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.NoContent();
    }

    private static async Task<IResult> Test(
        [FromRoute] Guid eventId, [FromRoute] string kind, [FromBody] ConnectorTestRequest? request,
        [FromServices] ConnectorService service, CancellationToken ct)
    {
        var result = await service.TestAsync(eventId, kind, request?.SampleCode, ct);
        return result.IsFailure ? result.Error.ToProblem() : Results.Ok(result.Value);
    }

    private static async Task<IResult> Sync([FromRoute] Guid eventId, [FromServices] ConnectorService service, CancellationToken ct)
    {
        var result = await service.SyncNowAsync(eventId, ct);
        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(new ConnectorSyncResponse(result.Value.Imported, result.Value.Updated, result.Value.Total));
    }
}

public sealed record ConnectorTestRequest(string? SampleCode);

public sealed record ConnectorSyncResponse(int Imported, int Updated, int Total);

public sealed record ConnectorResponse(
    Guid Id,
    string Kind,
    string UrlTemplate,
    string AuthType,
    string? AuthHeaderName,
    bool HasSecret,
    ConnectorMapping Mapping,
    int? IntervalMinutes,
    DateTimeOffset? LastSyncAt,
    string? LastStatus)
{
    public static ConnectorResponse From(Connector c) => new(
        c.Id, c.Kind, c.UrlTemplate, c.AuthType, c.AuthHeaderName, c.HasSecret, c.Mapping,
        c.IntervalMinutes, c.LastSyncAt, c.LastStatus);
}
