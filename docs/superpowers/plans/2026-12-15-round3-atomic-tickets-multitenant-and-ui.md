# Round 3: Atomic Ticket Increments, Cross-Service Multi-Tenant Contract & Admin UI Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate read-modify-write ticket races with an atomic PostgreSQL `AddTicketsAsync`, propagate `AccountId` from `events-service` to `convocatorias-service` for strict cross-service tenant ownership checks and accurate public-registration attribution, and ship the missing Admin UI for per-account feature switches and NPS survey prompt configuration.

**Architecture:**
1. Add `IRaffleParticipantRepository.AddTicketsAsync` backed by an atomic PostgreSQL `UPDATE ... SET tickets = LEAST(tickets + @delta, 10000) RETURNING tickets` for existing participants (rejecting invoiced participants with `EntryErrors.RosterHasEntries()`), falling back to `ImportAsync` when creating a new participant, and wire `ReferralEndpoints` + `RetailPromoModalitiesEndpoints` to it.
2. Expose `AccountId` on `events-service` `Event` → `EventDetailResponse`, consume it in `convocatorias-service` `EventItemResponse` → `EventSummary`, enforce event ownership in `RegistrationWindowEndpoints` and `CampaignEndpoints.Create`, and pass `summary.AccountId` into `RegistrationRepository.CreateAsync`.
3. Add `GET /v1/admin/accounts/{accountId:guid}/feature-switches` (`PlatformAdmin`) in `events-service`, add client methods in `frontend/src/api/` (`client.ts`, `http.ts`, `mockClient.ts`), add `InterruptoresCuentaModal` in `ClientesPage.tsx`, and add NPS prompt configuration (`configureNpsSurvey`) in `dinamicasApi.ts` + `DinamicasAvanzadasPanel.tsx`.

**Tech Stack:** .NET 10 Minimal APIs, EF Core + Npgsql, xUnit + Shouldly + NSubstitute, React 19 + TypeScript + TanStack Query + Vitest.

**Spec:** Round 3 follow-up from full codebase audit (conversation `7568d204-4744-4406-86c4-9c5c4f3ae3d8`).

## Global Constraints

- Zero new EF Core migrations required (`AccountId` already exists on `events.event` and `convocatorias.registration`).
- Backwards compatible: `AccountId` is nullable (`Guid?`) across the HTTP contract so older payloads/mocks continue to deserialize cleanly.
- Domain identifiers stay in English; UI copy, comments, and error messages stay in Spanish (ADR-0008).
- Every task is verified with unit tests (`dotnet test`, `vitest`, `eslint`, `tsc --noEmit`).

## Review Focus

1. **Atomic `AddTicketsAsync` must respect `EntryErrors.RosterHasEntries()` and `RaffleParticipant.MaxTickets`**: an invoiced participant's tickets must never be mutated, and `LEAST(tickets + @delta, 10000)` prevents exceeding `MaxTickets`.
2. **Cross-service ownership check in `convocatorias-service`**: when `summary.AccountId` is present and differs from `currentAccount.AccountId` (and `!currentAccount.BypassAccountFilter`), `CloseRegistrations`, `ReopenRegistrations`, and `CampaignEndpoints.Create` must return `404` (same as nonexistent event, avoiding event-existence oracle).
3. **Tokenless public registration attribution**: `RegistrationService.RegisterAsync` passes `summary.AccountId` to `IRegistrationRepository.CreateAsync`, stamping the true event owner even before any campaign or registration window exists.
4. **Admin feature switches endpoint**: `GET /v1/admin/accounts/{accountId:guid}/feature-switches` must require `AuthorizationPolicies.PlatformAdmin` (verified by unit test).
5. **NPS config UI respects `canEdit`**: the question input and "Guardar pregunta" button in `DinamicasAvanzadasPanel.tsx` must be disabled when `!canEdit`.

---

### Task 1: Atomic `AddTicketsAsync` in `events-service` + Wire Referrals & RetailPromo

**Files:**
- Modify: `events-service/Sorteo360.Events.Core/Database/IRaffleParticipantRepository.cs`
- Modify: `events-service/Sorteo360.Events.Infrastructure/Database/RaffleParticipantRepository.cs`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/ReferralEndpoints.cs:118-165`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/RetailPromoModalitiesEndpoints.cs:355-435`
- Test: `events-service/Sorteo360.Events.Tests.Unit/Sessions/ModalityHardeningTests.cs` (Extend)

- [ ] **Step 1: Add `AddTicketsAsync` to `IRaffleParticipantRepository` (with default fallback) and atomic PostgreSQL implementation in `RaffleParticipantRepository`**
  Signature:
  `Task<Result<int, BaseError>> AddTicketsAsync(Guid eventId, string normalizedEmail, string fullName, string department, int deltaTickets, string source, DateTimeOffset now, CancellationToken cancellationToken, bool bypassAccountFilter = false, bool allowOverPlanLimit = false)`
  In `RaffleParticipantRepository`: resolve `rosterId` (respecting `bypassAccountFilter`), check if participant exists by `email_normalized`; if exists, verify not in `raffle_entries` (return `EntryErrors.RosterHasEntries()`), then execute atomic SQL `UPDATE events.raffle_participant SET tickets = LEAST(tickets + @delta, @max), updated_at = @now WHERE id = @id RETURNING tickets` and return the new total; if not exists, insert via `ImportAsync` with `Tickets = Math.Min(deltaTickets, RaffleParticipant.MaxTickets)` and return `Math.Min(deltaTickets, RaffleParticipant.MaxTickets)`.
