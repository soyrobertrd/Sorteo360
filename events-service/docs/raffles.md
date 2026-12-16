# events-service: raffles

> Moved from `events-service/CLAUDE.md` (PGTI-213), text unchanged except headings. A section named
> with "see ... below" may now live in a sibling file in this folder: `grep -n '^## ' events-service/docs/*.md` finds it.

## The raffle reads two seams, and draft reads go through a copy

`docs/specs/raffles/` is the spec; this is where it lives in the code.

- **Two seams in `Core/Raffles/`.** `IAttendanceSource` (who is at the door) is
  registered as `Infrastructure/Raffles/RosterAttendanceSource`, the raffle's own roster in
  Postgres (`DomainServicesConfiguration`). What follows describes the unregistered alternative,
  `Infrastructure/Convocatorias/ConvocatoriasAttendanceSource`; convocatorias has no tenant scope,
  so it needs an account binding before it is ever re-enabled. It reads convocatorias'
  check-in list (`GET v1/convocatorias/events/{eventId}/check-ins`, `check-in:service-read`, spec
  `09` §7) through `AddServiceClient(..., "Convocatorias")`. It is all or nothing: any failed status
  (404 included), an open circuit, an unreadable body, a missing `items`, a row missing a required
  field or an `origin` other than `invited` / `referred` / `walk_in` fails the whole read as
  `ATTENDANCE_UNAVAILABLE`, never a partial or empty list. `registrationId` is dropped; the
  identity is the normalized email. `IAwardsMembership` (the DO Travel Awards list) is a placeholder,
  `NoAwardsList`, until PGTI-115: it answers `None`, the awards step is skipped, and the raffle read
  says so with `awards_list_not_in_force`. `None` is "no list", never "an empty list".
- **Its integration tests substitute convocatorias, not the client**: `ConvocatoriasCheckInStub`
  (WireMock) behind `ConvocatoriasCheckInApiDbFactory`. Suites that test what the raffle does with
  the list use `RaffleAttendanceApiDbFactory` and its `FakeAttendanceSource` instead. Everywhere
  else `Services:Convocatorias:BaseUrl` points at `http://convocatorias.invalid`.
- **Cached vs live attendance is two seams, not a flag.** The draft reads (`GET …/raffle` readiness,
  `GET …/raffle/attendees`) use `IRecentAttendance` → `Infrastructure/Raffles/CachedAttendance`: one
  copy of the door list per event on `StaleTolerantCache`, fresh for
  `RaffleAttendance__CacheTtlSeconds` (default 30), kept 12 h. PGTI-118's `start` must use
  `IAttendanceSource` directly: a frozen drum from a stale copy cannot be corrected. The cache holds
  the door list only; awards, overrides and CRM are applied on every read.
- **Attendance degradation travels in the body**, `attendanceStatus` + `attendanceFetchedAt`, never
  on `X-Crm-Directory-Status`: that header speaks for the CRM alone.
- **The pipeline is `Core/Raffles/Qualification.Classify`**, pure, first match wins, in the order of
  `ExclusionReason`. The 5,000-attendee ceiling is counted in `RaffleService`, not in the seam.
- **Unknown is not empty.** With no copy of the door list the counts and the list are `null` and the
  only blocking reason is `attendance_unavailable`, never `no_qualified_attendees` beside it.
