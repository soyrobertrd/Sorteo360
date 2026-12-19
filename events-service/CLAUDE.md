# events-service — Service Instructions

The Events & Raffles module: events lifecycle, participant imports & webhooks, check-in sync,
file storage, live prize draws, handovers and notarial PDFs, in the `events` database;
`http://events-service:8080` inside Compose. `docs/dotnet-service-conventions.md` applies in full
and `shared/CLAUDE.md` describes the chassis. `Core/`, `Infrastructure/`, `Web/` and `Tests.*`
live under `events-service/`.

```bash
dotnet build events-service/Sorteo360.Events.slnx
dotnet test  events-service/Sorteo360.Events.slnx
dotnet ef migrations add <Name> \
  --project events-service/Sorteo360.Events.Infrastructure \
  --startup-project events-service/Sorteo360.Events.Web \
  --output-dir Database/Migrations
```

## Need X, read Y

| Need | Read |
| --- | --- |
| The layer layout, chassis wiring, naming, database specifics, roles, OpenAPI | `events-service/docs/overview.md` |
| The stale-tolerant cache | `events-service/docs/directories.md` |
| Stored files, prize sponsor logos, event images | `events-service/docs/files.md` |
| The raffle's seams, roster imports, webhooks, handovers, PDF records | `events-service/docs/raffles.md` |
| Async ingest queue (<20 ms), idempotency, error log, Postman connectors (>10k) | `docs/ingest-webhooks-connectors.md` |
| The tables, the route list and the state machines | `docs/ARCHITECTURE.md` §4 to §6 |
| Every app role: what it does, which job and service accounts hold it | `docs/roles.md` |
| What a term means | `events-service/GLOSSARY.md` |

## Structure and naming

- `Program.cs` wires Keycloak authentication (`sorteo360` realm), `AuthorizationPolicies`,
  `ICurrentUser`, and OpenAPI transformers (`EventsDocumentTransformer`, `RequiredRoleOperationTransformer`).
- Domain-shaped code stays here: `PagedResponse`, `AuthorizationPolicies`, `DomainServicesConfiguration`.
- A new paged listing inherits `PagingRequest` and `PagingRequestValidator<T>` and maps with `ToResponse`.
- Function roles reach users through job composites (`docs/roles.md`); `Keycloak__Audience` is `events-api`;
  tests use `TestAuthHandler` with `X-Test-Anonymous`, `X-Test-Roles`, `X-Test-Sub`.
- Feature endpoints are documented in OpenAPI (`OpenApiDocumentTests` verifies summaries, 401, access lines, tags).

## Database

- `xmin` is the concurrency token on `event` and `raffle`; delete any scaffolded `AddColumn` / `DropColumn`
  for `xmin` from a new migration.
- `event.visibility` has no database default; the HTTP edge defaults it to `private`.
- `event.opt_office_id` is nullable when operating without a CRM directory; when omitted, an organizer label is used.
- An event edit goes through `Event.Update`; `EventRepository.UpdateAsync` copies editable fields only.

## Raffles

- `IAttendanceSource` is `RosterAttendanceSource`: the raffle's own roster in Postgres, filtered by
  `requiresCheckIn` (only checked-in rows when `true`, the whole roster when `false`).
- An event can group raffles (`event.parent_event_id`): each raffle is a child event and reads and
  writes the **parent's** roster and check-in (`RosterOfAsync` / `RosterEventIdAsync`). A child raffle
  is born linked to its siblings (`LinkedEventId = parent`) and can only be linked to that parent or
  unlinked; an event with child raffles has no raffle of its own and cannot be deleted.
- The columns left by the removed CRM and awards integrations (`sponsor_company_id`, `awards_batch_id`,
  `contact_id`) stay in the `*Data` classes: no migration drops them and nothing writes them.
- Draft reads use `IRecentAttendance` (cached copy); `start` and `SetOverrideAsync` read attendance live.
- Qualification runs through `Qualification.Classify`, first match wins.
- Voiding a prize draw excludes the winner from the live eligible pool unless explicitly reinstated via
  `POST /v1/events/{eventId}/raffle/attendees/{attendeeId}/reinstate` (`RafflesWrite`).
