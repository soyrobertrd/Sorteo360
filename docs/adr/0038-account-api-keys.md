# ADR-0038 — Each account creates its own API keys

- Status: Accepted
- Date: 2026-12-10
- Supersedes in part: ADR-0037 (which rejected an API key scheme)

## Context

A client's POS or ERP has to send participants and, next, purchase entries to Sorteo360. The
per-event webhook key was never shown to anyone, and the global key was an environment variable
shared by the whole installation. ADR-0037's answer, a confidential Keycloak client per external
system, needs realm administration for every new client and an OAuth2-capable caller.

## Decision

**An account administrator (`users:manage`) creates API keys in the console.** Plans with API
(Pro, Advanced) only.

- The key is `s360_<prefix>_<secret>`, sent in `X-Api-Key`. The database keeps its SHA-256 and the
  prefix; the key itself is shown once.
- Every key has a signing secret, shown once, stored AES-GCM encrypted with
  `Connectors__SecretKey`. A request with an account key **must** carry
  `X-Webhook-Signature: t=<epoch>,v1=<HMAC-SHA256 of "t.body">`, 5 minutes tolerance.
- A key reaches only the events of its account. It is not a Keycloak identity and holds no role: it
  opens only the routes that check it.
- Rotating is creating a second key and revoking the first. No scopes and no expiry yet.
- The global webhook key and signing secret are removed. The per-event key keeps working.

## Consequences

- A second credential model lives beside Keycloak, only in events-service.
- Changing `Connectors__SecretKey` makes the signing secrets unreadable: every key must be replaced.
- A captured request can be replayed inside the 5-minute window. Roster imports are idempotent by
  identity; purchase entries must be idempotent by reference.
