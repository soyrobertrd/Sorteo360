namespace Sorteo360.Convocatorias.Core.Contacts;

/// <summary>La cuenta cliente de la petición (claim <c>account_id</c>), o nulo si es anónima.</summary>
public interface ICurrentAccount
{
    /// <summary>Cuenta por defecto sembrada para la operación inicial (misma que en events-service).</summary>
    static readonly Guid DefaultAccountId = Guid.Parse("00000000-0000-0000-0000-000000000001");

    Guid? AccountId { get; }

    /// <summary>
    /// Verdadero fuera de una petición de usuario autenticado (workers en segundo plano, portal
    /// público anónimo o cuentas de servicio <c>platform:service</c>). Cuando es falso, el filtro
    /// de cuenta en EF Core exige coincidencia con <see cref="AccountId"/> y falla cerrado si es nulo.
    /// </summary>
    bool BypassAccountFilter => false;
}
