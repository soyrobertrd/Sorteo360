using Sorteo360.Events.Web.RaffleEndpoints;

namespace Sorteo360.Events.Web.Validators;

/// <summary>Valida la paginación del listado paginado del padrón de participantes.</summary>
public sealed class ListRaffleParticipantsPagedRequestValidator
    : PagingRequestValidator<ListRaffleParticipantsPagedRequest>;
