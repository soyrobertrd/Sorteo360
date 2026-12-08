using System.Collections.Concurrent;
using System.Text.Json;
using System.Threading.Channels;
using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// El canal en vivo del sorteo entre computadoras y teléfonos: la consola publica lo que se ve
/// (estado) y el control remoto del presentador manda órdenes (sortear, siguiente premio). Lo
/// escuchan la consola, el control remoto y la pantalla del premio por Server-Sent Events.
/// <para>
/// shortcut: el canal vive en la memoria de esta instancia; con varias instancias de events-service
/// pasarlo a Postgres LISTEN/NOTIFY.
/// </para>
/// </summary>
public sealed class RaffleScreenHub
{
    public const int MaxMessageLength = 32 * 1024;

    private sealed class Room
    {
        public string? LastState;
        public readonly ConcurrentDictionary<Guid, Channel<string>> Listeners = new();
    }

    private readonly ConcurrentDictionary<Guid, Room> _rooms = new();

    private Room RoomOf(Guid eventId) => _rooms.GetOrAdd(eventId, _ => new Room());

    /// <summary>Un evento SSE ya armado: <c>event: {tipo}</c> y una línea de datos.</summary>
    private static string Sse(string type, string json) => $"event: {type}\ndata: {json}\n\n";

    public void Publish(Guid eventId, string type, string json)
    {
        var room = RoomOf(eventId);
        if (type == "state")
            room.LastState = json;
        var message = Sse(type, json);
        foreach (var listener in room.Listeners.Values)
            listener.Writer.TryWrite(message);
    }

    public (Guid Id, ChannelReader<string> Reader, string? LastState) Subscribe(Guid eventId)
    {
        var room = RoomOf(eventId);
        // Un oyente lento pierde mensajes viejos, nunca frena a los demás.
        var channel = Channel.CreateBounded<string>(new BoundedChannelOptions(64)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
        });
        var id = Guid.NewGuid();
        room.Listeners[id] = channel;
        return (id, channel.Reader, room.LastState is null ? null : Sse("state", room.LastState));
    }

    public void Unsubscribe(Guid eventId, Guid listenerId)
    {
        if (_rooms.TryGetValue(eventId, out var room))
            room.Listeners.TryRemove(listenerId, out _);
    }
}

public sealed class RaffleScreenEndpoints : IEndpoint
{
    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton<RaffleScreenHub>();
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var group = app.MapGroup("v{version:apiVersion}/events/{eventId:guid}/raffle/screen")
            .WithApiVersionSet(versionSet)
            .WithTags("Raffles")
            .RequireAuthorization(AuthorizationPolicies.RafflesDraw)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("state", PostState)
            .MapToApiVersion(1)
            .WithName("PublishRaffleScreenState")
            .WithSummary("La consola publica lo que muestra la pantalla del sorteo, para el control remoto y la pantalla del premio.")
            .Produces(StatusCodes.Status202Accepted)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapPost("command", PostCommand)
            .MapToApiVersion(1)
            .WithName("SendRaffleScreenCommand")
            .WithSummary("El control remoto manda una orden a la consola: sortear, siguiente premio o elegir un grupo.")
            .Produces(StatusCodes.Status202Accepted)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        group.MapGet("stream", Stream)
            .MapToApiVersion(1)
            .WithName("StreamRaffleScreen")
            .WithSummary("El canal en vivo del sorteo (Server-Sent Events): eventos state y command.")
            .Produces(StatusCodes.Status200OK, contentType: "text/event-stream");
    }

    private static async Task<IResult> PostState(
        [FromRoute] Guid eventId,
        HttpRequest request,
        [FromServices] RaffleScreenHub hub,
        [FromServices] IEventRepository events,
        CancellationToken cancellationToken) =>
        await PublishAsync(eventId, "state", request, hub, events, cancellationToken);

    private static async Task<IResult> PostCommand(
        [FromRoute] Guid eventId,
        HttpRequest request,
        [FromServices] RaffleScreenHub hub,
        [FromServices] IEventRepository events,
        CancellationToken cancellationToken) =>
        await PublishAsync(eventId, "command", request, hub, events, cancellationToken);

    private static async Task<IResult> PublishAsync(
        Guid eventId,
        string type,
        HttpRequest request,
        RaffleScreenHub hub,
        IEventRepository events,
        CancellationToken cancellationToken)
    {
        if (!await VisibleAsync(eventId, events, cancellationToken))
            return Results.NotFound();

        using var reader = new StreamReader(request.Body);
        var body = await reader.ReadToEndAsync(cancellationToken);
        if (body.Length > RaffleScreenHub.MaxMessageLength || !IsJsonObject(body))
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["body"] = ["Se espera un objeto JSON de hasta 32 KB."],
            });

        hub.Publish(eventId, type, body);
        return Results.Accepted();
    }

    private static async Task Stream(
        [FromRoute] Guid eventId,
        HttpContext context,
        [FromServices] RaffleScreenHub hub,
        [FromServices] IEventRepository events,
        CancellationToken cancellationToken)
    {
        if (!await VisibleAsync(eventId, events, cancellationToken))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }

        context.Response.Headers.ContentType = "text/event-stream";
        context.Response.Headers.CacheControl = "no-cache";
        // El proxy (nginx, Caddy) no debe juntar los eventos.
        context.Response.Headers["X-Accel-Buffering"] = "no";

        var (id, reader, last) = hub.Subscribe(eventId);
        try
        {
            await context.Response.WriteAsync(": conectado\n\n", cancellationToken);
            if (last is not null)
                await context.Response.WriteAsync(last, cancellationToken);
            await context.Response.Body.FlushAsync(cancellationToken);

            while (!cancellationToken.IsCancellationRequested)
            {
                // Un latido cada 20 s mantiene viva la conexión a través de los proxies.
                using var heartbeat = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                heartbeat.CancelAfter(TimeSpan.FromSeconds(20));
                try
                {
                    var message = await reader.ReadAsync(heartbeat.Token);
                    await context.Response.WriteAsync(message, cancellationToken);
                }
                catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
                {
                    await context.Response.WriteAsync(": latido\n\n", cancellationToken);
                }
                await context.Response.Body.FlushAsync(cancellationToken);
            }
        }
        catch (OperationCanceledException)
        {
            // Se cerró la pestaña: nada que hacer.
        }
        finally
        {
            hub.Unsubscribe(eventId, id);
        }
    }

    /// <summary>El evento existe y es de la cuenta de quien llama (el repositorio filtra por cuenta).</summary>
    private static async Task<bool> VisibleAsync(Guid eventId, IEventRepository events, CancellationToken cancellationToken)
    {
        var status = await events.GetStatusAsync(eventId, cancellationToken);
        return status.IsSuccess && status.Value.HasValue;
    }

    private static bool IsJsonObject(string body)
    {
        try
        {
            using var doc = JsonDocument.Parse(body);
            return doc.RootElement.ValueKind == JsonValueKind.Object;
        }
        catch (JsonException)
        {
            return false;
        }
    }
}
