# Auditoría, Arquitectura de Eventos y Remediación Fase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Consolidar la arquitectura operativa de eventos de Sorteo360 y corregir los hallazgos críticos, importantes y menores de seguridad, concurrencia, contratos BE↔FE y resiliencia offline detectados en la auditoría de `events-service`, `convocatorias-service`, `notification-service`, `frontend/` e `infra/`.

**Architecture:** `events-service` actúa como autoridad única de padrón, puertas, check-in/check-out, sorteos y dinámicas de evento; `convocatorias-service` se restringe a campañas de invitación y portal RSVP; `notification-service` funciona como gateway SMTP durable (`SKIP LOCKED`). En frontend, el flujo de puerta/escáner se unifica sobre `events-service` con cola offline idempotente y contratos tipados alineados con el backend.

**Tech Stack:** .NET 10 / ASP.NET Core Minimal APIs / EF Core 10 + PostgreSQL 17 (`Npgsql`, xUnit), React 19 / TypeScript / Vite / TanStack Query / Tailwind CSS (Vitest, ESLint), Caddy 2 / Nginx.

**Spec:** `docs/specs/checkin-puerta-fase1.md` y `docs/specs/mensajes-companeros.md`

## Global Constraints

- Hacer `git commit` atómico tras completar y verificar cada tarea importante (TDD: test que falla → implementación mínima → test en verde → commit).
- Todas las migraciones de EF Core deben ser compatibles con PostgreSQL 17 sin usar `xmin` como token de concurrencia ni columnas de sistema implícitas.
- Aislamiento multi-tenant por `AccountId` **fail-closed** por defecto: cuando no hay cuenta autenticada, las consultas protegidas deben devolver vacío salvo un bypass explícito y auditado en rutas anónimas o workers.
- El reloj del escaneo (`actionAt`) manda en `batch-check-in`; se rechaza `actionAt > now + 5 min` con `DOOR_INVALID_ACTION_TIME`.
- `raffle_participant.checked_in` y `checked_in_at` conservan la **primera entrada** (requisito legal del sorteo); `inside_event` refleja presencia física actual.
- Las respuestas públicas y de proyector de `peer-messages` nunca exponen PII (correos, teléfonos ni cédulas).
- Preservar la línea base de pruebas sin regresiones: `events-service` (`917+` unit tests), `convocatorias-service` (`548+` unit tests), `notification-service` (`225+` unit tests) y `frontend` (`npx tsc -b`, `npm run lint`, `260+` Vitest).

## Review Focus

1. **Staff de puerta restringido a `Puerta A` enviando `doorId: null` o deshaciendo un `check-in` de `Puerta B`**: debe recibir `403 DOOR_WRONG_DOOR`, nunca evadir su asignación (`Task 1`).
2. **Dos escáneres simultáneos en una puerta con `capacity = 1` o un escaneo offline tardío llegando tras un `check-out`**: el aforo físico no puede superarse bajo concurrencia (`Task 2`) y un `in` histórico no puede resucitar `InsideEvent = true` después de una salida (`Task 1`).
3. **Reintentos HTTP de `batch-check-in` con `Idempotency-Key` y escaneos concurrentes mientras `vaciarColaLote` está en vuelo**: el header `Idempotency-Key` debe llegar intacto al servidor, los ítems recién escaneados no pueden perderse al resolverse el `await`, y los ítems omitidos en `resp.results` no pueden marcarse como enviados (`Task 4`).
4. **Desalineación de contratos en puertas (`allowedTypes` vs `allowedAttendeeTypes`, `byDoorDetail` vs `byDoor`, `participantType`)**: crear/editar puertas con tipos permitidos y leer ocupación por puerta en `PuertaPage` debe persistir y renderizar valores reales (`Task 3`).
5. **Contexto `ConvocatoriasDbContext` instanciado sin usuario autenticado (`_currentAccount == null`)**: debe comportarse fail-closed (`BypassAccountFilter == false`) para impedir fugas cross-tenant accidentales (`Task 6`).

---

# Parte I — Estudio y Análisis

## 1. Cómo funciona actualmente vs. cómo debe funcionar mejor

### Mapa actual de servicios y límites

- **Borde (`Caddy`, `infra/caddy/Caddyfile`)**: Termina TLS, bloquea `/admin*` y `/realms/master*` salvo `KEYCLOAK_ADMIN_ALLOWED_IPS`, y reenvía todo a `frontend:8080`. Actualmente `Caddyfile:19` fija `Permissions-Policy: "camera=(self), microphone=(), geolocation=(), payment=()"`, pisando el `geolocation=(self)` configurado en `frontend/nginx.conf` (rompe dinámicas con geocerca).
- **Gateway de facto (`frontend`, `nginx-unprivileged:8080`)**: Sirve la SPA y enruta `/v1/*` hacia `events-service`, `convocatorias-service` y `notification-service`. Las reglas de proxy están duplicadas manualmente entre `frontend/nginx.conf` y `frontend/vite.config.ts`.
- **`events-service` (BD `events`)**: Núcleo operativo de eventos, sesiones, padrón (`raffle_participant`), conectores (`lookup`/`roster_url`), puertas (`DoorService`, `check-in`/`check-out`/`batch-check-in`/`walk-in`/`door-assignments`), proveedores, sorteos/tómbola/actas PDF (`MigraDocNotarialRecordRenderer`), cola de ingesta (`CheckInQueueWorker`), facturas, dinámicas (`PersistentModality` en `events.modality_state`), `peer-messages` y cuentas/planes.
- **`convocatorias-service` (BD `convocatorias`)**: Campañas de invitación, plantillas, carga Excel, `ContactBook`, portal público RSVP (`/v1/public/*`), y **un flujo paralelo de check-in en puerta** (`/v1/convocatorias/events/{id}/check-ins`, `registrations/door`).
- **`notification-service` (BD `notifications`)**: Gateway SMTP sin copy ni dominio (ADR-0020), cola durable con `FOR UPDATE SKIP LOCKED` (`NotificationDrainWorker`), webhook SendGrid ECDSA (`/hooks/sendgrid/events`) e historial solo lectura (`GET /v1/notifications`).
- **`keycloak` (BD `keycloak`) + `postgres:17-alpine`**: 1 instancia PostgreSQL compartida (TLS `verify-full`) con 4 bases de datos aisladas. `RequireAccountClaimMiddleware` exige claim `account_id` activo.

