using Microsoft.EntityFrameworkCore;
using Sorteo360.Convocatorias.Core.Contacts;
using Sorteo360.Convocatorias.Infrastructure.Database;
using Xunit;

namespace Sorteo360.Convocatorias.Tests.Unit.Database;

public sealed class ConvocatoriasDbContextTests
{
    private static DbContextOptions<ConvocatoriasDbContext> BuildOptions() =>
        new DbContextOptionsBuilder<ConvocatoriasDbContext>().Options;

    [Fact]
    public void BypassAccountFilter_CuandoCurrentAccountEsNull_EsFalseFailClosed()
    {
        using var ctx = new ConvocatoriasDbContext(BuildOptions(), currentAccount: null);
        Assert.False(ctx.BypassAccountFilter);
        Assert.Equal(Guid.Empty, ctx.CurrentAccountId);
    }

    [Fact]
    public void BypassAccountFilter_CuandoCurrentAccountTieneBypassTrue_EsTrue()
    {
        using var ctx = new ConvocatoriasDbContext(BuildOptions(), new FakeCurrentAccount(null, true));
        Assert.True(ctx.BypassAccountFilter);
    }

    [Fact]
    public void BypassAccountFilter_CuandoCurrentAccountTieneBypassFalse_EsFalse()
    {
        var accountId = Guid.NewGuid();
        using var ctx = new ConvocatoriasDbContext(BuildOptions(), new FakeCurrentAccount(accountId, false));
        Assert.False(ctx.BypassAccountFilter);
        Assert.Equal(accountId, ctx.CurrentAccountId);
    }

    private sealed class FakeCurrentAccount(Guid? accountId, bool bypassAccountFilter) : ICurrentAccount
    {
        public Guid? AccountId { get; } = accountId;
        public bool BypassAccountFilter { get; } = bypassAccountFilter;
    }
}
