# Code Review Hardening & Bugfix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve the critical production-breaking bugs, security/authorization gaps, race conditions, and frontend reliability issues uncovered in the full Sorteo360 codebase review.

**Architecture:** Apply surgical, backwards-compatible fixes across four focused vertical tasks: (1) reverse-proxy routing & CSP/Permissions-Policy parity between `nginx.conf` and `vite.config.ts`, (2) `events-service` endpoint filter ordering, `PlatformAdmin` enforcement, public survey guard, and `ModalityMap` concurrency safety, (3) `notification-service` `SettleSql` state guard against SendGrid webhook overwrites, and (4) `frontend` render/SSE/auth/async-cleanup/RBAC fixes. Every task is independently verified with automated unit tests (`dotnet test`, `vitest`, `tsc`, `eslint`).

**Tech Stack:** .NET 10 Minimal APIs (C#, xUnit), PostgreSQL/Npgsql, React 19 + TypeScript + Vite + Vitest, Nginx.

**Spec:** Full codebase audit performed on 2026-12-15 (conversation `7568d204-4744-4406-86c4-9c5c4f3ae3d8`).

## Global Constraints

- Preserve all existing `convocatorias-service` public routes (`/v1/public/events`, `/v1/public/events/{id}`, `/v1/public/registrations/*`, `/v1/public/unsubscribe/*`).
- Domain identifiers stay in English; UI copy, comments, and error messages stay in Spanish (ADR-0008).
- Errors carry a machine `code` via `BaseError` / `ProblemDetails`.
- Do not modify or commit unrelated uncommitted files already present in the working tree on `development`.
- Every behavioral fix must be proved with a failing test first (RED → GREEN) and full unit test suite pass.

## Review Focus

1. **Convocatorias public event routes must not be hijacked by `events-service` regex**: `GET /v1/public/events` and `GET /v1/public/events/{guid}` belong to `convocatorias-service`, while `GET/POST /v1/public/events/{guid}/(baskets|passport|speed-trivia|survey-config|survey-entry|pickem|geofence|referrals|album|promo-pins|sessions|calendar.ics)` belong to `events-service`.
2. **Unauthorized requests to modality endpoints must never trigger DB hydration**: `OwnedEventFilter` and `DinamicasSwitchFilter` must execute before `ModalityPersistenceFilter`.
3. **Concurrent writes to `ModalityMap` for the same `eventId` must not race on `SaveChangedAsync`**: per-event locking must serialize saves without deadlocking and without leaking a cancelled `RequestAborted` token into the shared hydration `Task`.
4. **`SettleSql` in `notification-service` must not overwrite terminal webhook statuses (`delivered`, `bounced`, etc.)**: `WHERE id = @id AND delivery_status = 'queued'` ensures only claimed-queued rows transition to `sent`/`failed`.
5. **Frontend `ProyectorPage` and `openPrizeWheelScreenStream` must not loop or render broken URLs**: no `setState` during render, no `/inscripcion/undefined` link, and 4xx SSE responses must stop retrying immediately.

---

### Task 1: Fix `/v1/public/` Proxy Routing & `Permissions-Policy` (`nginx.conf` + `vite.config.ts`)

**Files:**
- Modify: `frontend/nginx.conf:21-80`
- Modify: `frontend/vite.config.ts:21-43`
- Test: `frontend/src/api/proxyRouting.test.ts` (Create)

**Interfaces:**
- Consumes: Existing `events-service` public routes (`/v1/public/feature-switches`, `/v1/public/raffles/verify/*`, `/v1/public/secret-santa/*`, `/v1/public/events/{id}/(baskets|passport|speed-trivia|survey-config|survey-entry|pickem|geofence|referrals|album|promo-pins|sessions|calendar.ics)`).
- Produces: Matching proxy rules in both `frontend/nginx.conf` and `frontend/vite.config.ts`, plus `geolocation=(self)` in `Permissions-Policy`.

- [ ] **Step 1: Write the failing test**

Create `frontend/src/api/proxyRouting.test.ts` that reads `frontend/nginx.conf` and `frontend/vite.config.ts` and asserts:
1. `nginx.conf` allows `geolocation=(self)` (not `geolocation=()`).
2. Both `nginx.conf` and `vite.config.ts` route `/v1/public/raffles/verify/abc`, `/v1/public/secret-santa/tok`, `/v1/public/events/1234/baskets`, `/v1/public/events/1234/geofence/check-in`, `/v1/public/events/1234/album/claim`, `/v1/public/events/1234/calendar.ics`, and `/v1/public/events/1234/sessions/5678/waitlist` to `events-service`.
3. Neither rule hijacks `/v1/public/events`, `/v1/public/events/1234`, `/v1/public/registrations/resolve`, or `/v1/public/unsubscribe/tok` (which must still fall through to `convocatorias-service`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix frontend test -- src/api/proxyRouting.test.ts`
Expected: FAIL (geolocation is `()` and events-service public routes are not proxied in nginx/vite).

- [ ] **Step 3: Update `frontend/nginx.conf` and `frontend/vite.config.ts`**

- In `frontend/nginx.conf`:
  - Change line 26 `geolocation=()` to `geolocation=(self)`.
  - Add `location ~ ^/v1/public/(raffles/verify/|secret-santa/|events/[^/]+/(baskets|passport|speed-trivia|survey-config|survey-entry|pickem|geofence|referrals|album|promo-pins|sessions|calendar\.ics))` proxying to `http://events-service:8080` (with `$events_service$request_uri` and standard `X-Forwarded-*` headers).
- In `frontend/vite.config.ts`:
  - Add the matching regex key `'^/v1/public/(raffles/verify/|secret-santa/|events/[^/]+/(baskets|passport|speed-trivia|survey-config|survey-entry|pickem|geofence|referrals|album|promo-pins|sessions|calendar\\.ics))'` pointing to `events-service` BEFORE `'/v1/public/'`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix frontend test -- src/api/proxyRouting.test.ts`
Expected: PASS.

---

### Task 2: Harden `events-service` Filter Ordering, Auth, Survey Guard & `ModalityMap` Concurrency

**Files:**
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/ModalityMap.cs:85-149`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/B2BAndAuctionModalitiesEndpoints.cs:40-96`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/CorporateModalitiesEndpoints.cs:71-165`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/EngagementModalitiesEndpoints.cs:60-216`
- Modify: `events-service/Sorteo360.Events.Web/FeatureSwitchEndpoints/AccountFeatureSwitchEndpoints.cs:25-38`
- Test: `events-service/Sorteo360.Events.Tests.Unit/Sessions/ModalityStateSnapshotTests.cs` (Modify/Extend)

**Interfaces:**
- Consumes: `AuthorizationPolicies.PlatformAdmin`, `OwnedEventFilter`, `DinamicasSwitchFilter`, `ModalityPersistenceFilter`, `IModalityStateStore`.
- Produces:
  - `ModalityPersistenceFilter` with per-event `SemaphoreSlim` save serialization, `CancellationToken.None` for shared hydration, and `ILogger<ModalityPersistenceFilter>` warning on corrupt JSON instead of silent catch.
  - Proper filter order (`OwnedEventFilter` → `DinamicasSwitchFilter` → `ModalityPersistenceFilter`) on all authenticated `ModalityMap` endpoints; removal of redundant `ModalityPersistenceFilter` from `PersistentModality`-backed geofence routes.
  - `AuthorizationPolicies.PlatformAdmin` on `/admin/accounts/{accountId}/feature-switches/{key}` PUT/DELETE.
  - Guard in `HandleSurveySubmitAsync` rejecting submissions with `404 SURVEY_NOT_CONFIGURED` when no survey was configured for the event, and returning `importRes.Error.ToProblem()` if `participants.ImportAsync` fails.

- [ ] **Step 1: Write failing unit tests**

In `events-service/Sorteo360.Events.Tests.Unit/Sessions/ModalityStateSnapshotTests.cs`, add tests verifying:
1. `ModalityPersistenceFilter` does not fail subsequent callers if the first hydration request's `CancellationToken` is cancelled, and serializes concurrent `SaveChangedAsync` calls per `eventId` without throwing or dropping the latest state.
2. `AccountFeatureSwitchEndpoints` admin routes require `AuthorizationPolicies.PlatformAdmin` (verified via endpoint metadata / policy check or reflection helper).

- [ ] **Step 2: Run unit tests to verify they fail**

Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --filter "FullyQualifiedName~ModalityStateSnapshotTests"`
Expected: FAIL on the new assertions.

- [ ] **Step 3: Implement fixes in `events-service`**

1. `ModalityMap.cs`:
   - Add `private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> SaveLocks = new();`.
   - In `InvokeAsync`, call `HydrateAsync(id, CancellationToken.None)` inside `Lazy<Task>` so a cancelled caller cannot poison shared hydration for concurrent callers, and `await hydrate.Value.WaitAsync(http.RequestAborted)`.
   - In `SaveChangedAsync`, acquire `SaveLocks.GetOrAdd(eventId, _ => new SemaphoreSlim(1, 1))` around the export/save loop.
   - Inject `ILogger<ModalityPersistenceFilter>? logger = null` (optional or via DI) and log a warning when corrupt JSON is skipped.
2. `B2BAndAuctionModalitiesEndpoints.cs`, `CorporateModalitiesEndpoints.cs`, `EngagementModalitiesEndpoints.cs`:
   - Move `.AddEndpointFilter<ModalityPersistenceFilter>()` AFTER `.AddEndpointFilter<OwnedEventFilter>()` and `.AddEndpointFilter<DinamicasSwitchFilter>()` on all authenticated endpoints.
   - Remove redundant `.AddEndpointFilter<ModalityPersistenceFilter>()` from the 4 geofence endpoints in `EngagementModalitiesEndpoints.cs` (which already use `PersistentModality`).
   - In `EngagementModalitiesEndpoints.HandleSurveySubmitAsync`, replace `Surveys.GetOrAdd(...)` with `if (!Surveys.TryGetValue(eventId, out var tracker)) return new BaseError("La encuesta no está configurada para este evento.", "SURVEY_NOT_CONFIGURED", ErrorKind.NotFound).ToProblem();`, and check `var imported = await participants.ImportAsync(...); if (imported.IsFailure) return imported.Error.ToProblem();`.
3. `AccountFeatureSwitchEndpoints.cs`:
   - Change `.RequireAuthorization(AuthorizationPolicies.FeatureSwitchesWrite)` to `.RequireAuthorization(AuthorizationPolicies.PlatformAdmin)` on the two `/admin/accounts/{accountId:guid}/feature-switches/{key}` endpoints.

- [ ] **Step 4: Run `events-service` unit tests to verify they pass**

Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit`
Expected: PASS (all unit tests green).

---

### Task 3: Fix `notification-service` `SettleSql` Webhook Race Condition

**Files:**
- Modify: `notification-service/Sorteo360.Notifications.Infrastructure/Database/SendQueue.cs:65-75`
- Test: `notification-service/Sorteo360.Notifications.Tests.Unit/Sending/SecurityAuditRegressionTests.cs` (Modify/Extend)

**Interfaces:**
- Consumes: `SendQueue.SettleSql` SQL statement.
- Produces: Guarded `UPDATE ... WHERE id = @id AND delivery_status = 'queued'` so fast SendGrid webhook transitions (`delivered`, `bounced`, `deferred`) cannot be regressed back to `sent`.

- [ ] **Step 1: Write failing regression test**

In `notification-service/Sorteo360.Notifications.Tests.Unit/Sending/SecurityAuditRegressionTests.cs`, add a test inspecting `SendQueue` (`SettleSql` via reflection) asserting that `SettleSql` includes `AND delivery_status = 'queued'` in its `WHERE` clause.

- [ ] **Step 2: Run test to verify it fails**

Run: `dotnet test notification-service/Sorteo360.Notifications.Tests.Unit --filter "FullyQualifiedName~SecurityAuditRegressionTests"`
Expected: FAIL (missing `AND delivery_status = 'queued'`).

- [ ] **Step 3: Update `SendQueue.cs`**

Update `SettleSql` line 73 from:
`WHERE id = @id`
to:
`WHERE id = @id AND delivery_status = 'queued'`

- [ ] **Step 4: Run `notification-service` unit tests to verify they pass**

Run: `dotnet test notification-service/Sorteo360.Notifications.Tests.Unit`
Expected: PASS (all unit tests green).

---

### Task 4: Fix Frontend Reliability, Auth, SSE, Render & RBAC Bugs

**Files:**
- Modify: `frontend/src/features/sorteo/ProyectorPage.tsx:42-68`
- Modify: `frontend/src/api/http.ts:1819-1877`
- Modify: `frontend/src/auth/AuthProvider.tsx:145-153`
- Modify: `frontend/src/features/publico/DinamicasPublicPage.tsx:71-118`
- Modify: `frontend/src/features/sorteo/components/DinamicasAvanzadasPanel.tsx:242-306`
- Test: `frontend/src/api/http.stream.test.ts` (Create)

**Interfaces:**
- Consumes: `HttpClient.openPrizeWheelScreenStream`, `ProyectorPage`, `AuthProvider`, `DinamicasPublicPage`, `DinamicasAvanzadasPanel`.
- Produces:
  - `ProyectorPage`: derives `releer` safely via `useEffect` (no render-time `setState`), and computes `enlaceRegistro` only when `dueno?.id` is defined (no `/inscripcion/undefined`).
  - `HttpClient.openPrizeWheelScreenStream`: stops immediately on HTTP 4xx (no infinite retry) and uses exponential backoff (1s → 2s → 4s → max 15s) on transient errors.
  - `AuthProvider`: returns `null` when `keycloak.updateToken(30)` fails instead of returning the expired token.
  - `DinamicasPublicPage`: tracks `cancelled = false` in `useEffect` cleanup and surfaces errors via `setError(e)` instead of `.catch(() => {})`.
  - `DinamicasAvanzadasPanel`: enforces `disabled={!canEdit || busy}` on the Perks button and `disabled={!canEdit}` on Perks & Live Trivia inputs.

- [ ] **Step 1: Write failing test for `openPrizeWheelScreenStream` 4xx bailout**

Create `frontend/src/api/http.stream.test.ts` mocking `globalThis.fetch` to return `new Response('', { status: 403 })`, calling `httpClient.openPrizeWheelScreenStream('w1', vi.fn())`, advancing microtasks/timers, and asserting `fetch` was called **exactly once** (does not retry on 4xx).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix frontend test -- src/api/http.stream.test.ts`
Expected: FAIL (retries after 2s instead of stopping on 403).

- [ ] **Step 3: Implement all five frontend fixes**

1. `ProyectorPage.tsx`: replace render-time `if (intervalo !== releer) setReleer(intervalo)` with `useEffect(() => { setReleer(intervalo) }, [intervalo])`, and guard `enlaceRegistro = dueno?.id ? \`${window.location.origin}/inscripcion/${dueno.id}\` : ''` (and require `Boolean(dueno?.id)` in `registroAbierto`).
2. `http.ts`: in `openPrizeWheelScreenStream`, break out of the loop immediately when `res.status >= 400 && res.status < 500`, and apply exponential backoff (`delay = Math.min(delay * 2, 15_000)`, resetting to `1000` on healthy stream).
3. `AuthProvider.tsx`: in `setTokenProvider`, `return null` inside the `catch` block after `await keycloak.login()`.
4. `DinamicasPublicPage.tsx`: add `let cancelled = false` + cleanup `return () => { cancelled = true }` in the `useEffect`, guard all `set*` calls with `if (cancelled) return`, and replace `.catch(() => {})` with `.catch((e) => { if (!cancelled) setError(e) })`.
5. `DinamicasAvanzadasPanel.tsx`: add `disabled={!canEdit}` to Perks & Live Trivia `<TextInput>`/`<TextArea>` fields and change Perks `<Button disabled={busy}>` to `disabled={!canEdit || busy}`.

- [ ] **Step 4: Run frontend tests, TypeScript check, and lint**

Run:
- `npm --prefix frontend test`
- `npm --prefix frontend run lint`
- `npx --prefix frontend tsc --noEmit`
Expected: All PASS with 0 errors.