### Acoplamientos, cuellos de botella y SPOFs actuales

1. **Doble verdad de Check-in / Puerta**: `PwaScannerPage.tsx` (`/scanner`) ejecuta check-in online contra `convocatorias-service`, pero ante fallo de red encola en `colaCheckin.ts` y al reconectar sincroniza vía `api.batchCheckIn` contra **`events-service`** (`/v1/events/{id}/door/batch-check-in`). Además, `RaffleEnrollmentWorker` hace polling cada 30s (lotes de 50) en `convocatorias` para empujar confirmados por HTTP a `events-service`.
2. **Proyector descargando el padrón completo**: En sala de espera con QR de registro visible, `ProyectorPage.tsx:53` llama `useRaffleParticipants(eventId, 10_000)` cada 10s solo para contar presentes, generando cuello de red y base de datos con miles de asistentes.
3. **Estado en RAM que impide múltiples réplicas**: `PersistentModality`/`ModalityMap` (`ConcurrentDictionary` + snapshot JSONB), `PublicRateLimits` (`FixedWindow` en memoria), `FailedCodeLimiter` / `AttemptLimiter` / `WebhookReplayGuard` (`IMemoryCache`), `RaffleWinnerNotificationWorker` (`Channel` en memoria, `DropWrite` si >1024) y `CampaignHandoffWorker` (`Channel<Guid>` en memoria; un reinicio deja la campaña en estado `sending` varada hasta `resume-handoff` manual).
4. **SPOF de infraestructura**: 1 contenedor por servicio, 1 instancia PostgreSQL y 1 Keycloak.

### Cómo debe funcionar mejor

- **Autoridad única de puerta**: Consolidar toda la operación de puerta/escáner (`PwaScannerPage`, `PuertaPage`, `CheckinPage`) sobre `events-service`. `convocatorias-service` debe limitarse a invitaciones/RSVP y sincronizar altas al padrón, retirando su flujo paralelo de check-in en puerta.
- **Sacar el enrutamiento API de la SPA**: Mover el proxy `/v1/*` a Caddy (o gateway dedicado) para desacoplar despliegues del frontend de las rutas de backend y evitar mantener dos copias (`nginx.conf` y `vite.config.ts`).
- **Endpoint ligero de conteo para Proyector**: Reemplazar el polling del padrón entero en `ProyectorPage.tsx` por un endpoint de conteo/resumen (o SSE).
- **Colas y estado 100% en PostgreSQL**: Replicar el patrón de `CheckInQueueWorker` (`checkin_ingest_queue`) y `NotificationDrainWorker` (`SKIP LOCKED`) para `CampaignHandoffWorker`, `RaffleWinnerNotificationWorker` y rate-limits/anti-replay si se escala a >1 réplica.

---

## 2. Qué funciones pueden estar por separado y cuáles deben permanecer juntas

| Dominio / Vista | Decisión | Justificación (cohesión / acoplamiento) |
| --- | --- | --- |
| **Convocatorias** (campañas, plantillas, portal RSVP) | **Separado** (`convocatorias-service`) | Superficie pública anónima aislada (ADR-0017) y reglas estrictas de supresión (`503 CRM_UNAVAILABLE`). |
| **Notificaciones** (SMTP, webhook SendGrid, historial) | **Separado** (`notification-service`) | Plumbing transversal sin lógica de dominio (ADR-0020); desacopla latencia SMTP y retención de envíos. |
| **Check-in / Puerta** (aforo, sesiones, walk-ins, proveedores) | **Junto con Eventos/Padrón** (`events-service`) | Comparte `raffle_participant`, `event_door`, `session` y elegibilidad en vivo. Debe unificarse aquí y retirarse de `convocatorias-service`. |
| **Sorteos / Dinámicas** (tómbola, acta PDF, ruleta, trivia) | **Junto con Eventos/Padrón** (`events-service`) | El freeze del bombo y exclusiones requieren lectura transaccional del padrón y asistencia (ADR-0022). *Nota*: si actas de 10k premios (~65s) saturan la API, extraer solo el renderizado PDF a worker. |
| **Gafetes** (`gafetes.ts`, `BadgesGeneratorModal.tsx`) | **Desacoplado en cliente** | 100% client-side (`jsPDF` + `qrcode` + canvas a 200 dpi). No carga el backend; debe seguir desacoplado del sorteo. |
| **Fidelidad / Campañas sin evento** (`00-campaigns.md`) | **Separado como módulo/servicio autónomo** | Ciclo de vida de 12 meses (lotes FIFO, BINs, canje en caja, stock), distinto al evento puntual; expone solo emisión de boletos al sorteo. |
| **Mensajes entre compañeros** (`peer-messages`) | **Módulo opcional desacoplado** | Reutiliza `raffle_participant.qr_code`, pero tiene tráfico alto (`1200/120` rpm) y moderación propia; aislado de transacciones críticas de puerta y tómbola. |
| **Vistas FE: Consola vs Puerta vs Proyector vs Kiosco público** | **Separado por rol/superficie** | Consola (`AppShell`), Puerta (`/puerta/:eventId` + `/scanner` unificados sin chrome), Proyector (salida pasiva sin controles) y Kiosco (`/publico/*` sin Keycloak y bundle ligero). |

---

## 3. Flujo de los eventos en 4 situaciones reales

1. **Fiesta corporativa (sorteo + mensajes entre compañeros + proyector)**:
   - Carga de padrón → Check-in en puerta (`PuertaPage`) → Invitado abre `/publico/mensajes/:eventId` con `qrCode` → Mensajes públicos en `moderated_wall` nacen `pending` → Organizador aprueba/fija en `/mensajes/:eventId` → Proyección en `/proyector/:eventId` o `/mensajes-proyector/:eventId` → Sorteo con `requiresCheckIn`, acta PDF y `RaffleWinnerNotificationWorker`.
   - *Riesgos*: `BroadcastChannel` (`proyeccion.ts`) exige que consola y proyector corran en la misma laptop; todo el salón comparte IP para `PeerMessages`.
