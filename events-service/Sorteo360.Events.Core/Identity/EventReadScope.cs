namespace Sorteo360.Events.Core.Identity;

/// <summary>
/// Si la petición actual puede leer eventos de todas las cuentas. Por omisión no. Solo lo enciende
/// <c>GET v1/events</c> y <c>GET v1/events/{id}</c> cuando llama una cuenta de servicio sin
/// <c>account_id</c> (convocatorias publica el portal y las invitaciones de cualquier cuenta).
/// Afecta solo al filtro de <c>EventData</c>; nada más de la petición se abre.
/// </summary>
public sealed class EventReadScope
{
    public bool AllAccounts { get; set; }
}
