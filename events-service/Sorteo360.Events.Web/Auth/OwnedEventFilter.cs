using Sorteo360.Events.Core.Database;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.Auth;

/// <summary>
/// Para las rutas autenticadas con <c>{eventId}</c> cuyo estado no pasa por un servicio con filtro de
/// cuenta (los módulos de dinámicas): el evento tiene que ser de la cuenta de quien llama. Sin esto,
/// cualquier usuario con el rol correcto podría escribir en el evento de otra cuenta con solo conocer
/// su id, que es público en la cartelera. Un evento ajeno responde igual que uno inexistente (404).
/// </summary>
public sealed class OwnedEventFilter(IEventRepository events) : IEndpointFilter
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        if (http.Request.RouteValues["eventId"] is not string raw || !Guid.TryParse(raw, out var eventId))
            return await next(context);

        var found = await events.GetByIdAsync(eventId, http.RequestAborted);
        if (found.IsFailure)
            return found.Error.ToProblem();
        if (found.Value.HasNoValue)
            return (IResult)new BaseError("El evento no existe.", "EVENT_NOT_FOUND", ErrorKind.NotFound).ToProblem();

        return await next(context);
    }
}
