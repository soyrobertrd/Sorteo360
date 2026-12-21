using CSharpFunctionalExtensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;
using Sorteo360.Events.Core.Identity;
using Sorteo360.Events.Core.Loyalty;
using Sorteo360.Events.Web.AccountEndpoints;
using Sorteo360.Events.Web.Auth;

namespace Sorteo360.Events.Tests.Unit.Loyalty;

public sealed class LoyaltyCampaignEndpointsTests
{
    private static List<RouteEndpoint> BuildEndpoints()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Services.AddAuthorizationPolicies();
        builder.Services.AddApiVersioning();
        builder.Services.AddSingleton(Substitute.For<ICurrentAccount>());
        builder.Services.AddSingleton(Substitute.For<ILoyaltyCampaignRepository>());
        builder.Services.AddSingleton(TimeProvider.System);
        var app = builder.Build();
        LoyaltyCampaignEndpoints.DefineEndpoints(app);
        return ((IEndpointRouteBuilder)app).DataSources
            .SelectMany(ds => ds.Endpoints)
            .OfType<RouteEndpoint>()
            .ToList();
    }

    [Fact]
    public void DefineEndpoints_RegistersAllExpectedRoutes()
    {
        var endpoints = BuildEndpoints();
        var patterns = endpoints.Select(e => e.RoutePattern.RawText).ToList();

        Assert.Contains(patterns, p => p!.EndsWith("/campaigns") || p.EndsWith("/campaigns/"));
        Assert.Contains(patterns, p => p!.Contains("/campaigns/{campaignId:guid}/transactions"));
        Assert.Contains(patterns, p => p!.Contains("/campaigns/{campaignId:guid}/interactions"));
        Assert.Contains(patterns, p => p!.Contains("/campaigns/{campaignId:guid}/members/{memberKey}"));
        Assert.Contains(patterns, p => p!.Contains("/campaigns/{campaignId:guid}/redeem/cashier"));
        Assert.Contains(patterns, p => p!.Contains("/campaigns/{campaignId:guid}/redeem/prize"));
        Assert.Contains(patterns, p => p!.Contains("/campaigns/{campaignId:guid}/redeem/tickets"));
        Assert.Contains(patterns, p => p!.Contains("/campaigns/{campaignId:guid}/movements/{movementId:guid}/void"));
    }

    [Fact]
    public void DefineEndpoints_ProtectsMutatingRoutes_WithRafflesWritePolicy()
    {
        var endpoints = BuildEndpoints();

        foreach (var ep in endpoints)
        {
            var methods = ep.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? [];
            if (methods.Contains("POST") || methods.Contains("PUT"))
            {
                var auth = ep.Metadata.GetOrderedMetadata<IAuthorizeData>();
                Assert.Contains(auth, a => a.Policy == AuthorizationPolicies.RafflesWrite);
            }
        }
    }

    [Fact]
    public void CampaignModels_And_Ledger_SupportCashierLimitsAndVoidConflict()
    {
        var config = new LoyaltyCampaignConfig(
            Id: Guid.CreateVersion7(),
            AccountId: Guid.CreateVersion7(),
            Name: "Campaña Test",
            Status: CampaignStatus.Active,
            DailyCashierRedeemLimitPoints: 100,
            DailyCashierRedeemMaxTxns: 1);

        var ledger = new CampaignLedger();
        var now = new DateTimeOffset(2026, 12, 21, 12, 0, 0, TimeSpan.Zero);

        var purchase = ledger.RecordPurchase(
            config, "MEM-01", "tx-1",
            new PointsCalculation(200, 0, 200, null, []),
            "Compra inicial", now);
        Assert.True(purchase.IsSuccess);

        var redeem = ledger.RedeemFifo(config, "MEM-01", CampaignMovementKind.RedeemCashier, 50, "rdm-1", "Caja", now);
        Assert.True(redeem.IsSuccess);

        var voidSpent = ledger.VoidPurchase(config.Id, purchase.Value.Id, "Anulación", now.AddMinutes(5));
        Assert.True(voidSpent.IsFailure);
        Assert.Equal("LOYALTY_POINTS_SPENT", voidSpent.Error.Code);
    }
}
