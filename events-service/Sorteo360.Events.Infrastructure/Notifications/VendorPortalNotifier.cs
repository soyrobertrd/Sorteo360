using System.Globalization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Sorteo360.Events.Core.Vendors;

namespace Sorteo360.Events.Infrastructure.Notifications;

/// <summary>
/// Manda al contacto del proveedor el enlace de su portal por notification-service. El enlace
/// solo existe en esta petición (se guarda su hash), así que el correo sale aquí y no en segundo plano.
/// </summary>
public sealed class VendorPortalNotifier : IVendorPortalNotifier
{
    // shortcut: hora fija de República Dominicana (UTC-4, sin horario de verano); usar la zona del evento si se vende fuera.
    private static readonly TimeSpan LocalOffset = TimeSpan.FromHours(-4);

    private readonly INotificationClient _notifications;
    private readonly NotificationSettings _notificationSettings;
    private readonly AppSettings _appSettings;
    private readonly ILogger<VendorPortalNotifier> _logger;

    public VendorPortalNotifier(
        INotificationClient notifications,
        IOptions<NotificationSettings> notificationSettings,
        IOptions<AppSettings> appSettings,
        ILogger<VendorPortalNotifier> logger)
    {
        _notifications = notifications;
        _notificationSettings = notificationSettings.Value;
        _appSettings = appSettings.Value;
        _logger = logger;
    }

    public async Task<bool> SendPortalLinkAsync(Vendor vendor, string eventName, string portalToken, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(vendor.ContactEmail))
            return false;
        var link = $"{(_appSettings.BaseUrl ?? string.Empty).TrimEnd('/')}/proveedores/{Uri.EscapeDataString(portalToken)}";
        var deadline = vendor.RegistrationDeadline is { } d
            ? $"Tienes hasta el {d.ToOffset(LocalOffset).ToString("dd/MM/yyyy 'a las' h:mm tt", CultureInfo.GetCultureInfo("es-DO"))} para completarla.\n"
            : string.Empty;

        try
        {
            var payload = new SendNotificationRequest
            {
                Type = "events.vendor.portal-link",
                Language = "es",
                FromAddress = _notificationSettings.FromAddress,
                FromName = "Sorteo360",
                // Nombres y evento los escribe el organizador: viajan como valores y notification-service los escapa.
                Subject = "Registra a tu personal para {{evento}}",
                Body = "Hola {{nombre}},\n\n"
                    + "{{proveedor}} está invitado como proveedor de {{evento}}.\n"
                    + "Registra a tu personal (nombre e ID de cada persona) en este enlace:\n{{enlace}}\n\n"
                    + "{{plazo}}"
                    + "Cuando el organizador apruebe la lista, en el mismo enlace descargas las credenciales para la puerta.\n\n"
                    + "Sorteo360",
                SharedData = new Dictionary<string, string>(StringComparer.Ordinal)
                {
                    ["nombre"] = vendor.ContactName ?? vendor.Name,
                    ["proveedor"] = vendor.Name,
                    ["evento"] = eventName,
                    ["enlace"] = link,
                    ["plazo"] = deadline,
                },
                Recipients = [new NotificationRecipientRequest { Email = vendor.ContactEmail.Trim(), Name = vendor.ContactName ?? vendor.Name }],
                About = [new NotificationAboutRequest { SourceService = "events-service", EntityType = "event_vendor", EntityId = vendor.Id.ToString() }],
                // Cada enlace es distinto, así que la clave también: un reintento del mismo envío no duplica.
                IdempotencyKey = $"vendor-portal-{vendor.Id}-{portalToken[..Math.Min(8, portalToken.Length)]}",
            };
            await _notifications.SendAsync(payload, ct);
            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "No se pudo enviar el enlace del portal al proveedor {VendorId}", vendor.Id);
            return false;
        }
    }
}
