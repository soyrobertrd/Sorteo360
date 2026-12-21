using CSharpFunctionalExtensions;
using Microsoft.Extensions.Options;
using Sorteo360.Notifications.Core.Database;
using Sorteo360.Notifications.Core.Notifications;
using Sorteo360.Notifications.Infrastructure.Database;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Notifications.Tests.Unit.Notifications;

public sealed class NotificationScheduledAtTests
{
    private sealed class CapturingRepository : INotificationBatchRepository
    {
        public AcceptedSend? Captured { get; private set; }

        public Task<Result<StoredBatch, BaseError>> AddAsync(
            AcceptedSend send,
            CancellationToken cancellationToken)
        {
            Captured = send;
            var recipients = send.Recipients
                .Select(r => new StoredRecipient(r.Id, r.Email))
                .ToArray();
            return Task.FromResult(Result.Success<StoredBatch, BaseError>(
                new StoredBatch(send.Batch.Id, send.Batch.BodySha256, recipients)));
        }
    }

    private static NotificationService CreateService(CapturingRepository repo) =>
        new(repo, Options.Create(new SendGridEventWebhookSettings { Enabled = false }));

    [Fact]
    public async Task Envio_inmediato_sin_scheduled_at_queda_listo_para_drenar()
    {
        var repo = new CapturingRepository();
        var service = CreateService(repo);
        var now = DateTimeOffset.UtcNow;

        var dto = NotificationTestData.Send() with { ScheduledAt = null };
        var result = await service.AcceptAsync(dto, CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.NotNull(repo.Captured);
        Assert.Null(repo.Captured!.Batch.ScheduledAt);
        Assert.True(repo.Captured.Batch.IsDue(now));
    }

    [Fact]
    public async Task Envio_programado_a_futuro_no_esta_listo_para_drenar()
    {
        var repo = new CapturingRepository();
        var service = CreateService(repo);
        var now = DateTimeOffset.UtcNow;
        var future = now.AddHours(2);

        var dto = NotificationTestData.Send() with { ScheduledAt = future };
        var result = await service.AcceptAsync(dto, CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.NotNull(repo.Captured);
        Assert.Equal(future, repo.Captured!.Batch.ScheduledAt);
        Assert.False(repo.Captured.Batch.IsDue(now));
        Assert.True(repo.Captured.Batch.IsDue(future));
    }

    [Fact]
    public async Task Envio_programado_vencido_esta_listo_para_drenar()
    {
        var repo = new CapturingRepository();
        var service = CreateService(repo);
        var now = DateTimeOffset.UtcNow;
        var past = now.AddMinutes(-5);

        var dto = NotificationTestData.Send() with { ScheduledAt = past };
        var result = await service.AcceptAsync(dto, CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.NotNull(repo.Captured);
        Assert.Equal(past, repo.Captured!.Batch.ScheduledAt);
        Assert.True(repo.Captured.Batch.IsDue(now));
    }

    [Fact]
    public void SendQueue_ClaimSql_filtra_por_scheduled_at_y_mantiene_skip_locked()
    {
        Assert.Contains("JOIN notifications.notification_batch b ON b.id = r.batch_id", SendQueue.ClaimSql);
        Assert.Contains("(b.scheduled_at IS NULL OR b.scheduled_at <= @now)", SendQueue.ClaimSql);
        Assert.Contains("FOR UPDATE OF r SKIP LOCKED", SendQueue.ClaimSql);
    }
}
