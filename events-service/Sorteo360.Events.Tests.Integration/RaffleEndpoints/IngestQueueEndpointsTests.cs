using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Ingest;
using Sorteo360.Events.Infrastructure.Database;
using Sorteo360.Events.Infrastructure.Ingest;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.AccountEndpoints;
using Sorteo360.Events.Web.GlobalEndpoints;
using Sorteo360.Events.Web.RaffleEndpoints;

namespace Sorteo360.Events.Tests.Integration.RaffleEndpoints;

/// <summary>
/// Verifica la Fase 2 y 3: webhook asíncrono (&lt;20 ms, 202 Accepted), idempotencia con
/// <c>Idempotency-Key</c>, procesamiento en cola con <c>CheckInQueueWorker</c>, dead-letter,
/// reintento manual y registro unificado de errores con identificador enmascarado.
/// </summary>
public sealed class IngestQueueEndpointsTests : IClassFixture<IngestQueueEndpointsTests.IngestApiFactory>
{
    public sealed class IngestApiFactory : EventsApiDbFactory
    {
        private readonly string _secretKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("Connectors:SecretKey", _secretKey);
        }
    }

    private readonly IngestApiFactory _factory;

    public IngestQueueEndpointsTests(IngestApiFactory factory) => _factory = factory;

    [Fact]
    public async Task WebhookIngest_EnqueuesWithIdempotency_AndWorkerProcessesUpsertCheckIn()
    {
        var accountId = await SeedProAccountAsync();
        var eventId = await CreateEventAsync(accountId);
        using var console = ClientFor(accountId);
        var apiKey = await CreateKeyAsync(console);

        var body = JsonSerializer.Serialize(new
        {
            operation = "upsert_check_in",
            checkedIn = true,
            doorName = "Puerta VIP",
            participant = new
            {
                fullName = "Carla Méndez",
                email = "carla.mendez@cliente.do",
                employeeCode = "EMP-701",
                department = "Operaciones",
            },
        });

        // 1. Primera llamada: 202 Accepted inmediato.
        var first = await PostIngestAsync(eventId, apiKey.Key, apiKey.SigningSecret, body, idempotencyKey: "scan-001");
        first.StatusCode.ShouldBe(HttpStatusCode.Accepted, await first.Content.ReadAsStringAsync());
        var firstPayload = (await first.Content.ReadFromJsonAsync<WebhookEnqueueHttpResponse>())!;
        firstPayload.Status.ShouldBe(IngestQueueStatus.Pending);
        firstPayload.Operation.ShouldBe(IngestOperation.UpsertCheckIn);

        // 2. Repetición exacta con misma Idempotency-Key: replay sin encolar duplicado.
        var replay = await PostIngestAsync(eventId, apiKey.Key, apiKey.SigningSecret, body, idempotencyKey: "scan-001");
        replay.StatusCode.ShouldBe(HttpStatusCode.Accepted);
        replay.Headers.Contains("X-Idempotent-Replay").ShouldBeTrue();
        var replayPayload = (await replay.Content.ReadFromJsonAsync<WebhookEnqueueHttpResponse>())!;
        replayPayload.QueueId.ShouldBe(firstPayload.QueueId);

        // 3. Misma Idempotency-Key con cuerpo distinto: 409 IDEMPOTENCY_KEY_CONFLICT.
        var conflictBody = JsonSerializer.Serialize(new { operation = "check_in", code = "OTRO" });
        var conflict = await PostIngestAsync(eventId, apiKey.Key, apiKey.SigningSecret, conflictBody, idempotencyKey: "scan-001");
        conflict.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await conflict.Content.ReadAsStringAsync()).ShouldContain("IDEMPOTENCY_KEY_CONFLICT");

        // 4. Procesar cola en segundo plano y esperar a que termine sin carreras con el timer del worker.
        await DrainQueueAsync(console, eventId);

        var paged = await console.GetFromJsonAsync<PagedResponse<RaffleParticipantDto>>(
            $"/v1/events/{eventId}/raffle/participants/paged?search=EMP-701");
        var participant = paged.ShouldNotBeNull().Items.ShouldHaveSingleItem();
        participant.FullName.ShouldBe("Carla Méndez");
        participant.CheckedIn.ShouldBeTrue();
        participant.CheckedInDoorName.ShouldBe("Puerta VIP");

        var summary = await console.GetFromJsonAsync<IngestQueueSummary>($"/v1/events/{eventId}/raffle/ingest-queue/summary");
        summary.ShouldNotBeNull().Completed.ShouldBeGreaterThanOrEqualTo(1);
    }

    [Fact]
    public async Task FailedCheckIn_LogsMaskedErrorAndCanBeRetriedOnceParticipantExists()
    {
        var accountId = await SeedProAccountAsync();
        var eventId = await CreateEventAsync(accountId);
        using var console = ClientFor(accountId);
        var apiKey = await CreateKeyAsync(console);

        // Check-in de un correo que todavía no existe -> dead_letter + ingest_error_log.
        var body = JsonSerializer.Serialize(new { operation = "check_in", email = "inexistente@cliente.do" });
        var accepted = await PostIngestAsync(eventId, apiKey.Key, apiKey.SigningSecret, body, idempotencyKey: "chk-missing-1");
        accepted.StatusCode.ShouldBe(HttpStatusCode.Accepted);

        await DrainQueueAsync(console, eventId);

        var errors = await console.GetFromJsonAsync<PagedResponse<IngestErrorEntry>>(
            $"/v1/events/{eventId}/raffle/ingest-errors?stage=check_in&resolved=false");
        var err = errors.ShouldNotBeNull().Items.ShouldHaveSingleItem();
        err.Stage.ShouldBe(IngestErrorStage.CheckIn);
        err.ErrorCode.ShouldBe("REGISTRATION_NOT_FOUND");
        err.IdentifierMasked.ShouldBe("in***@cliente.do");
        err.QueueItemId.ShouldNotBeNull();

        // Ahora registramos a la persona y reencolamos el dead-letter.
        var importResp = await console.PostAsJsonAsync($"/v1/events/{eventId}/raffle/participants/import", new
        {
            participants = new[] { new { fullName = "Pedro Tarde", email = "inexistente@cliente.do", checkedIn = false } },
            source = "manual",
        });
        importResp.StatusCode.ShouldBe(HttpStatusCode.OK);

        var retryResp = await console.PostAsJsonAsync($"/v1/events/{eventId}/raffle/ingest-queue/retry", new { queueItemId = err.QueueItemId });
        retryResp.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await retryResp.Content.ReadFromJsonAsync<RetryDeadLettersHttpResponse>())!.Requeued.ShouldBe(1);

        await DrainQueueAsync(console, eventId);

        var paged = await console.GetFromJsonAsync<PagedResponse<RaffleParticipantDto>>(
            $"/v1/events/{eventId}/raffle/participants/paged?search=inexistente");
        paged.ShouldNotBeNull().Items.ShouldHaveSingleItem().CheckedIn.ShouldBeTrue();

        var resolveResp = await console.PostAsync($"/v1/events/{eventId}/raffle/ingest-errors/{err.Id}/resolve", content: null);
        resolveResp.StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var unresolved = await console.GetFromJsonAsync<PagedResponse<IngestErrorEntry>>(
            $"/v1/events/{eventId}/raffle/ingest-errors?stage=check_in&resolved=false");
        unresolved.ShouldNotBeNull().Total.ShouldBe(0);
    }

    private async Task DrainQueueAsync(HttpClient console, Guid eventId)
    {
        var worker = _factory.Services.GetRequiredService<CheckInQueueWorker>();
        for (var i = 0; i < 40; i++)
        {
            await worker.ProcessOnceAsync(CancellationToken.None);
            var summary = await console.GetFromJsonAsync<IngestQueueSummary>(
                $"/v1/events/{eventId}/raffle/ingest-queue/summary");
            if (summary is { Pending: 0, Processing: 0 })
                return;
            await Task.Delay(100);
        }
    }

    private async Task<HttpResponseMessage> PostIngestAsync(
        Guid eventId,
        string key,
        string signingSecret,
        string body,
        string? idempotencyKey = null)
    {
        using var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.AnonymousHeader, "true");
        client.DefaultRequestHeaders.Add("X-Api-Key", key);
        if (!string.IsNullOrEmpty(idempotencyKey))
            client.DefaultRequestHeaders.Add("Idempotency-Key", idempotencyKey);

        var time = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(signingSecret), Encoding.UTF8.GetBytes($"{time}.{body}"));
        client.DefaultRequestHeaders.Add("X-Webhook-Signature", $"t={time},v1={Convert.ToHexStringLower(hash)}");

        return await client.PostAsync(
            $"/v1/events/{eventId}/raffle/webhooks/ingest",
            new StringContent(body, Encoding.UTF8, "application/json"));
    }

    private static async Task<CreatedApiKeyResponse> CreateKeyAsync(HttpClient console)
    {
        var response = await console.PostAsJsonAsync("/v1/account/api-keys", new { name = "CheckIn Push" });
        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        return (await response.Content.ReadFromJsonAsync<CreatedApiKeyResponse>())!;
    }

    private HttpClient ClientFor(Guid accountId)
    {
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthHandler.AccountIdHeader, accountId.ToString("D"));
        return client;
    }

    private async Task<Guid> SeedProAccountAsync()
    {
        var id = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<EventsDbContext>();
        db.Accounts.Add(new AccountData
        {
            Id = id,
            Name = $"Cliente Ingest {id:N}",
            Plan = PlanCatalog.Pro,
            Status = AccountStatus.Active,
            PlanStartedAt = now,
            CreatedAt = now,
            UpdatedAt = now,
        });
        await db.SaveChangesAsync();
        return id;
    }

    private async Task<Guid> CreateEventAsync(Guid accountId)
    {
        using var client = ClientFor(accountId);
        var response = await client.PostAsJsonAsync("/v1/events", new
        {
            type = "Corporate",
            name = "Evento Ingest",
            startDate = "2026-12-17",
            endDate = "2026-12-18",
            language = "es",
            visibility = "private",
            city = "Santo Domingo",
            country = "República Dominicana",
            timeZone = "America/Santo_Domingo",
        });
        response.StatusCode.ShouldBe(HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<Guid>();
    }
}
