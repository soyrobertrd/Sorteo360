using CSharpFunctionalExtensions;
using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Core.PeerMessages;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Infrastructure.Database;

public sealed class PeerMessageRepository(EventsDbContext context, TimeProvider clock) : IPeerMessageRepository
{
    public async Task<PeerEventInfo?> FindEventAsync(Guid eventId, CancellationToken ct)
    {
        var ev = await context.Events.IgnoreQueryFilters()
            .Where(e => e.Id == eventId && e.DeletedAt == null && e.Status != EventStatus.Cancelled)
            .Select(e => new { e.AccountId, e.EndDate, e.EndTime, e.ParentEventId })
            .FirstOrDefaultAsync(ct);
        if (ev is null)
            return null;
        if (ev.ParentEventId is { } parentId)
        {
            var parent = await context.Events.IgnoreQueryFilters()
                .Where(e => e.Id == parentId && e.DeletedAt == null && e.Status != EventStatus.Cancelled)
                .Select(e => new { e.AccountId, e.EndDate, e.EndTime })
                .FirstOrDefaultAsync(ct);
            if (parent is not null)
                ev = new { parent.AccountId, parent.EndDate, parent.EndTime, ParentEventId = (Guid?)parentId };
        }
        // Misma lectura de la hora que la caducidad de las puertas.
        return new PeerEventInfo(ev.AccountId, new DateTimeOffset(ev.EndDate.ToDateTime(ev.EndTime ?? new TimeOnly(23, 59, 59)), TimeSpan.Zero));
    }

    public async Task<PeerMessageConfig> GetConfigAsync(Guid eventId, CancellationToken ct)
    {
        // Sin filtro de cuenta: la ruta anónima no tiene una y el evento ya identifica la fila.
        var row = await context.PeerMessageConfigs.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(c => c.EventId == eventId, ct);
        return row is null ? PeerMessageConfig.Default(eventId) : ToConfig(row);
    }

    public async Task<PeerMessageConfig> SaveConfigAsync(Guid accountId, Guid userId, PeerMessageConfig config, CancellationToken ct)
    {
        var row = await context.PeerMessageConfigs.FirstOrDefaultAsync(c => c.EventId == config.EventId, ct);
        if (row is null)
            context.PeerMessageConfigs.Add(row = new PeerMessageConfigData { EventId = config.EventId });
        row.AccountId = accountId;
        row.Enabled = config.Enabled;
        row.VisibilityMode = config.VisibilityMode;
        row.AllowAnonymous = config.AllowAnonymous;
        row.MaxMessagesPerSender = config.MaxMessagesPerSender;
        row.CooldownSeconds = config.CooldownSeconds;
        row.MaxLength = config.MaxLength;
        row.UpdatedAt = clock.GetUtcNow();
        row.UpdatedById = userId;
        await context.SaveChangesAsync(ct);
        return ToConfig(row);
    }

    public async Task<Guid?> FindParticipantAsync(Guid eventId, string qrCode, CancellationToken ct) =>
        await context.RaffleParticipants.IgnoreQueryFilters()
            .Where(p => p.EventId == eventId && p.QrCode == qrCode)
            .Select(p => (Guid?)p.Id)
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<PeerRecipient>> SearchAsync(Guid eventId, Guid selfId, string query, CancellationToken ct)
    {
        var pattern = "%" + query.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";
        return await context.RaffleParticipants.IgnoreQueryFilters()
            .Where(p => p.EventId == eventId && p.Id != selfId && EF.Functions.ILike(p.FullName, pattern, "\\"))
            .OrderBy(p => p.FullName)
            .Take(20)
            .Select(p => new PeerRecipient(p.Id, p.FullName, p.Department ?? p.Company))
            .ToListAsync(ct);
    }

    public async Task<Result<SentPeerMessage, BaseError>> SendAsync(
        Guid accountId, PeerMessageConfig config, Guid senderId, Guid recipientId,
        string body, string visibility, bool isAnonymous, CancellationToken ct)
    {
        if (!await context.RaffleParticipants.IgnoreQueryFilters()
                .AnyAsync(p => p.Id == recipientId && p.EventId == config.EventId, ct))
            return PeerMessageRules.RecipientNotFound;

        await using var tx = await context.Database.BeginTransactionAsync(ct);
        // Sin el candado, envíos simultáneos del mismo pase saltarían el límite y el enfriamiento.
        var key = $"peer-message:{senderId}";
        await context.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({key}, 0))", ct);