- Winner emails go through `IRaffleWinnerNotifier` → `notification-service` after commit, in the background
  (`RaffleWinnerNotificationWorker`, enqueued by the `complete` endpoint); email failures never
  fail completion.
- Notarial PDFs render via MigraDoc (`MigraDocNotarialRecordRenderer`), listing winners, redemptions, voids,
  reinstatements, and operator names resolved via `KeycloakRaffleOperatorDirectory`.

## Quick raffle (public)

- `POST /v1/quick-raffle` and `GET /v1/quick-raffle/status` are anonymous: up to 30 participants and
  20 prizes, one raffle per IP per 24 h (`QUICK_RAFFLE_LOCKED`, 409). The server draws (Fisher-Yates over
  `RandomNumberGenerator`); `quick_raffle_usage` keeps only an HMAC of the IP (`QuickRaffle__IpHashKey`)
  and the claim is a single `INSERT ... ON CONFLICT ... WHERE used_at <= cutoff`. The IP is the one left
  by `UseForwardedHeaders` (2 proxy hops); IPv6 is counted per /64 (`QuickRaffleLimits.ClientKey`). Repeated names are rejected (`QUICK_RAFFLE_INVALID`).

- `POST /v1/quick-split` and `GET /v1/quick-split/{id}` are anonymous too: secret friend, teams,
  turns and topics. One draw per IP **per mode** per 24 h (same `quick_raffle_usage`); results live in
  `quick_split` for 24 h behind a random id and expired rows are deleted on the next use. For secret
  friend the organiser only gets one link id per giver, never the pairs.

## Demo requests

- `POST /v1/demo-requests` saves the row, then `DemoRequestNotifier` emails `Notifications__DemoRequestsTo`
  (empty = no email). A failed send never fails the request.

## Doors, connectors and vendors

- Doors (`DoorService`) check people in atomically; a code not in the roster asks the client's system
  through `IDoorLookup` (the `lookup` connector, 3 s timeout) before answering `not_found`.
  By default the roster is closed; if the event enables the `walk_ins` module (absent when `modules`
  is null on legacy events), `POST /v1/events/{eventId}/door/walk-in` (`check-in:write`) registers
  the person with `source: "door"` and checks them in, otherwise returns `DOOR_WALK_INS_CLOSED` (409).
- Adding someone at the door (walk-in or `lookup`) respects the plan's participant cap
  (`DOOR_CAPACITY_REACHED`, 409). `authorizeOverLimit: true` skips it and requires `raffles:write`.
- Connectors (`ConnectorService`): `lookup` and `roster_url` per event, https only. `ConnectorHttp`
  blocks private/loopback/link-local IPs after DNS, follows no redirects and caps bodies at 5 MB.
  Secrets are AES-GCM encrypted with `Connectors__SecretKey` (32 bytes base64); without it no secret
  is saved (`CONNECTOR_SECRET_KEY_MISSING`) and none is ever returned. `RosterSyncWorker` pulls due lists.
- Vendors (`VendorService`) live in their own tables (`event_vendor`, `vendor_staff`,
  `vendor_access_window`, `vendor_access_log`) and never reach a raffle. The portal is anonymous at
  `/v1/vendor-portal/{token}` (SHA-256 of the token stored). The raw link exists only in the create /
  `portal-link` request, so `?sendEmail=true` mails it there (`VendorPortalNotifier`, `emailed` in the reply). Organizer routes use `raffles:write`; the
  door uses `check-in:write`. `VendorRetentionWorker` wipes IDs, phones, plates and staff photos
  (link and bytes) 90 days after the event's `EndDate`.
- Staff photos (`vendor_staff.photo_file_id`) and vendor documents (`vendor_document`, up to 10, with
  `expires_on`) are `stored_file` rows stamped with the **event's** account: the portal has no
  session. The portal reads them through `/v1/vendor-portal/{token}/files/{fileId}`, which only
  serves that vendor's photos and documents; everyone else uses `/v1/files/{id}/content`.

## Tests

- Substitute neighbours with WireMock stubs (`NotificationStub`, `KeycloakRealmStub`).
- `KeycloakRealmStub` serves the test realm `sorteo360`.
- Scale benchmarks (25,000 participants / 10,000 prizes, A31) are excluded from normal CI and run explicitly with:
  `dotnet test events-service/Sorteo360.Events.Tests.Integration --filter Category=Scale`
