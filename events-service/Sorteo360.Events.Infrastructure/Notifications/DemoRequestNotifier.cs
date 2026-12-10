using System.Globalization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Sorteo360.Events.Core.DemoRequests;

namespace Sorteo360.Events.Infrastructure.Notifications;

/// <summary>Avisa al equipo, por notification-service, de cada solicitud de demo del landing.</summary>
public sealed class DemoRequestNotifier : IDemoRequestNotifier
{
    private readonly INotificationClient _notifications;
    private readonly NotificationSettings _settings;
    private readonly ILogger<DemoRequestNotifier> _logger;

    public DemoRequestNotifier(
        INotificationClient notifications,
        IOptions<NotificationSettings> settings,
        ILogger<DemoRequestNotifier> logger)
    {
        _notifications = notifications;
        _settings = settings.Value;
        _logger = logger;
    }

    public async Task NotifyAsync(DemoRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(_settings.DemoRequestsTo))
            return;
        try
        {
            await _notifications.SendAsync(new SendNotificationRequest
            {
                Type = "events.demo-request.created",
                Language = "es",
                FromAddress = _settings.FromAddress,
                FromName = "Sorteo360",
                // Todo lo escribe un anónimo: viaja como valores (notification-service los escapa) y nada va al asunto.
                Subject = "Nueva solicitud de demo",
                Body = "Nombre: {{nombre}}\nEmpresa: {{empresa}}\nCorreo: {{correo}}\nTeléfono: {{telefono}}\n"
                    + "Tipo de evento: {{tipo}}\nFecha: {{fecha}}\nPersonas: {{personas}}\n\n{{mensaje}}",
                SharedData = new Dictionary<string, string>(StringComparer.Ordinal)
                {
                    ["nombre"] = request.FullName,
                    ["empresa"] = request.Company,
                    ["correo"] = request.Email,
                    ["telefono"] = request.Phone ?? "sin dato",
                    ["tipo"] = request.EventType ?? "sin dato",
                    ["fecha"] = request.EventDate?.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture) ?? "sin dato",
                    ["personas"] = request.Attendees?.ToString(CultureInfo.InvariantCulture) ?? "sin dato",
                    ["mensaje"] = request.Message ?? string.Empty,
                },
                Recipients = [new NotificationRecipientRequest { Email = _settings.DemoRequestsTo.Trim() }],
                About = [new NotificationAboutRequest { SourceService = "events-service", EntityType = "demo_request", EntityId = request.Id.ToString() }],
                IdempotencyKey = $"demo-request-{request.Id}",
            }, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "No se pudo avisar la solicitud de demo {DemoRequestId}", request.Id);
        }
    }
}