- [ ] **Step 2: Wire `ReferralEndpoints` (bonus) and `RetailPromoModalitiesEndpoints` (`HandleRedeemPinAsync`, `HandleMultipliedPurchaseAsync`) to `AddTicketsAsync`**
- [ ] **Step 3: Add unit test in `ModalityHardeningTests.cs` and run `dotnet test events-service/Sorteo360.Events.Tests.Unit`**

---

### Task 2: Cross-Service `AccountId` Contract & `convocatorias-service` Ownership Enforcement

**Files:**
- Modify: `events-service/Sorteo360.Events.Core/Events/Event.cs` (add `public Guid? AccountId { get; init; }`)
- Modify: `events-service/Sorteo360.Events.Infrastructure/Database/EventRepository.cs:565-571` (set `AccountId = data.AccountId`)
- Modify: `events-service/Sorteo360.Events.Web/EventEndpoints/EventDetailResponse.cs` & `EventEndpoints.cs:379-410` (expose `AccountId`)
- Modify: `convocatorias-service/Sorteo360.Convocatorias.Infrastructure/Events/EventResponses.cs` & `EventDirectory.cs` (`AccountId`)
- Modify: `convocatorias-service/Sorteo360.Convocatorias.Core/Events/EventSummary.cs` (`public Guid? AccountId { get; init; }`)
- Modify: `convocatorias-service/Sorteo360.Convocatorias.Core/Database/IRegistrationRepository.cs` & `RegistrationService.cs` & `RegistrationRepository.cs` (accept optional `Guid? eventAccountId = null` in `CreateAsync` and stamp it before fallback queries)
- Modify: `convocatorias-service/Sorteo360.Convocatorias.Web/RegistrationWindowEndpoints/RegistrationWindowEndpoints.cs` & `CampaignEndpoints.cs` (verify `IEventDirectory.GetEventAsync` matches `ICurrentAccount.AccountId` when `AccountId` is present)
- Test: `convocatorias-service/Sorteo360.Convocatorias.Tests.Unit/` (add unit tests & run full suite)

- [ ] **Step 1: Propagate `AccountId` from `events-service` to `convocatorias-service`**
- [ ] **Step 2: Enforce event ownership in `RegistrationWindowEndpoints` and `CampaignEndpoints.Create`, and pass `summary.AccountId` in `RegistrationService.RegisterAsync`**
- [ ] **Step 3: Run `dotnet test convocatorias-service/Sorteo360.Convocatorias.Tests.Unit` and `dotnet test events-service/Sorteo360.Events.Tests.Unit`**

---

### Task 3: Per-Account Feature Switches Admin UI (`ClientesPage.tsx`) + NPS Config UI (`DinamicasAvanzadasPanel.tsx`)

**Files:**
- Modify: `events-service/Sorteo360.Events.Web/FeatureSwitchEndpoints/AccountFeatureSwitchEndpoints.cs` (add `GET /v1/admin/accounts/{accountId:guid}/feature-switches` requiring `PlatformAdmin`)
- Modify: `events-service/Sorteo360.Events.Tests.Unit/Sessions/ModalityHardeningTests.cs` (assert all 3 admin routes require `PlatformAdmin`)
- Modify: `frontend/src/api/client.ts`, `frontend/src/api/http.ts`, `frontend/src/api/mock/mockClient.ts` (add `listAccountFeatureSwitches`, `setAccountFeatureSwitch`, `clearAccountFeatureSwitch`)
- Modify: `frontend/src/features/admin/ClientesPage.tsx` (add `InterruptoresCuentaModal` + menu item)
- Modify: `frontend/src/api/dinamicasApi.ts` (add `configureNpsSurvey`)
- Modify: `frontend/src/features/sorteo/components/DinamicasAvanzadasPanel.tsx` (add NPS question input + "Guardar pregunta" button respecting `canEdit`)

- [ ] **Step 1: Add `GET /v1/admin/accounts/{accountId:guid}/feature-switches` + update unit test to verify all 3 admin routes require `PlatformAdmin`**
- [ ] **Step 2: Wire `ApiClient` (`http.ts` + `mockClient.ts`) and build `InterruptoresCuentaModal` in `ClientesPage.tsx`**
- [ ] **Step 3: Add `configureNpsSurvey` in `dinamicasApi.ts` and NPS prompt editor in `DinamicasAvanzadasPanel.tsx`**
- [ ] **Step 4: Run `tsc --noEmit`, `eslint .`, `vitest`, and backend unit suites**