- **The CRM blacklist is a third seam, `IContactMailability`, asked live on every draft read and
  never cached** (`Infrastructure/Crm/CrmContactMailability`, batches of 1,000 in series, all or
  nothing). It gates on CRM's invitation answer, never the email one (PGTI-190): `canBeInvited:
  false` excludes, as `suspended` when that is the reason and `do_not_invite` for any other, and a
  row without `canBeInvited` fails the whole check as `CRM_UNAVAILABLE`. `opted_out` qualifies; an
  id CRM leaves out is `contact_unresolved`. With CRM down the read classifies without that step, blocks on
  `crm_unavailable` and says `unavailable` on `X-Crm-Directory-Status` — the two raffle reads carry
  that filter, and so do `start`, `reopen`, `complete` and `reissue`, because they return the raffle
  with its sponsors named (`RaffleResponse.FromAsync`, the one way to build it). The prize writes do
  not: they return ids only. Nothing asked, no header.
- **A prize's sponsor is ids only** (`sponsor_company_id`, `sponsor_contact_id`, a check constraint
  keeping the contact with a company), validated live in `RaffleService.ValidateSponsorAsync` after
  the raffle's own rules, and named at the edge by `RaffleSponsorNames`, never on `RaffleDetail`.
  The acta reads the company name from the cached directory in `ResolveSponsorNamesAsync`; a name
  it cannot find at all is `503 CRM_UNAVAILABLE` and the generation writes nothing (spec 03 §4.2
  point 9).
- **Overrides (`raffle_attendee_override`) are checked in spec 01 §9.1's order** by
  `RaffleService.SetOverrideAsync`, reading the door through `IAttendanceSource` (live), not the
  copy. The integration suites that take the CRM down sit in their own classes and create their
  events first: the chassis circuit is one per destination, so tripping it on mailability also
  fails the OPT check every event create makes.

- **Bulk exclusion is `RaffleService.BulkExcludeAsync`** (spec 01 §4.2): the pure decision is
  `BulkExclusion.Classify`, unit-tested. It reads the door **once** for the whole batch (live, like
  `SetOverrideAsync`), resolves emails and IDs against the target roster in one query
  (`IRaffleRepository.FindRosterPeopleAsync`), and writes with `UpsertOverridesAsync`: one `unnest`
  statement under the draft lock, all or nothing. The source raffle is found through
  `IEventRepository.GetByIdAsync`, which filters by account, so another account's event is a 404.
- **Identity is `identity_key`, not the email** (`PersonIdentity.KeyFor`): the normalised email, or
  `id:` + the trimmed, lower-cased employee ID. `raffle_participant.email_normalized` is nullable;
  a roster row with neither is rejected as `missing_email_and_id` in the import result. Old rows
  with neither carry `legacy:{row id}` from migration `RemoveSyntheticEmails`. Nothing invents an
  email any more: a winner without one ends in `no_recipient`, and the badge prints no address.

- **A handover hangs off the draw, never the prize** (`prize_handover`, spec 03 §3). The repository
  loads each draw's handovers into `PrizeDraw.Handovers`, so `PrizeState` (`undrawn`/`drawn`/`redeemed`)
  and `PrizeDrawStatus` (`drawn`/`redeemed`/`voided`, per draw) are both derived from the draws alone.
  Handover and reverse lock the raffle like draw and void, decide in `PrizeHandingOver`, and pass on a
  `completed` raffle and a closed event (`Raffle.EnsureStarted`, not `EnsureInProgress`). The handover
  saves the signature's bytes **before** the lock and decides the prize's state once, under it; a
  refusal discards the bytes. The signature is PNG only, 1 MB, a constant in `UploadPolicy`.
- **The winner email is the quote alerts' rules with one exception: it reads `Event.Language`**
  (PGTI-124, spec 03 §5). `RaffleService.NotifyWinnersAsync` runs after `complete` commits, **outside the
  request**: the endpoint enqueues it on `RaffleWinnerNotificationWorker` (an in-memory channel, with the
  completer's account) because 10,000 winners take minutes (A31). The `complete` response therefore
  carries no email outcome; reread the raffle to see it. The worker rereads
  the raffle and the event with `CancellationToken.None`, and calls `IRaffleWinnerNotifier` once per
  live draw in prize order. Each outcome lands on the draw (`winner_notification_status` / `_id`) with
  `CancellationToken.None`. The template is the event's language, then `es`, and the request carries
  the language used. The key is `events:raffle:{raffleId}:draw:{drawId}:won`; `reissue` never sends.
- **`GET /v1/prize-draws/by-code/{code}` normalises, then matches exactly** (`RedemptionCode.TryNormalize`):
  never `LIKE`, never a name, never a redeem. Malformed input is `404`, like an unknown code.
- **Receiver documents and signature ids are readable by staff and service accounts only**, through
  the prize shape of `GET …/raffle` and through `/v1/files/{id}/content`: both sit on the fallback
  policy, which requires `platform:staff` or `platform:service` (ADR-0025, PGTI-126), and door staff
  hold neither. No raffle route needs its own read policy for it (spec 03 §7).

## Webhooks and account API keys

`webhooks/participants` and `webhooks/check-in` are anonymous at the ASP level and authenticate in
`VerifyAndReadWebhookBodyAsync`, before reading the body. An `s360_…` key in `X-Api-Key` is an
account key (`api_key`, ADR-0038): it must belong to the event's account and the body must be signed
with that key's secret. Anything else is compared with the event's own `webhook_secret`. There is no
global key. Account keys are managed at `/v1/account/api-keys` (`users:manage`, plans with API).

## Invoice portal (S4)

Abuse limits: at most 1,000 unreviewed invoices per event (`INVOICE_QUEUE_FULL`); rejecting deletes the
photo. The cédula is typed by the sender, so approving for a roster person whose name or email differ
needs `confirmHolder: true` (`INVOICE_HOLDER_MISMATCH`, queue flag `holder_mismatch`).

Public: `GET /v1/invoice-promos/{eventId}`, `POST …/submissions` (multipart: `file`, `ncf`, `amount`,
`fullName`, `cedula`, `phone`, `email`, `consentAccepted`; JPG/PNG/WEBP/PDF up to 8 MB) and
`GET …/submissions/{trackingCode}`. 10 writes per minute per IP, 20 per cedula per day. Needs the
switches `sorteo.invoices` and `sorteo.weighted-tickets` (born off) and a Pro or Advanced plan.

Console (`raffles:write`): `invoice-promo` (window, terms, alert thresholds), `invoices?status=`
(`pending`, `approved`, `rejected`, `suspicious`), `invoices/{id}/file`, `…/approve`, `…/reject`.

- Nothing counts until a person approves it. Approval writes a `raffle_entry` with `reference = NCF`
  through the same code as the API (below), in one transaction, so `entry-rule` sets the ticket
  value and caps, and the cedula is the person's ID in the roster.
- One NCF per event; a rejected one can be sent again.
- The tracking code returns that invoice only, without personal data.

## Purchase entries (invoices and points)

`POST /v1/events/{eventId}/entries`, `entries/batch` and `entries/void` are anonymous at the ASP level
and need an account key **with signature** (ADR-0038), both switches `api.entries` and
`sorteo.weighted-tickets` (born off) and a Pro or Advanced plan. 600 requests per minute per IP.

```json
{ "reference": "F-001", "amount": 2500.00,
  "participant": { "fullName": "Ana Pérez", "email": "ana@cliente.com", "employeeCode": "C-9", "phone": "809…" } }
