using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Web.GlobalEndpoints;

namespace Sorteo360.Events.Web.RaffleEndpoints;

/// <summary>
/// Parámetros de consulta para el listado paginado del padrón de participantes. Permite buscar en
/// SQL, filtrar por estado de check-in y opcionalmente enmascarar correo/teléfono en el Admin.
/// </summary>
public record ListRaffleParticipantsPagedRequest : PagingRequest
{
    [FromQuery] public string? Search { get; init; }
    [FromQuery] public bool? CheckedIn { get; init; }
    [FromQuery] public bool? MaskPii { get; init; }
}