        var sent = context.PeerMessages.IgnoreQueryFilters()
            .Where(m => m.EventId == config.EventId && m.SenderParticipantId == senderId);
        // Un mensaje reportado y rechazado por el organizador corta los envíos de esa persona en el evento.
        if (await sent.AnyAsync(m => m.ReportedAt != null && m.Status == PeerMessageStatus.Rejected, ct))
            return PeerMessageRules.SenderBlocked;
        if (await sent.CountAsync(ct) >= config.MaxMessagesPerSender)
            return PeerMessageRules.LimitReached;

        var now = clock.GetUtcNow();
        var last = await sent.MaxAsync(m => (DateTimeOffset?)m.CreatedAt, ct);
        if (last?.AddSeconds(config.CooldownSeconds) is { } free && free > now)
            return new PeerMessageCooldownError((int)Math.Ceiling((free - now).TotalSeconds));

        var row = new PeerMessageData
        {
            Id = Guid.NewGuid(),
            AccountId = accountId,
            EventId = config.EventId,
            SenderParticipantId = senderId,
            RecipientParticipantId = recipientId,
            Body = body.Trim(),
            IsAnonymous = isAnonymous,
            Visibility = visibility,
            Status = PeerMessageRules.InitialStatus(config, visibility),
            CreatedAt = now,
        };
        context.PeerMessages.Add(row);
        await context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return new SentPeerMessage(row.Id, row.Status, row.Visibility, row.CreatedAt);
    }

    public async Task<bool> ReportAsync(Guid eventId, Guid participantId, Guid messageId, CancellationToken ct)
    {
        var row = await context.PeerMessages.IgnoreQueryFilters().FirstOrDefaultAsync(
            m => m.Id == messageId && m.EventId == eventId && m.RecipientParticipantId == participantId
                && m.Visibility == PeerMessageVisibility.Private && m.Status == PeerMessageStatus.Approved, ct);
        if (row is null)
            return false;

        row.ReportedAt ??= clock.GetUtcNow();
        await context.SaveChangesAsync(ct);
        return true;
    }

    public async Task<IReadOnlyList<PeerInboxMessage>> InboxAsync(Guid eventId, Guid participantId, CancellationToken ct)
    {
        var rows = await Join(context.PeerMessages.IgnoreQueryFilters().Where(m =>
                m.EventId == eventId && m.RecipientParticipantId == participantId && m.Status == PeerMessageStatus.Approved))
            .Take(200)
            .ToListAsync(ct);
        return rows.OrderByDescending(r => r.Message.CreatedAt).Select(r => new PeerInboxMessage(
            r.Message.Id, r.Message.Body, Sender(r), r.Message.IsAnonymous, r.Message.Visibility,
            r.Message.Status, r.Message.Pinned, r.Message.CreatedAt)).ToList();
    }

    public async Task<IReadOnlyList<PeerWallMessage>> WallAsync(Guid eventId, DateTimeOffset? since, CancellationToken ct)
    {
        var messages = context.PeerMessages.IgnoreQueryFilters().Where(m =>
            m.EventId == eventId && m.Visibility == PeerMessageVisibility.Public && m.Status == PeerMessageStatus.Approved);
        if (since is { } from)
            messages = messages.Where(m => m.CreatedAt > from);
        var rows = await Join(messages.OrderByDescending(m => m.Pinned).ThenByDescending(m => m.CreatedAt).Take(100))
            .ToListAsync(ct);
        return rows.OrderByDescending(r => r.Message.Pinned).ThenByDescending(r => r.Message.CreatedAt)
            .Select(r => new PeerWallMessage(
                r.Message.Id, r.Message.Body, Sender(r), r.RecipientName, r.RecipientArea,
                r.Message.IsAnonymous, r.Message.Pinned, r.Message.CreatedAt)).ToList();
    }

    public async Task<PeerModerationPage> ListPublicAsync(Guid eventId, string? status, int page, int pageSize, CancellationToken ct)
    {
        // Los privados no se listan: solo los lee su destinatario, salvo los que él reportó.
        var reported = status == ReportedFilter;
        var messages = reported
            ? context.PeerMessages.Where(m => m.EventId == eventId && m.Visibility == PeerMessageVisibility.Private
                && m.ReportedAt != null && m.Status == PeerMessageStatus.Approved)
            : context.PeerMessages.Where(m => m.EventId == eventId && m.Visibility == PeerMessageVisibility.Public);
        if (!reported && !string.IsNullOrEmpty(status))
            messages = messages.Where(m => m.Status == status);
        var total = await messages.CountAsync(ct);
        var rows = await Join(messages.OrderByDescending(m => m.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize))
            .ToListAsync(ct);
        return new PeerModerationPage(
            rows.OrderByDescending(r => r.Message.CreatedAt).Select(r => ToModeration(r, revealSender: reported)).ToList(),
            total, page, pageSize);
    }

    public async Task<PeerModerationMessage?> ModerateAsync(Guid eventId, Guid messageId, Guid userId, string decision, CancellationToken ct)
    {
        var row = await context.PeerMessages.FirstOrDefaultAsync(
            m => m.Id == messageId && m.EventId == eventId
                && (m.Visibility == PeerMessageVisibility.Public || m.ReportedAt != null), ct);
        if (row is null)
            return null;

        if (decision is "pin" or "unpin"
            && (row.Visibility != PeerMessageVisibility.Public || row.Status != PeerMessageStatus.Approved))
            return null;

        switch (decision)
        {
            case "approve":
                row.Status = PeerMessageStatus.Approved;
                // Aprobar uno reportado es descartar el reporte: deja de estar en la cola.
                row.ReportedAt = null;
                break;
            case "reject": row.Status = PeerMessageStatus.Rejected; break;
            case "pin": row.Pinned = true; break;
            case "unpin": row.Pinned = false; break;
        }
        row.ModeratedById = userId;
        row.ModeratedAt = clock.GetUtcNow();
        await context.SaveChangesAsync(ct);
        return ToModeration(await Join(context.PeerMessages.Where(m => m.Id == messageId)).FirstAsync(ct), revealSender: row.Visibility == PeerMessageVisibility.Private);
    }

    /// <summary>Valor de `status` que pide la cola de mensajes privados reportados.</summary>
    public const string ReportedFilter = "reported";

    private sealed class Row
    {
        public PeerMessageData Message { get; init; } = null!;
        public string SenderName { get; init; } = string.Empty;
        public string RecipientName { get; init; } = string.Empty;
        public string? RecipientArea { get; init; }
    }

    private IQueryable<Row> Join(IQueryable<PeerMessageData> messages) =>
        from m in messages
        join s in context.RaffleParticipants.IgnoreQueryFilters() on m.SenderParticipantId equals s.Id
        join r in context.RaffleParticipants.IgnoreQueryFilters() on m.RecipientParticipantId equals r.Id
        select new Row { Message = m, SenderName = s.FullName, RecipientName = r.FullName, RecipientArea = r.Department ?? r.Company };

    private static string Sender(Row r) => r.Message.IsAnonymous ? PeerMessageRules.AnonymousName : r.SenderName;

    /// <summary>Un reporte trae quién lo envió aunque fuera anónimo: sin eso el organizador no puede actuar.</summary>
    private static PeerModerationMessage ToModeration(Row r, bool revealSender = false) => new(
        r.Message.Id, revealSender ? r.SenderName : Sender(r), r.RecipientName, r.RecipientArea, r.Message.Body, r.Message.IsAnonymous,
        r.Message.Visibility, r.Message.Status, r.Message.Pinned, r.Message.CreatedAt, r.Message.ModeratedAt);

    private static PeerMessageConfig ToConfig(PeerMessageConfigData c) => new(
        c.EventId, c.Enabled, c.VisibilityMode, c.AllowAnonymous, c.MaxMessagesPerSender, c.CooldownSeconds, c.MaxLength, c.UpdatedAt);
}
