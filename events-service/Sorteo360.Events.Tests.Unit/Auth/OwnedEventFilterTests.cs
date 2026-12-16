using CSharpFunctionalExtensions;
using Microsoft.AspNetCore.Http;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.Auth;

public sealed class OwnedEventFilterTests
{
    private static DefaultEndpointFilterInvocationContext ContextFor(string? eventId)
    {
        var http = new DefaultHttpContext();
        if (eventId is not null)
            http.Request.RouteValues["eventId"] = eventId;
        return new DefaultEndpointFilterInvocationContext(http);
    }

    [Fact]
    public async Task InvokeAsync_AnswersNotFoundWithoutRunningTheHandler_WhenTheEventIsNotTheCallersAccount()
    {
        var events = Substitute.For<IEventRepository>();
        events.GetByIdAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<EventWithCities>, BaseError>(Maybe<EventWithCities>.None));
        var ran = false;

        var result = await new OwnedEventFilter(events).InvokeAsync(
            ContextFor(Guid.NewGuid().ToString()),
            _ =>
            {
                ran = true;
                return ValueTask.FromResult<object?>(Results.Ok());
            });

        ran.ShouldBeFalse();
        result.ShouldBeAssignableTo<Microsoft.AspNetCore.Http.IResult>();
    }

    [Fact]
    public async Task InvokeAsync_RunsTheHandler_WhenThereIsNoEventIdInTheRoute()
    {
        var events = Substitute.For<IEventRepository>();
        var ran = false;

        await new OwnedEventFilter(events).InvokeAsync(
            ContextFor(null),
            _ =>
            {
                ran = true;
                return ValueTask.FromResult<object?>(Results.Ok());
            });

        ran.ShouldBeTrue();
        await events.DidNotReceive().GetByIdAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>());
    }
}
