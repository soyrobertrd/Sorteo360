namespace Sorteo360.Convocatorias.Core.Contacts;

/// <summary>La cuenta cliente de la petición (claim <c>account_id</c>), o nulo si es anónima.</summary>
public interface ICurrentAccount
{
    Guid? AccountId { get; }
}