2. **Conferencia / expo masiva multipuerta y multisesión**:
   - Puertas por sesión (`session_id`, `capacity`, `opens_at`/`closes_at`, `allowed_types`) + `door_assignment` con caducidad automática para `event_staff` (`EndDate + EndTime + 4h`) → Múltiples escáneres (`PuertaPage`) → Offline en `colaCheckin.ts` (lotes de 200, `idempotencyKey`, `actionAt`) → `batch-check-in` ordena `actionAt ASC`, bloquea fila `FOR UPDATE`, conserva primera entrada (`supersededLaterScan`) y actualiza `inside_event` vía `check-out`.
   - *Riesgos*: Sin lock por `door_id` en `event_door`, lotes/peticiones paralelas pueden superar `capacity` (`Task 2`); `ProyectorPage` descargando el padrón completo cada 10s satura la red (`Task 6`).
3. **Evento privado por invitación**:
   - Selección en `convocatorias` con check de supresión → `POST .../launch` (`202`) → `CampaignHandoffWorker` encola y emite tokens → `notification-service` envía SMTP y procesa webhook SendGrid → Portal `/publico/registro` (POST con token en body) → `RaffleEnrollmentWorker` (cada 30s) inscribe en `events-service`.
   - *Riesgos*: Reinicio durante envío deja la campaña en `sending` (requiere `resume-handoff` manual); latencia de hasta 30s para aparecer en puerta tras registrarse.
4. **Campaña de fidelidad / sorteo por facturas**:
   - Ingesta vía API (`POST /v1/events/{id}/entries` con API Key + HMAC) o portal `/facturas/:eventId` (foto + NCF manual) → Boletos ponderados (`AddTicketsAsync` atómico) → Sorteo ponderado (`S1`) + verificación SHA-256.
   - *Riesgos*: Portal público limitado a `10 writes/min` por IP (`PublicRateLimits.Invoices`); NCF único por evento sin RNC permite colisiones entre comercios; falta job de retención/purga automática (Ley 172-13) para fotos de facturas/cédulas equivalente al de 90 días de `VendorRetentionWorker`.

---

## 4. Adaptación al mundo real

- **Wi-Fi compartido saturado (rate limit por IP)**: `PublicRateLimits` aplica ventana fija por IP (`EventRegistration`: 30 writes/min, `Invoices`: 10, `PrizeWheel`: 30, `QuickSplit`: 10, `PeerMessages`: 120; `convocatorias`: 60 req/min). En un salón con NAT único y cientos de asistentes escaneando un QR proyectado, la mayoría recibirá `429 RATE_LIMITED`. *Mitigación recomendada*: particionar la clave de rate-limit por `(IP + eventId + token/huella)` o escalar cupos según tamaño del evento.
- **Tablets sin internet y desfase de reloj**: `colaCheckin.ts` usa `localStorage` (riesgo de cuota/modo privado; `vaciarColas()` limpia al cerrar sesión). `batch-check-in` rechaza `actionAt > now + 5 min` (`DOOR_INVALID_ACTION_TIME`): una tablet offline con reloj adelantado >5 min perderá sus escaneos al reconectar, y una atrasada puede sobrescribir entradas posteriores (`supersededLaterScan`). *Mitigación*: calcular skew contra el header `Date` del servidor cuando hay red para ajustar `actionAt` local, y migrar la cola a IndexedDB en una fase posterior.
- **Múltiples escáneres simultáneos en puerta**: La idempotencia por `(event_id, idempotency_key)` y `SELECT ... FOR UPDATE` en `raffle_participant` evitan duplicados de la misma persona. Se requiere además serializar por `door_id` para aforo físico estricto (`Task 2`) y eliminar el polling del padrón completo desde `ProyectorPage` (`Task 6`).
- **Impresión de gafetes en sitio**: `gafetes.ts` renderiza PDFs en el navegador (`jsPDF`), sin carga al servidor y funcional offline, pero lotes grandes saturan RAM en tablets básicas y falta salida térmica directa (ZPL/ESC-POS) para impresión 1-a-1 en puerta.
- **Operación en salón offline y estrés**: `docker-compose.salon.yml` + `Caddyfile.salon` (`tls internal`) resuelven operación 100% local en mini-PC (instalando `caddy-local-ca.crt` en tablets para habilitar cámara QR). `nginx.conf` amplía `proxy_read_timeout 300s` para actas de 10k premios (~65s).
- **Resiliencia ante reinicios y réplicas**: `CheckInQueueWorker`, `NotificationDrainWorker`, `RaffleEnrollmentWorker` y `events.modality_state` sobreviven reinicios; en cambio, `PersistentModality`/`ModalityMap`, `PublicRateLimits`, `FailedCodeLimiter`, `AttemptLimiter`, `WebhookReplayGuard`, `RaffleWinnerNotificationWorker` y `CampaignHandoffWorker` dependen de RAM local y no soportan múltiples réplicas ni garantizan continuidad de colas en memoria tras reinicios en caliente.

---

# Parte II — Plan de Implementación por Tareas

### Task 1: Seguridad y puertas en backend (`CheckStaffAccessAsync`, `UndoCheckIn`, `BatchCheckInEntryAsync`, `UndoAsync`)

**Files:**
- Modify: `events-service/Sorteo360.Events.Infrastructure/Database/DoorAssignmentRepository.cs:115-153`
- Modify: `events-service/Sorteo360.Events.Web/EventEndpoints/DoorEndpoints.cs:233-348`
- Modify: `events-service/Sorteo360.Events.Core/Doors/Doors.cs:798-815` (`UndoAsync`)
- Modify: `events-service/Sorteo360.Events.Infrastructure/Database/DoorRepository.cs:397-438,518-555`
- Test: `events-service/Sorteo360.Events.Tests.Unit/Doors/DoorSecurityAndUndoTests.cs` (o suite existente en `Doors/`)

**Interfaces:**
- Consumes: `IDoorAssignmentRepository.CheckStaffAccessAsync(Guid eventId, Guid userId, Guid? doorId, string requiredRole, DateTimeOffset now, CancellationToken ct)`
- Produces: `IDoorRepository.GetCheckInDoorIdAsync(Guid rosterId, Guid checkInId, CancellationToken ct) -> Task<Result<Guid?, BaseError>>` (para validar puerta en `UndoCheckIn`), `CheckStaffAccessAsync` estricto cuando el staff tiene puertas asignadas (`DoorId != null`) y recibe `doorId == null`.

- [ ] **Step 1: Write the failing test**

