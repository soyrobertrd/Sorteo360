# Round 2: Persistence, Security Hardening & Deferred Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the remaining in-memory-only data loss (session waitlists and loyalty ledgers), harden public referral and modality participant imports against silent failures and private-event writes, improve tokenless public `AccountId` resolution in `convocatorias-service`, and close Round 1's deferred minors.

**Architecture:** Reuse the existing `events.modality_state` table via `PersistentModality<T, TState>` for `SessionWaitlistQueue` and `LoyaltyLedger` (zero new EF migrations). Add `IEventRepository` + `EventReadScope` public/active validation to `ReferralEndpoints`, check every unchecked `participants.ImportAsync` `Result` across `RaffleEndpoints`, resolve `AccountId` from existing event campaigns/windows on tokenless public registrations in `convocatorias-service`, and close Round 1's three deferred frontend/nginx minors.

**Tech Stack:** .NET 10 Minimal APIs (C#, xUnit, Shouldly), EF Core + Npgsql, React 19 + TypeScript + Vitest, Nginx.

**Spec:** Round 2 follow-up from full codebase audit (conversation `7568d204-4744-4406-86c4-9c5c4f3ae3d8`).

## Global Constraints

- Zero new EF Core migrations required: persist waitlist and loyalty state in `events.modality_state` via `IModalityStateStore` + `PersistentModality<T, TState>`.
- Domain identifiers stay in English; UI copy, comments, and error messages stay in Spanish (ADR-0008).
- Errors carry a machine `code` via `BaseError` / `ProblemDetails`.
- Do not commit unrelated uncommitted work in the `development` working tree.
- Every task follows TDD (`RED → GREEN`) and runs the owning service's full unit test suite.

## Review Focus

1. **`SessionWaitlistQueue` and `LoyaltyLedger` round-trip fidelity**: restoring from `Snapshot()` must preserve `PromotedAt`, `VoidedAt`, `VoidReason`, and `AccountId` isolation so restarts never allow duplicate promotions or un-voided points.
2. **Scoped `IModalityStateStore` safety in `PersistentModality`**: `PersistentModality` takes `store` per call (from the current request) — verify `SaveAsync` finishes before the request returns and `PutAsync` updates `_live` inside the semaphore so concurrent writers cannot interleave.
3. **Unchecked `ImportAsync` results**: when `participants.ImportAsync` returns `IsFailure`, every modality endpoint must return `import.Error.ToProblem()` instead of `200 OK` so callers never receive false confirmation on DB/plan-limit errors.
4. **Convocatorias tokenless public registrations**: querying `Campaigns` / `RegistrationWindows` for `dto.EventId` must respect `BypassAccountFilter` (already active during public registration) and only stamp `AccountId` when a non-empty tenant `AccountId` is found.
5. **Abortable SSE backoff timer**: calling the cleanup function returned by `openSseStream` while sleeping in backoff must clear the timeout immediately without leaving a dangling timer.

---

### Task 1: Persist `SessionWaitlistQueue` & `LoyaltyLedger` via `PersistentModality`

**Files:**
- Modify: `events-service/Sorteo360.Events.Core/Sessions/SessionEnhancements.cs:65-150`
- Modify: `events-service/Sorteo360.Events.Core/Loyalty/LoyaltyLedger.cs:26-106`
- Modify: `events-service/Sorteo360.Events.Web/EventEndpoints/SessionEnhancementsEndpoints.cs:15-155`
- Modify: `events-service/Sorteo360.Events.Web/AccountEndpoints/LoyaltyEndpoints.cs:10-104`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/PersistentModality.cs:42-66` (put `_live[key] = value` inside semaphore in `PutAsync`)
- Test: `events-service/Sorteo360.Events.Tests.Unit/Sessions/ModalityStateSnapshotTests.cs` (Extend)

**Interfaces:**
- Produces:
  - `SessionWaitlistQueue.Snapshot() -> List<WaitlistEntry>` and `SessionWaitlistQueue.Restore(List<WaitlistEntry>?) -> SessionWaitlistQueue`
  - `LoyaltyLedger.Snapshot() -> List<LoyaltyMovement>` and `LoyaltyLedger.Restore(List<LoyaltyMovement>?) -> LoyaltyLedger`
  - `SessionEnhancementsEndpoints` persists waitlists under kind `"session_waitlist"` keyed by `eventId.ToString()`.
  - `LoyaltyEndpoints` persists ledgers under kind `"loyalty"` keyed by `currentAccount.AccountId.ToString()`.

- [ ] **Step 1: Write failing unit tests in `ModalityStateSnapshotTests.cs`**
  Add `SessionWaitlistQueue_KeepsEntriesAndPromotions_AfterRestoring` and `LoyaltyLedger_KeepsBalancesAndVoids_AfterRestoring`.
- [ ] **Step 2: Run unit tests to verify RED**
  Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --filter "FullyQualifiedName~ModalityStateSnapshotTests"`
  Expected: FAIL (missing `Snapshot` / `Restore` methods).
- [ ] **Step 3: Implement `Snapshot`/`Restore` and wire `PersistentModality`**
  - Add `Snapshot()` & `Restore(...)` to `SessionWaitlistQueue` and `LoyaltyLedger`.
  - In `SessionEnhancementsEndpoints.cs`: replace `static readonly SessionWaitlistQueue Waitlist` with `PersistentModality<SessionWaitlistQueue, List<WaitlistEntry>>("session_waitlist", q => q.Snapshot(), SessionWaitlistQueue.Restore)` and inject `IModalityStateStore store` in `HandleJoinWaitlist` and `HandleCancelWithReasonAsync`.
  - In `LoyaltyEndpoints.cs`: replace `static readonly LoyaltyLedger SharedLedger` with `PersistentModality<LoyaltyLedger, List<LoyaltyMovement>>("loyalty", l => l.Snapshot(), LoyaltyLedger.Restore)` and inject `IModalityStateStore store` + `CancellationToken` in `HandleRecord`, `HandleVoid`, and `HandleGetMember`.
  - In `PersistentModality.cs`: serialize `PutAsync` under `_writers.GetOrAdd(key, ...)` so `_live[key] = value` and `store.SaveAsync` cannot interleave with concurrent `SaveAsync`.
- [ ] **Step 4: Run `events-service` unit tests to verify GREEN**
  Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit --filter "FullyQualifiedName~ModalityStateSnapshotTests"`
  Expected: PASS.

---

### Task 2: Harden `ReferralEndpoints` & Check All Unchecked `ImportAsync` Results

**Files:**
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/ReferralEndpoints.cs:42-149`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/B2BAndAuctionModalitiesEndpoints.cs:115-125`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/CorporateModalitiesEndpoints.cs:265-280, 385-400`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/EngagementModalitiesEndpoints.cs:360-375`
- Modify: `events-service/Sorteo360.Events.Web/RaffleEndpoints/RetailPromoModalitiesEndpoints.cs:235-250, 355-375, 415-435`
- Test: `events-service/Sorteo360.Events.Tests.Unit/Sessions/ModalityHardeningTests.cs` (Extend)

**Interfaces:**
- Consumes: `IEventRepository`, `EventReadScope`, `EventVisibility.Public`, `EventStatus.Cancelled`, `IRaffleParticipantRepository.ImportAsync`.
- Produces:
  - `ReferralEndpoints.HandleRegisterReferralAsync` validates the event exists, is `Public`, and is not `Cancelled` before touching participants, and checks the bonus `ImportAsync` result.
  - All 7 remaining unchecked `participants.ImportAsync(...)` calls check `if (imported.IsFailure) return imported.Error.ToProblem();`.

- [ ] **Step 1: Implement the checks across the 5 endpoint files**
- [ ] **Step 2: Run full `events-service` unit test suite**
  Run: `dotnet test events-service/Sorteo360.Events.Tests.Unit`
  Expected: PASS (all unit tests green).

---

### Task 3: Improve Tokenless Public `AccountId` Resolution in `convocatorias-service`

**Files:**
- Modify: `convocatorias-service/Sorteo360.Convocatorias.Infrastructure/Database/RegistrationRepository.cs:335-352`
- Test: `convocatorias-service/Sorteo360.Convocatorias.Tests.Unit/` (Run full unit suite)

**Interfaces:**
- Consumes: `_context.Campaigns`, `_context.RegistrationWindows` (with `BypassAccountFilter` already enabled during public registration).
- Produces: When `campaignRecipientId` is null on a public registration, resolves `data.AccountId` from any existing `Campaign` or `RegistrationWindow` for `dto.EventId` before falling back to `ConvocatoriasDbContext.SaveChangesAsync`'s default stamp.

- [ ] **Step 1: Update `RegistrationRepository.cs:337-350`**
  If `data.AccountId == Guid.Empty` after the `campaignRecipientId` check, look up `AccountId` from `_context.Campaigns.AsNoTracking().Where(c => c.EventId == dto.EventId).Select(c => c.AccountId).FirstOrDefaultAsync(cancellationToken)`, and if still `Guid.Empty`, from `_context.RegistrationWindows.AsNoTracking().Where(w => w.EventId == dto.EventId).Select(w => w.AccountId).FirstOrDefaultAsync(cancellationToken)`.
- [ ] **Step 2: Run full `convocatorias-service` unit test suite**
  Run: `dotnet test convocatorias-service/Sorteo360.Convocatorias.Tests.Unit`
  Expected: PASS (all unit tests green).

---

### Task 4: Close Round 1 Deferred Minors (`nginx.conf`, `http.ts` SSE timer, `AngelitoRevealPage`)

**Files:**
- Modify: `frontend/nginx.conf:64`
- Modify: `frontend/src/api/http.ts:535-550`
- Modify: `frontend/src/features/publico/DinamicasPublicPage.tsx:590-596`
- Modify: `frontend/src/api/http.stream.test.ts`

**Interfaces:**
- Produces:
  - `nginx.conf`: `location ^~ /v1/public/feature-switches` (protects from future regex hijacking).
  - `http.ts`: abortable backoff sleep in `openSseStream` that clears `setTimeout` immediately on `control.signal` abort.
  - `DinamicasPublicPage.tsx`: `cancelled` cleanup guard in `AngelitoRevealPage`'s `useEffect`.

- [ ] **Step 1: Add failing test in `frontend/src/api/http.stream.test.ts`**
  Test that `openPrizeWheelScreenStream` clears its backoff timer immediately when `close()` is called during a transient `500` backoff (assert `vi.getTimerCount()` is `0` after `close()`).
- [ ] **Step 2: Run test to verify RED**
  Run: `npm --prefix frontend test -- src/api/http.stream.test.ts`
  Expected: FAIL (`vi.getTimerCount()` is `1` because `setTimeout` is not cleared on abort).
- [ ] **Step 3: Implement the three fixes**
- [ ] **Step 4: Run full `frontend` test, lint, and `tsc --noEmit`**
  Expected: All PASS with 0 errors.