```

- Send `amount` or `points`, never both. The reply is `{ reference, status, tickets, capped }`
  (`accepted` or `duplicate`); it never returns roster data.
- **Rule per event** (`entry-rule`, console): `amountPerTicket`, `pointsPerTicket`,
  `maxTicketsPerEntry`, `maxTicketsPerPerson`. Tickets = floor(value / unit) **per invoice**: the
  remainder is not carried over.
- The per-person cap counts every ticket the person holds. Voiding does not give back what a cap cut.
- **Idempotent by `reference`** inside the roster: the same data answers `duplicate`; other data is
  `ENTRY_REFERENCE_CONFLICT`; a voided one is `ENTRY_VOIDED`. A rejected entry stores nothing.
- A new person is created (`source: "api"`, not checked in) with exactly the earned tickets; zero
  tickets creates nobody. A draft that requires check-in leaves them out.
- `batch` (`{ "entries": [...] }`, up to 1,000 and 1 MB) accepts or rejects each row on its own.
- `void` (`{ reference, reason }`) is for the whole invoice and repeating it does nothing. A person
  left with 0 tickets leaves the roster.
- Entries and voids are refused (`ENTRY_RAFFLE_STARTED`) once no raffle of the event is still a
  draft. Everything that changes a roster's tickets, and `start`, takes the same advisory lock
  (`RosterLock`).
- While a person has live invoices the roster cannot be replaced nor their tickets overwritten
  (`ROSTER_HAS_ENTRIES`). Removing the person voids their invoices.
- The console lists the last 200 at `GET …/entries` (`raffles:write`).

## Draw options (off by default)

Three per-raffle options on `raffle`, all off for new and existing raffles (migration
`AddRaffleDrawOptions`), sent in the PATCH as nullable fields that keep the stored value when omitted:

- **`segmentedRounds`**: a round may carry `segmentField` (`department` / `location` / `company`,
  `RaffleGroupField`) and `segmentValue`; `EligiblePool.For` drops everyone else as
  `excludedBySegment`. Department and location are **not** frozen: `QueryFrozenAttendeesAsync` joins
  them from `raffle_participant` by `identity_key` on every read (shortcut: a roster edit after start
  moves people between segments, and the frozen-attendees cache does not see it until a frozen row changes).
- **`alternatesPerPrize`** (0–3): `PrizeDrawing.Draw` picks that many alternates with the winner,
  stored on `prize_draw.alternate_attendee_ids` / `alternate_names`. After a void, the next draw of
  the same prize goes to the first alternate still in the pool (`from_alternate = true`), without spinning.
- **`groupPrizes`**: a prize with `groupField` is drawn among groups (uniform per group, then a
  member uniformly), excluding groups that already hold a live group prize on the same field. The
  member is the winner of record (handover, email, code); `winner_group` names the group.

The acta prints the round segment, the winning group and the alternate promotion.

## Tickets (weighted draw)

Every roster row has `tickets` (1 by default, 1 to `RaffleParticipant.MaxTickets` = 10,000), set by
the file column "Boletos", the manual form, `participants/import` or the webhook (`tickets` /
`boletos`). A load without it keeps the stored value; an invalid one rejects the row
(`invalid_tickets`). `start` freezes it on `raffle_attendee`, so later roster edits do not count.
`PrizeDrawing` picks one ticket among the candidates (alternates too, without repeating a person);
in a group prize the group is still uniform and the member is weighted. With everybody on 1 the draw
is the same as before, so there is no per-raffle switch. The draw stores `winner_tickets` and
`pool_tickets`; the screen and the acta show them only when `pool_tickets > eligible_pool_size`.
Connectors (`roster_url`, lookup) do not map tickets yet.

Loading more than 1 ticket needs both the global switch `sorteo.weighted-tickets` (born off: only a
stored `true` enables it) and a Pro or Advanced plan; otherwise the whole load is refused
(`FEATURE_DISABLED` / `PLAN_FEATURE_NOT_INCLUDED`). Turning the switch off stops new loads and keeps
the tickets already stored. Every change is recorded in `raffle_ticket_change` (who, from, to, when;
it survives a roster replacement) and read at `GET …/raffle/participants/ticket-history` (last 200).

## Puntualidad (early bird)

`PATCH /v1/events/{eventId}/raffle` con `earlyBirdMode` (`off`, `only`, `double`) y `earlyBirdUntil`
(hora de corte). Puntual es quien tiene check-in hasta ese instante. `only` deja en el bombo solo a
los puntuales; `double` les duplica los boletos (tope 10,000). Solo en borrador, porque la lista se
congela al iniciar. Encender o cambiar la regla pide el interruptor `sorteo.early-bird` (nace apagado).