```csharp
[Fact]
public async Task CheckStaffAccess_StaffRestringidoAPuertaA_RechazaDoorIdNullConWrongDoor()
{
    // Staff tiene asignación activa solo para doorA (DoorId != null), sin asignación global (DoorId == null).
    var result = await repo.CheckStaffAccessAsync(eventId, staffUserId, doorId: null, DoorAssignmentRole.Write, now, CancellationToken.None);
    Assert.True(result.IsFailure);
    Assert.Equal("DOOR_WRONG_DOOR", result.Error.Code);
}

[Fact]
public async Task BatchCheckInEntry_EscaneoHistoricoTrasCheckOut_NoResucitaInsideEvent()
{
    // Participante entró 10:00 y salió 11:00 (CheckedOutAt = 11:00, InsideEvent = false).
    // Llega escaneo offline con actionAt = 10:05.
    var outcome = await repo.BatchCheckInEntryAsync(rosterId, participantId, door, "qr", staffId, "Staff", t1005, "key-1005", false, CancellationToken.None);
    Assert.True(outcome.IsSuccess);
    var p = await db.RaffleParticipants.AsNoTracking().FirstAsync(x => x.Id == participantId);
    Assert.False(p.InsideEvent);
}

[Fact]
public async Task UndoAsync_DeshacerOut_LimpiaCheckedOutAtYRestauraInsideEvent()
{
    // Tras check-in + check-out, UndoAsync(outId) debe poner InsideEvent = true y CheckedOutAt = null en el 'in' cerrado.
    var undone = await repo.UndoAsync(rosterId, outId, now, CancellationToken.None);
    Assert.True(undone.IsSuccess && undone.Value);
    var p = await db.RaffleParticipants.AsNoTracking().FirstAsync(x => x.Id == participantId);
    var inRow = await db.CheckIns.AsNoTracking().FirstAsync(c => c.Id == inId);
    Assert.True(p.InsideEvent);
    Assert.Null(inRow.CheckedOutAt);
}

[Fact]
public async Task UndoAsync_DeshacerInConOtroInActivo_MantieneCheckedInYRecalculaPrimeraEntrada()
{
    // Participante tiene dos 'in' activos (t1 y t2); al deshacer t1, CheckedIn sigue true y CheckedInAt pasa a t2.
    var undone = await repo.UndoAsync(rosterId, in1Id, now, CancellationToken.None);
    Assert.True(undone.IsSuccess && undone.Value);
    var p = await db.RaffleParticipants.AsNoTracking().FirstAsync(x => x.Id == participantId);
    Assert.True(p.CheckedIn);
    Assert.Equal(t2, p.CheckedInAt);
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --filter "FullyQualifiedName~DoorSecurityAndUndoTests" --no-restore`
Expected: FAIL (actualmente `CheckStaffAccessAsync` devuelve success con `doorId: null`, `BatchCheckInEntryAsync` pone `InsideEvent = true`, y `UndoAsync` deja `CheckedOutAt` sucio y borra `CheckedIn`).

- [ ] **Step 3: Implement strict door access, historical scan handling, and `UndoAsync` sync**

1. En `DoorAssignmentRepository.CheckStaffAccessAsync` (`:134`): si `doorId is null`, solo coinciden asignaciones globales (`a.DoorId is null`); si `doorId is not null`, coinciden `a.DoorId is null || a.DoorId == doorId`. Así un staff atado a `Puerta A` nunca pasa con `doorId == null`.
2. En `DoorEndpoints.UndoCheckIn` (`:345`): resolver el `doorId` del `checkInId` antes de autorizar (`service.GetCheckInDoorIdAsync(eventId, checkInId, ct)`) y pasarlo a `CheckStaffAccessAsync` en lugar de `null`.
3. En `DoorRepository.BatchCheckInEntryAsync` (`:397-438`): al consultar `liveIn`, verificar si existe una salida (`direction == "out" && UndoneAt == null && At > actionAt`) o un `in` ya cerrado (`CheckedOutAt != null && CheckedOutAt > actionAt`). Si el escaneo histórico queda antes de un `check-out` posterior, insertar el registro histórico con `CheckedOutAt = nextOut.At` y **no** activar `participant.InsideEvent = true` (solo actualizar `CheckedInAt`/`CheckedInDoorName` si `actionAt < participant.CheckedInAt`).
4. En `DoorRepository.UndoAsync` (`:518-555`):
   - Si `entry.Direction == "out"`: limpiar `CheckedOutAt = null` en las filas `"in"` cerradas por esa salida (`UndoneAt == null && CheckedOutAt == entry.At`) y actualizar `InsideEvent = true` si hay al menos un `"in"` de evento activo (`SessionId == null && UndoneAt == null && CheckedOutAt == null`).
   - Si `entry.Direction == "in"` (`SessionId == null`): buscar el siguiente `"in"` no deshecho (`UndoneAt == null && SessionId == null`) ordenado por `At ASC`. Si existe, recalcular `CheckedIn = true`, `CheckedInAt = nextIn.At`, `InsideEvent = (nextIn.CheckedOutAt == null)`, `CheckedInDoorName`, `CheckedInByName`; si no existe ninguno, limpiar `CheckedIn = false`, `CheckedInAt = null`, `InsideEvent = false`.

- [ ] **Step 4: Run test to verify it passes**

Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --no-restore`
Expected: PASS (`921+` tests passed, 0 failed).

- [ ] **Step 5: Commit**

```bash
git add events-service/Sorteo360.Events.Infrastructure/Database/DoorAssignmentRepository.cs events-service/Sorteo360.Events.Web/EventEndpoints/DoorEndpoints.cs events-service/Sorteo360.Events.Core/Doors/Doors.cs events-service/Sorteo360.Events.Infrastructure/Database/DoorRepository.cs events-service/Sorteo360.Events.Tests.Unit/Doors/DoorSecurityAndUndoTests.cs
git commit -m "fix(events): enforce door assignment on null doorId, preserve checkout state on offline batch, and sync UndoAsync"
```

---

### Task 2: Lock de aforo físico por `event_door` e idempotencia/rendimiento en `batch-check-in`

**Files:**
- Modify: `events-service/Sorteo360.Events.Core/Doors/Doors.cs:520-590,674-805`
- Modify: `events-service/Sorteo360.Events.Infrastructure/Database/DoorRepository.cs:220-290,319-440`
- Test: `events-service/Sorteo360.Events.Tests.Unit/Doors/DoorCapacityAndBatchTests.cs`

**Interfaces:**
- Consumes: `IDoorRepository`
- Produces: `IDoorRepository.FindExistingIdempotencyKeysAsync(Guid rosterId, IReadOnlyCollection<string> keys, CancellationToken ct) -> Task<Result<IReadOnlyDictionary<string, BatchCheckInEntryOutcome>, BaseError>>` y bloqueo transaccional `SELECT id FROM events.event_door WHERE id = {doorId} FOR UPDATE` al validar `door.Capacity`.

- [ ] **Step 1: Write the failing test**

```csharp
[Fact]
public async Task CheckInAsync_DosPeticionesConcurrentesConCapacidad1_SoloUnaEntraYLaOtraRecibeDoorCapacityReached()
{
    // Puerta con Capacity = 1; dos participantes distintos ejecutan CheckInAsync en paralelo.
    var tasks = new[]
    {
        service.CheckInAsync(eventId, null, p1Id, doorId, "qr", staffId, "Staff", CancellationToken.None),
        service.CheckInAsync(eventId, null, p2Id, doorId, "qr", staffId, "Staff", CancellationToken.None),
    };
    var results = await Task.WhenAll(tasks);
    Assert.Single(results, r => r.IsSuccess && r.Value.Status == DoorCheckInStatus.Entered);
    Assert.Single(results, r => r.IsFailure && r.Error.Code == "DOOR_DOOR_CAPACITY_REACHED");
}

