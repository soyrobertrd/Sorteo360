using System.Collections.Concurrent;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.Modalities;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Web.RaffleEndpoints;

namespace Sorteo360.Events.Tests.Unit.Sessions;

public sealed class ModalityHardeningTests
{
    private sealed class SlowHydrateStore : IModalityStateStore
    {
        public TaskCompletionSource<string?> FirstGetStarted { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource<string?> AllowFinish { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public ConcurrentBag<CancellationToken> SeenTokens { get; } = [];
        private int _totalSaves;
        private int _activeSaves;
        private int _maxConcurrentSaves;

        public int TotalSaves => Volatile.Read(ref _totalSaves);
        public int MaxConcurrentSaves => Volatile.Read(ref _maxConcurrentSaves);

        public async Task<string?> GetAsync(string kind, string key, CancellationToken cancellationToken)
        {
            SeenTokens.Add(cancellationToken);
            FirstGetStarted.TrySetResult(null);
            await AllowFinish.Task.WaitAsync(cancellationToken);
            return null;
        }

        public async Task SaveAsync(string kind, string key, string stateJson, DateTimeOffset updatedAt, CancellationToken cancellationToken)
        {
            var current = Interlocked.Increment(ref _activeSaves);
            int observed;
            do
            {
                observed = Volatile.Read(ref _maxConcurrentSaves);
                if (current <= observed) break;
            }
            while (Interlocked.CompareExchange(ref _maxConcurrentSaves, current, observed) != observed);

            Interlocked.Increment(ref _totalSaves);
            try
            {
                await Task.Delay(30, cancellationToken);
            }
            finally
            {
                Interlocked.Decrement(ref _activeSaves);
            }
        }

        public Task DeleteAsync(string kind, string key, CancellationToken cancellationToken) => Task.CompletedTask;
    }

    private sealed class FakeFilterContext(HttpContext httpContext) : EndpointFilterInvocationContext
    {
        public override HttpContext HttpContext { get; } = httpContext;
        public override IList<object?> Arguments { get; } = [];
        public override T GetArgument<T>(int index) => throw new NotSupportedException();
    }

    private static IServiceScopeFactory BuildScopeFactory(IModalityStateStore store)
    {
        var services = new ServiceCollection();
        services.AddScoped<IModalityStateStore>(_ => store);
        return services.BuildServiceProvider().GetRequiredService<IServiceScopeFactory>();
    }

    [Fact]
    public async Task ModalityPersistenceFilter_SharedHydration_DoesNotBindToFirstCallerCancellationToken()
    {
        _ = new ModalityMap<object, string>("test_cancel_" + Guid.NewGuid().ToString("N"), _ => "{}", _ => new object());

        var store = new SlowHydrateStore();
        var filter = new ModalityPersistenceFilter(BuildScopeFactory(store), TimeProvider.System);
        var eventId = Guid.NewGuid();

        using var cts1 = new CancellationTokenSource();
        var ctx1 = new DefaultHttpContext { RequestAborted = cts1.Token };
        ctx1.Request.Method = HttpMethods.Get;
        ctx1.Request.RouteValues["eventId"] = eventId.ToString();

        var ctx2 = new DefaultHttpContext();
        ctx2.Request.Method = HttpMethods.Get;
        ctx2.Request.RouteValues["eventId"] = eventId.ToString();

        var call1 = filter.InvokeAsync(new FakeFilterContext(ctx1), _ => ValueTask.FromResult<object?>(Results.Ok())).AsTask();
        await store.FirstGetStarted.Task;

        var call2 = filter.InvokeAsync(new FakeFilterContext(ctx2), _ => ValueTask.FromResult<object?>(Results.Ok())).AsTask();
        await cts1.CancelAsync();

        store.AllowFinish.TrySetResult(null);

        await Should.ThrowAsync<OperationCanceledException>(async () => await call1);
        var res2 = await call2;
        res2.ShouldNotBeNull();
        store.SeenTokens.ShouldAllBe(t => !t.CanBeCanceled);
    }

    [Fact]
    public async Task ModalityPersistenceFilter_ConcurrentSaves_AreSerializedPerEvent()
    {
        var map = new ModalityMap<int[], int>("test_save_" + Guid.NewGuid().ToString("N"), arr => arr[0], v => [v]);
        var store = new SlowHydrateStore();
        store.AllowFinish.TrySetResult(null);
        var filter = new ModalityPersistenceFilter(BuildScopeFactory(store), TimeProvider.System);
        var eventId = Guid.NewGuid();

        var counter = 0;
        var tasks = Enumerable.Range(0, 4).Select(_ =>
        {
            var ctx = new DefaultHttpContext();
            ctx.Request.Method = HttpMethods.Post;
            ctx.Request.RouteValues["eventId"] = eventId.ToString();
            return filter.InvokeAsync(new FakeFilterContext(ctx), _ =>
            {
                var next = Interlocked.Increment(ref counter);
                map[eventId] = [next];
                return ValueTask.FromResult<object?>(Results.Ok());
            }).AsTask();
        });

        await Task.WhenAll(tasks);

        store.TotalSaves.ShouldBeGreaterThan(0);
        store.MaxConcurrentSaves.ShouldBe(1);
    }

    [Fact]
    public async Task ModalityPersistenceFilter_DoesNotPersist_WhenHandlerReturnsErrorStatus()
    {
        var map = new ModalityMap<int[], int>("test_err_" + Guid.NewGuid().ToString("N"), arr => arr[0], v => [v]);
        var store = new SlowHydrateStore();
        store.AllowFinish.TrySetResult(null);
        var filter = new ModalityPersistenceFilter(BuildScopeFactory(store), TimeProvider.System);
        var eventId = Guid.NewGuid();

        var ctx = new DefaultHttpContext();
        ctx.Request.Method = HttpMethods.Post;
        ctx.Request.RouteValues["eventId"] = eventId.ToString();

        await filter.InvokeAsync(new FakeFilterContext(ctx), _ =>
        {
            map[eventId] = [99];
            return ValueTask.FromResult<object?>(Results.Problem(statusCode: StatusCodes.Status409Conflict));
        });

        store.TotalSaves.ShouldBe(0);
    }

    [Fact]
    public async Task PersistentModality_SaveAsync_DoesNotOverwriteNewerPutAsyncValue()
    {
        var modality = new PersistentModality<int[], int>("test_pm_" + Guid.NewGuid().ToString("N"), a => a[0], v => [v]);
        var saved = new List<string>();
        var store = NSubstitute.Substitute.For<IModalityStateStore>();
        store.GetAsync(NSubstitute.Arg.Any<string>(), NSubstitute.Arg.Any<string>(), NSubstitute.Arg.Any<CancellationToken>())
            .Returns((string?)null);
        store.SaveAsync(NSubstitute.Arg.Any<string>(), NSubstitute.Arg.Any<string>(), NSubstitute.Arg.Do<string>(s => saved.Add(s)), NSubstitute.Arg.Any<DateTimeOffset>(), NSubstitute.Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);

        var key = Guid.NewGuid().ToString();
        var stale = await modality.GetOrCreateAsync(store, key, () => [1], DateTimeOffset.UtcNow, CancellationToken.None);
        saved.ShouldBeEmpty();

        await modality.PutAsync(store, key, [42], DateTimeOffset.UtcNow, CancellationToken.None);
        await modality.SaveAsync(store, key, stale, DateTimeOffset.UtcNow, CancellationToken.None);

        saved.ShouldBe(["42"]);
    }

    [Fact]
    public async Task AddTicketsAsync_DefaultFallback_ClampsToMaxTicketsAndPropagatesErrors()
    {
        var repo = Substitute.ForPartsOf<FakeParticipantRepo>();
        var eventId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        var res = await ((Sorteo360.Events.Core.Database.IRaffleParticipantRepository)repo).AddTicketsAsync(
            eventId, "ana@x.com", "Ana", "PromoPIN", deltaTickets: 50_000, source: "promo_pin", now, CancellationToken.None);

        res.IsSuccess.ShouldBeTrue();
        res.Value.ShouldBe(Sorteo360.Events.Core.Raffles.RaffleParticipant.MaxTickets);
    }

    public abstract class FakeParticipantRepo : Sorteo360.Events.Core.Database.IRaffleParticipantRepository
    {
        public Task<CSharpFunctionalExtensions.Result<CSharpFunctionalExtensions.Maybe<Sorteo360.Events.Core.Database.EventWebhookAccess>, Sorteo360.Platform.Errors.BaseError>> ResolveEventWebhookAsync(Guid eventId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<CSharpFunctionalExtensions.Result<IReadOnlyList<Sorteo360.Events.Core.Raffles.RaffleParticipant>, Sorteo360.Platform.Errors.BaseError>> ListByEventIdAsync(Guid eventId, CancellationToken cancellationToken, bool bypassAccountFilter = false)
            => Task.FromResult(CSharpFunctionalExtensions.Result.Success<IReadOnlyList<Sorteo360.Events.Core.Raffles.RaffleParticipant>, Sorteo360.Platform.Errors.BaseError>([]));
        public Task<CSharpFunctionalExtensions.Result<IReadOnlyList<Sorteo360.Events.Core.Raffles.RaffleParticipant>, Sorteo360.Platform.Errors.BaseError>> ListEligibleAsync(Guid eventId, bool requiresCheckIn, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<CSharpFunctionalExtensions.Result<IReadOnlyList<Sorteo360.Events.Core.Raffles.RaffleTicketChange>, Sorteo360.Platform.Errors.BaseError>> ListTicketChangesAsync(Guid eventId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<CSharpFunctionalExtensions.Result<Sorteo360.Events.Core.DTOs.RaffleParticipantImportResult, Sorteo360.Platform.Errors.BaseError>> ImportAsync(Guid eventId, IReadOnlyList<Sorteo360.Events.Core.DTOs.RaffleParticipantInput> participants, bool replaceExisting, bool markCheckedIn, string source, DateTimeOffset now, CancellationToken cancellationToken, bool bypassAccountFilter = false, Guid? changedById = null, string? changedByName = null, bool allowOverPlanLimit = false, bool preserveExisting = false)
            => Task.FromResult(CSharpFunctionalExtensions.Result.Success<Sorteo360.Events.Core.DTOs.RaffleParticipantImportResult, Sorteo360.Platform.Errors.BaseError>(new(1, 0, 1, [], [])));
        public Task<CSharpFunctionalExtensions.Result<CSharpFunctionalExtensions.Maybe<Sorteo360.Events.Core.Raffles.RaffleParticipant>, Sorteo360.Platform.Errors.BaseError>> SetCheckInAsync(Guid eventId, string lookupCode, bool checkedIn, DateTimeOffset now, CancellationToken cancellationToken, bool bypassAccountFilter = false, string? doorName = null) => throw new NotImplementedException();
        public Task<CSharpFunctionalExtensions.UnitResult<Sorteo360.Platform.Errors.BaseError>> BulkSetCheckInAsync(Guid eventId, bool checkedIn, DateTimeOffset now, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<CSharpFunctionalExtensions.UnitResult<Sorteo360.Platform.Errors.BaseError>> RemoveAsync(Guid eventId, string emailOrCode, CancellationToken cancellationToken) => throw new NotImplementedException();
    }

    [Fact]
    public void AccountFeatureSwitchEndpoints_AdminRoutes_RequirePlatformAdminPolicy()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services.AddSingleton<IModalityStateStore>(new SlowHydrateStore());
        builder.Services.AddSingleton(TimeProvider.System);
        builder.Services.AddSingleton(NSubstitute.Substitute.For<Sorteo360.Events.Core.Database.IFeatureSwitchRepository>());
        builder.Services.AddSingleton(NSubstitute.Substitute.For<Sorteo360.Events.Core.Identity.ICurrentAccount>());
        var app = builder.Build();
        AccountFeatureSwitchEndpoints.DefineEndpoints(app);

        var endpoints = ((IEndpointRouteBuilder)app).DataSources
            .SelectMany(ds => ds.Endpoints)
            .OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText?.Contains("admin/accounts/", StringComparison.OrdinalIgnoreCase) == true)
            .ToList();

        endpoints.Count.ShouldBe(3);
        foreach (var ep in endpoints)
        {
            var policies = ep.Metadata.GetOrderedMetadata<IAuthorizeData>().Select(a => a.Policy).ToList();
            policies.ShouldContain(AuthorizationPolicies.PlatformAdmin);
            policies.ShouldNotContain(AuthorizationPolicies.FeatureSwitchesWrite);
        }
    }
}