[Fact]
public async Task BatchCheckInAsync_PrefetchDeIdempotencia_NoEjecutaNPlus1PorCadaItem()
{
    // Lote con 50 ítems (25 nuevos, 25 duplicados) llama FindExistingIdempotencyKeysAsync una sola vez.
    var result = await service.BatchCheckInAsync(eventId, items50, staffId, "Staff", CancellationToken.None);
    Assert.True(result.IsSuccess);
    Assert.Equal(50, result.Value.Count);
    repoMock.Verify(r => r.FindExistingIdempotencyKeysAsync(rosterId, It.IsAny<IReadOnlyCollection<string>>(), It.IsAny<CancellationToken>()), Times.Once);
    repoMock.Verify(r => r.FindIdempotentCheckInAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --filter "FullyQualifiedName~DoorCapacityAndBatchTests" --no-restore`
Expected: FAIL (`FindExistingIdempotencyKeysAsync` no existe y `CheckInAsync` lee `CountInsideDoorAsync` fuera de transacción sin lock en `event_door`).

- [ ] **Step 3: Implement `event_door` `FOR UPDATE` lock and batch idempotency pre-fetch**

1. En `DoorRepository.CheckInAsync` y `DoorRepository.BatchCheckInEntryAsync`: cuando `door?.Capacity is { } cap && !authorizeOverLimit`, dentro de la transacción ejecutar `SELECT id AS "Value" FROM events.event_door WHERE id = {door.Id} FOR UPDATE` **antes** de contar ocupación (`CountInsideDoorAsync` inline dentro de la misma transacción) y de insertar el `CheckInData`. En `Doors.CheckInAsync` (`:521-528`), mover la validación estricta de `Capacity` dentro de `DoorRepository.CheckInAsync` (manteniendo un fast-path opcional o delegando directo al repositorio transaccional) para eliminar la ventana TOCTOU.
2. En `DoorRepository`: agregar `FindExistingIdempotencyKeysAsync(Guid rosterId, IReadOnlyCollection<string> keys, CancellationToken ct)` que consulta en un solo `WHERE EventId == rosterId && IdempotencyKey != null && keys.Contains(IdempotencyKey)`.
3. En `Doors.BatchCheckInAsync` (`:674-805`): pre-cargar todas las `idempotencyKey` válidas con `FindExistingIdempotencyKeysAsync` antes del bucle y pre-cargar participantes por códigos/IDs en lote cuando sea posible; además, guardar en memoria del lote (`seenInBatch`) los resultados deterministas (`Already`/`Denied`/`NotFound`/`Ambiguous`/`NotRegistered`/`NotInside`) para claves repetidas dentro del mismo lote.

- [ ] **Step 4: Run test to verify it passes**

Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --no-restore`
Expected: PASS (`923+` tests passed, 0 failed).

- [ ] **Step 5: Commit**

```bash
git add events-service/Sorteo360.Events.Core/Doors/Doors.cs events-service/Sorteo360.Events.Infrastructure/Database/DoorRepository.cs events-service/Sorteo360.Events.Tests.Unit/Doors/DoorCapacityAndBatchTests.cs
git commit -m "fix(events): serialize door capacity check with FOR UPDATE on event_door and batch idempotency lookup"
```

---

### Task 3: Alineación de contratos BE ↔ FE (`allowedTypes`, `byDoorDetail`, `participantType`, `mockClient.ts`)

**Files:**
- Modify: `frontend/src/api/types.ts:2680-2740,2870-2890`
- Modify: `frontend/src/api/http.ts:880-920`
- Modify: `frontend/src/features/sorteo/components/PuertasCard.tsx`
- Modify: `frontend/src/features/sorteo/PuertaPage.tsx:266-274,1048-1062`
- Modify: `frontend/src/api/mock/mockClient.ts:950-985`
- Test: `frontend/src/features/sorteo/__tests__/doorContracts.test.ts`

**Interfaces:**
- Consumes: `DoorRequest`/`DoorResponse` (`allowedTypes`), `DoorSummary` (`byDoor` + `byDoorDetail`), `DoorPersonResponse` (`participantType`) definidos en `events-service/Sorteo360.Events.Web/EventEndpoints/DoorEndpoints.cs` y `Doors.cs`.
- Produces: Tipos TS alineados `EventDoor.allowedTypes`, `DoorConfigInput.allowedTypes`, `DoorSummary.byDoorDetail?: DoorArrivalsByDoor[]`, `DoorPerson.participantType?: string | null` y deduplicación por `idempotencyKey` en `mockClient.batchCheckIn`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest'
import { mockClient } from '@/api/mock/mockClient'

describe('Door BE-FE contracts & mockClient', () => {
  it('createDoor envía allowedTypes (no allowedAttendeeTypes) y batchCheckIn deduplica idempotencyKey', async () => {
    const door = await mockClient.createDoor('ev-1', 'VIP', null, 'attendees', {
      capacity: 50,
      allowedTypes: ['vip'],
    })
    expect(door.allowedTypes).toEqual(['vip'])

    const item = {
      idempotencyKey: 'idem-1',
      code: 'QR-1',
      doorId: door.id,
      action: 'in' as const,
      actionAt: new Date().toISOString(),
      method: 'qr' as const,
    }
    const r1 = await mockClient.batchCheckIn('ev-1', { items: [item] })
    const r2 = await mockClient.batchCheckIn('ev-1', { items: [item] })
    expect(r1.results[0].status).toBe('entered')
    expect(r2.results[0].status).toBe('duplicate')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx --prefix frontend vitest run src/features/sorteo/__tests__/doorContracts.test.ts`
Expected: FAIL (`allowedTypes` no existe en `DoorConfigInput`/`EventDoor`, y `mockClient.batchCheckIn` devuelve `'entered'` en la segunda llamada en lugar de `'duplicate'`).

- [ ] **Step 3: Align TS types, HTTP payloads, `PuertaPage`/`PuertasCard`, and `mockClient.ts`**

1. En `frontend/src/api/types.ts`: renombrar `allowedAttendeeTypes` → `allowedTypes` en `EventDoor` (`:2688`) y `DoorConfigInput` (`:2695`); agregar `byDoorDetail?: DoorArrivalsByDoor[]` en `DoorSummary` (`:2875`); verificar `participantType?: string | null` en `DoorPerson` (`:2732`).
2. En `frontend/src/api/http.ts` (`createDoor` y `updateDoor`, `:882,908`) y `PuertasCard.tsx`: enviar y leer `allowedTypes` (eliminando `allowedAttendeeTypes`).
3. En `frontend/src/features/sorteo/PuertaPage.tsx` (`:266-274,1048-1062`): leer primero `resumen?.byDoorDetail ?? resumen?.byDoor` para obtener `doorId`, `doorName`, `capacity`, `inCount`, `currentlyInside`.
4. En `frontend/src/api/mock/mockClient.ts` (`:950-985`): soportar `allowedTypes` en `createDoor`/`updateDoor`, poblar `byDoorDetail` en `getDoorSummary`, y en `batchCheckIn` registrar `idempotencyKey` procesadas en un `Map<string, BatchCheckInItemResult>` por evento para devolver `status: 'duplicate'` en reintentos, sin castear `ambiguous`/`not_registered` inválidos.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx --prefix frontend vitest run src/features/sorteo/__tests__/doorContracts.test.ts && npx --prefix frontend tsc -b`
Expected: PASS (0 errores de TS, tests en verde).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/api/http.ts frontend/src/features/sorteo/components/PuertasCard.tsx frontend/src/features/sorteo/PuertaPage.tsx frontend/src/api/mock/mockClient.ts frontend/src/features/sorteo/__tests__/doorContracts.test.ts
git commit -m "fix(frontend): align door contracts (allowedTypes, byDoorDetail, participantType) and mock batch idempotency"
```

---

### Task 4: Bugs críticos de frontend (`http.ts` `Idempotency-Key`, `PuertaPage.tsx:540`, `colaCheckin.ts`)

**Files:**
- Modify: `frontend/src/api/http.ts:235-256` (`fetchWithSession`)
- Modify: `frontend/src/features/sorteo/PuertaPage.tsx:86-107,538-553`
- Modify: `frontend/src/features/sorteo/colaCheckin.ts:255-368`
- Modify: `frontend/src/features/scanner/PwaScannerPage.tsx:87-105`
- Modify: `frontend/src/features/convocatorias/CheckinPage.tsx:128-146`
- Modify: `frontend/src/features/sorteo/components/ParticipantesTable.tsx:1351-1371`
- Test: `frontend/src/features/sorteo/__tests__/colaCheckin.test.ts` y `frontend/src/api/__tests__/fetchWithSession.test.ts`

**Interfaces:**
- Consumes: `BatchCheckInRequest`, `BatchCheckInResponse`
- Produces: `fetchWithSession` fusionando `init?.headers` con `headers` de sesión; `vaciarColaLote` con lock `inFlight` por `eventId`, preservación de ítems encolados durante el `await` y retención de ítems omitidos en `resp.results`.

- [ ] **Step 1: Write the failing test**

```ts
// fetchWithSession.test.ts
it('preserva Idempotency-Key de init.headers junto con Authorization', async () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }))
  await api.batchCheckIn('ev-1', { items: [] }, 'batch-key-123')
  const [, init] = fetchSpy.mock.calls[0]
  const hdrs = new Headers(init?.headers)
  expect(hdrs.get('Idempotency-Key')).toBe('batch-key-123')
  expect(hdrs.get('Content-Type')).toBe('application/json')
})

// colaCheckin.test.ts
it('vaciarColaLote no pierde lecturas encoladas durante el await y retiene ítems no reportados en results', async () => {
  encolar('ev-1', 'QR-1', { action: 'in' })
  encolar('ev-1', 'QR-2', { action: 'in' })
  const resultado = await vaciarColaLote('ev-1', async (items) => {
    // Mientras el request está en vuelo, el operador escanea QR-3
    encolar('ev-1', 'QR-3', { action: 'in' })
    // El servidor solo reporta QR-1; omite QR-2
    return {
      results: [{ idempotencyKey: items[0].idempotencyKey, status: 'entered', checkInId: 'c1', effectiveAt: new Date().toISOString() }],
    }
  })
  const restantes = leerCola('ev-1')
  expect(resultado.enviados).toBe(1)
  expect(restantes.map((x) => x.codigo)).toEqual(['QR-2', 'QR-3'])
})

it('vaciarColaLote serializa llamadas concurrentes sobre el mismo eventId', async () => {
  encolar('ev-1', 'QR-1', { action: 'in' })
  let llamadas = 0
  const enviar = vi.fn(async (items) => {
    llamadas++
    await new Promise((r) => setTimeout(r, 20))
    return { results: items.map((i) => ({ idempotencyKey: i.idempotencyKey, status: 'entered' as const })) }
  })
  await Promise.all([vaciarColaLote('ev-1', enviar), vaciarColaLote('ev-1', enviar)])
  expect(llamadas).toBe(1)
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx --prefix frontend vitest run src/features/sorteo/__tests__/colaCheckin.test.ts src/api/__tests__/fetchWithSession.test.ts`
Expected: FAIL (`Idempotency-Key` sobrescrito, `QR-3` y `QR-2` perdidos, `llamadas === 2`).

- [ ] **Step 3: Implement header merge, `PuertaPage` error code fix, and race-safe `colaCheckin.ts`**

1. En `frontend/src/api/http.ts:240-253` (`fetchWithSession`): construir `const merged = new Headers(init?.headers)` y aplicar cada par de `headers` (`Authorization`, `CABECERA_CUENTA`, `Content-Type` si no viene) sin descartar `init?.headers` como `Idempotency-Key`.
2. En `frontend/src/features/sorteo/PuertaPage.tsx:540`: aceptar `registrar.error.code === 'DOOR_DOOR_CAPACITY_REACHED' || registrar.error.code === 'DOOR_CAPACITY_REACHED'` para habilitar el botón *"Autorizar sobre el aforo y dejar entrar"* tanto para límite físico de puerta como para tope del plan vía lookup.
3. En `frontend/src/features/sorteo/colaCheckin.ts`:
   - Agregar un `Map<string, Promise<...>>` (`enVueloPorEvento`) en `vaciarCola` y `vaciarColaLote` para serializar/coalescer sincronizaciones concurrentes sobre el mismo `eventId`.
   - Tras `await enviarLote(...)`, releer `leerCola(eventId)` fresca y filtrar por `idempotencyKey`: eliminar solo los ítems del lote cuyo `res` exista en `porClave` y haya sido aceptado o rechazado definitivamente; **conservar** tanto los ítems del lote omitidos en `resp.results` como cualquier ítem nuevo encolado durante el `await`.
   - Asegurar que `PuertaPage.tsx`, `PwaScannerPage.tsx`, `CheckinPage.tsx` y `ParticipantesTable.tsx` usen `vaciarColaLote` (con `inFlight` guard en `useEffect`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx --prefix frontend vitest run src/features/sorteo/__tests__/colaCheckin.test.ts src/api/__tests__/fetchWithSession.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/http.ts frontend/src/features/sorteo/PuertaPage.tsx frontend/src/features/sorteo/colaCheckin.ts frontend/src/features/scanner/PwaScannerPage.tsx frontend/src/features/convocatorias/CheckinPage.tsx frontend/src/features/sorteo/components/ParticipantesTable.tsx frontend/src/features/sorteo/__tests__/colaCheckin.test.ts frontend/src/api/__tests__/fetchWithSession.test.ts
git commit -m "fix(frontend): preserve Idempotency-Key in fetchWithSession, fix capacity error check, and make colaCheckin race-safe"
```

---

### Task 5: Flujos frontend de check-in y `peerMessages` (BE + FE)

**Files:**
- Modify: `frontend/src/features/convocatorias/CheckinPage.tsx:128-146,258-288`
- Modify: `frontend/src/features/sorteo/components/ParticipantesTable.tsx:1355,1372-1399`
- Modify: `frontend/src/app/App.tsx:232,265,318`
- Modify: `frontend/src/features/peerMessages/api.ts:383-480`
- Modify: `events-service/Sorteo360.Events.Infrastructure/Database/PeerMessageRepository.cs:11-20,169-189`
- Test: `frontend/src/features/peerMessages/__tests__/peerMessagesMock.test.ts` y `events-service/Sorteo360.Events.Tests.Unit/PeerMessages/PeerMessageRepositoryTests.cs`

**Interfaces:**
- Consumes: `MENSAJES_KEY` (`'evento.peer-messages'`), `RequireFeature`, `IPeerMessageRepository`
- Produces: `CheckinPage.marcarCheckin` con rollback ante error no transitorio; `ParticipantesTable.processCode` mostrando mensaje real de `ApiError`; `PeerMessageRepository.ModerateAsync` rechazando `pin`/`unpin` sobre privados o no aprobados; `FindEventAsync` resolviendo `ParentEventId`.

- [ ] **Step 1: Write the failing test**

```csharp
// PeerMessageRepositoryTests.cs
[Fact]
public async Task ModerateAsync_PinEnMensajePendienteOPrivado_DevuelveNullSinMutarPinned()
{
    var res = await repo.ModerateAsync(eventId, pendingMsgId, modUserId, "pin", CancellationToken.None);
    Assert.Null(res);
    var row = await db.PeerMessages.AsNoTracking().FirstAsync(m => m.Id == pendingMsgId);
    Assert.False(row.Pinned);
}

[Fact]
public async Task FindEventAsync_ConIdDeSorteoHijo_ResuelveAccountIdDelEvento()
{
    var info = await repo.FindEventAsync(childRaffleId, CancellationToken.None);
    Assert.NotNull(info);
}
```

```ts
// peerMessagesMock.test.ts
it('getInbox filtra por destinatario y sendMessage valida SELF_NOT_ALLOWED y maxLength', async () => {
  await expect(
    peerMessagesApi.sendMessage('ev-1', 'QR-1', {
      recipientParticipantId: 'peer-self',
      body: 'hola',
      visibility: 'public',
      isAnonymous: false,
    }),
  ).rejects.toMatchObject({ code: 'PEER_MESSAGE_SELF_NOT_ALLOWED' })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --filter "FullyQualifiedName~PeerMessageRepositoryTests" --no-restore && npx --prefix frontend vitest run src/features/peerMessages/__tests__/peerMessagesMock.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement rollback, error surfacing, feature guard, and `peerMessages` parity**

1. En `CheckinPage.tsx:258-288`: guardar `estadoAnterior = invitado.status` antes de `setEstadoInvitado(invitado.id, 'CHECKED_IN')`; en `.catch()`, si `!esErrorTransitorio(error)`, revertir `setEstadoInvitado(invitado.id, estadoAnterior)` y mostrar alerta de error. En `sincronizarCola` (`:128-146`), invalidar queries de invitados tras enviar > 0 ítems.
2. En `ParticipantesTable.tsx:1372-1399`: extraer el mensaje real cuando `error instanceof ApiError` (409/403/400) en lugar de mostrar el texto fijo de "no encontrado", y usar `vaciarColaLote` en `:1355`.
3. En `App.tsx:232,265,318`: envolver `/publico/mensajes/:eventId`, `/mensajes-proyector/:eventId` y `/mensajes/:eventId` con `feature(MENSAJES_KEY, ...)` (o `RequireFeature`).
4. En `frontend/src/features/peerMessages/api.ts:383-480`: en modo mock, validar `SELF_NOT_ALLOWED`, `COOLDOWN`, `SENDER_BLOCKED` y `body.trim().length > cfg.maxLength` en `sendMessage`, y filtrar `getInbox` por el destinatario correspondiente a `participantCode`.
5. En `PeerMessageRepository.cs:11-20,169-189`: en `ModerateAsync`, exigir `m.Visibility == PeerMessageVisibility.Public && m.Status == PeerMessageStatus.Approved` para `pin`/`unpin` (devolver `null` si no cumple); en `FindEventAsync`, si el evento tiene `ParentEventId`, resolver usando el evento padre (o devolver `RosterEventId`) manteniendo `AccountId` y `EndDate`/`EndTime`.

- [ ] **Step 4: Run test to verify it passes**

Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --no-restore && npx --prefix frontend vitest run src/features/peerMessages/__tests__/peerMessagesMock.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/features/convocatorias/CheckinPage.tsx frontend/src/features/sorteo/components/ParticipantesTable.tsx frontend/src/app/App.tsx frontend/src/features/peerMessages/api.ts events-service/Sorteo360.Events.Infrastructure/Database/PeerMessageRepository.cs frontend/src/features/peerMessages/__tests__/peerMessagesMock.test.ts events-service/Sorteo360.Events.Tests.Unit/PeerMessages/PeerMessageRepositoryTests.cs
git commit -m "fix: add check-in rollback and real error messages, gate peerMessages routes, and harden PeerMessageRepository"
```

---

### Task 6: Hardening de aislamiento (`ConvocatoriasDbContext`), borde (`Caddyfile`), proyector ligero y unificación de `PwaScannerPage`

**Files:**
- Modify: `convocatorias-service/Sorteo360.Convocatorias.Infrastructure/Database/ConvocatoriasDbContext.cs:15-20`
- Modify: `infra/caddy/Caddyfile:19`
- Modify: `events-service/Sorteo360.Events.Web/EventEndpoints/DoorEndpoints.cs` (o `RaffleEndpoints.cs`: endpoint ligero de conteo `GET /v1/events/{eventId}/door/count` o reutilizar `GET /v1/events/{eventId}/door/summary`)
- Modify: `frontend/src/features/sorteo/ProyectorPage.tsx:48-61`
- Modify: `frontend/src/features/scanner/PwaScannerPage.tsx:87-160`
- Test: `convocatorias-service/Sorteo360.Convocatorias.Tests.Unit/Database/ConvocatoriasDbContextTests.cs` y `frontend/src/features/scanner/__tests__/PwaScannerPage.test.tsx`

**Interfaces:**
- Consumes: `api.doorCheckIn`, `api.batchCheckIn`, `api.getDoorSummary(eventId)`
- Produces: `ConvocatoriasDbContext.BypassAccountFilter` fail-closed (`_currentAccount?.BypassAccountFilter ?? false`); `ProyectorPage` consultando solo conteo de presentes sin descargar el padrón completo; `PwaScannerPage` operando 100% contra `events-service` (`api.doorCheckIn` + `vaciarColaLote`).

- [ ] **Step 1: Write the failing test**

```csharp
// ConvocatoriasDbContextTests.cs
[Fact]
public void BypassAccountFilter_CuandoCurrentAccountEsNull_EsFalseFailClosed()
{
    using var ctx = new ConvocatoriasDbContext(options, currentAccount: null);
    Assert.False(ctx.BypassAccountFilter);
}
```

```tsx
// PwaScannerPage.test.tsx
it('PwaScannerPage usa api.doorCheckIn en modo online en lugar de convocatorias-service', async () => {
  const spy = vi.spyOn(api, 'doorCheckIn').mockResolvedValue({ status: 'entered', person: null, checkInId: 'c1', candidates: [] })
  // Simular escaneo de código en PwaScannerPage
  expect(spy).toHaveBeenCalled()
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `dotnet test convocatorias-service/Sorteo360.Convocatorias.Tests.Unit --filter "FullyQualifiedName~ConvocatoriasDbContextTests" --no-restore && npx --prefix frontend vitest run src/features/scanner/__tests__/PwaScannerPage.test.tsx`
Expected: FAIL (`BypassAccountFilter` devuelve `true` cuando `currentAccount` es `null`; `PwaScannerPage` llama `useCheckIn` de `convocatorias`).

- [ ] **Step 3: Implement fail-closed DB context, Caddy policy, projector count query, and scanner unification**

1. En `ConvocatoriasDbContext.cs:19`: cambiar `=> _currentAccount?.BypassAccountFilter ?? true;` a `=> _currentAccount?.BypassAccountFilter ?? false;` (y verificar que `CurrentAccountAccessor` solo active bypass en endpoints explícitos marcados como anónimos/worker).
2. En `infra/caddy/Caddyfile:19`: actualizar `Permissions-Policy` en el bloque `{$APP_DOMAIN}` a `"camera=(self), microphone=(), geolocation=(self), payment=()"`, alineado con `frontend/nginx.conf`.
3. En `frontend/src/features/sorteo/ProyectorPage.tsx:53`: reemplazar `useRaffleParticipants(eventId, releer)` por `useDoorSummary(eventId, releer)` (usando `resumen.checkedIn` / `resumen.registered` según `sinPuerta(sorteo)`) para evitar descargar el padrón completo cada 10s.
4. En `frontend/src/features/scanner/PwaScannerPage.tsx:90,147-160`: reemplazar la mutación online de `convocatorias-service` (`useCheckIn`) por `api.doorCheckIn(eventoId, { code, method: 'qr' })` con fallback a `colaCheckin.ts` (`vaciarColaLote` → `api.batchCheckIn`), unificando todo el flujo de puerta sobre `events-service`.

- [ ] **Step 4: Run test to verify it passes**

Run: `dotnet test convocatorias-service/Sorteo360.Convocatorias.Tests.Unit --no-restore && npx --prefix frontend tsc -b && npx --prefix frontend vitest run --dir src`
Expected: PASS (`549+` tests en convocatorias, `tsc -b` 0 errores, `265+` tests en frontend).

- [ ] **Step 5: Commit**

```bash
git add convocatorias-service/Sorteo360.Convocatorias.Infrastructure/Database/ConvocatoriasDbContext.cs infra/caddy/Caddyfile frontend/src/features/sorteo/ProyectorPage.tsx frontend/src/features/scanner/PwaScannerPage.tsx convocatorias-service/Sorteo360.Convocatorias.Tests.Unit/Database/ConvocatoriasDbContextTests.cs frontend/src/features/scanner/__tests__/PwaScannerPage.test.tsx
git commit -m "fix(hardening): fail-closed ConvocatoriasDbContext, allow geolocation in Caddy, lightweight projector count, and unify scanner on events-service"
```
