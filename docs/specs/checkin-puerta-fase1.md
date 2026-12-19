# Check-in y puerta — Fase 1

Estado: especificado el 2026-12-18 (sin código). Parte de lo verificado en Fase 0 sobre
`events-service` (`DoorEndpoints.cs`, `DoorService`, `DoorRepository.cs`, `EventDoorData.cs`,
`CheckInData.cs`, `Doors.cs`), `convocatorias-service` (`AuthorizationPolicies.cs`,
`ConvocatoriasDbContext.cs`) y `frontend` (`colaCheckin.ts`, `PuertaPage.tsx`, `PwaScannerPage.tsx`,
`CheckinPage.tsx`, `PuertasCard.tsx`).

## Decisiones

- **El reloj del escaneo manda.** En sincronización sin red (`batch-checkin`), los conflictos se
  resuelven por `actionAt` (la hora real en el dispositivo), no por orden de llegada al servidor.
- **Un evento puede tener salidas (`check-out`) y aforo físico por puerta** sin perder la primera
  marca de entrada que usa el motor de sorteos (`raffle_participant.checked_in_at`).
- **Las reglas de puerta responden con código de error de máquina** (`409` + código estable) para
  que el escáner muestre el motivo exacto sin parsear texto.
- **El rol `event_staff` caduca por evento** al terminar el evento (más margen operativo).

---

## 1.1 Contrato offline por lotes (`batch-checkin`)

### Problema actual

`colaCheckin.ts` solo existe para el modal de Sorteo (`ParticipantesTable.tsx`), guarda `leidoEn` pero
`vaciarCola` no lo envía, y `POST /v1/events/{eventId}/raffle/participants/check-in` estampa
`clock.GetUtcNow()` e ignora `Idempotency-Key`. `PuertaPage.tsx`, `PwaScannerPage.tsx` y
`CheckinPage.tsx` no tienen cola sin red.

### Modelo e idempotencia

En `events.check_in`:

- Agregar `idempotency_key` (`varchar(64)`, nullable para filas históricas).
- Índice único parcial `ux_check_in_event_idempotency` en `(event_id, idempotency_key) WHERE
  idempotency_key IS NOT NULL`.

### Endpoint

```
POST /v1/events/{eventId}/door/batch-check-in          check-in:write
Header opcional: Idempotency-Key: <uuid> (para el lote completo si se reintenta la petición HTTP)
```

Cuerpo (máximo 200 elementos por lote):

```json
{
  "items": [
    {
      "idempotencyKey": "6c7e2c1a-...",
      "attendeeId": "uuid-opcional",
      "code": "QR-o-cedula-opcional",
      "doorId": "uuid-puerta",
      "action": "in",
      "actionAt": "2026-12-18T19:05:12Z",
      "method": "qr"
    }
  ]
}
```

- `attendeeId` o `code` debe venir presente (si falta ambos -> elemento `invalid`).
- `action`: `"in"` | `"out"`.
- `actionAt`: `DateTimeOffset` en UTC. Si está más de 5 minutos en el futuro respecto a
  `clock.GetUtcNow()`, se rechaza el elemento con `DOOR_INVALID_ACTION_TIME`.

### Resolución por hora real (`actionAt`) e idempotencia

1. El servidor ordena los elementos válidos del lote por `actionAt ASC` y los procesa dentro de una
   transacción por lote (o por participante con bloqueo de fila `FOR UPDATE`).
2. Si `(event_id, idempotencyKey)` ya existe en `events.check_in`, devuelve `status: "duplicate"`
   con el `checkInId` y `effectiveAt` ya guardados (no crea otra fila).
3. Para `action = "in"`:
   - Si el participante no tiene entrada viva (`direction = 'in'` sin salida posterior), inserta
     `check_in` con `at = actionAt` y actualiza `raffle_participant` (`checked_in = true`,
     `checked_in_at = COALESCE(checked_in_at, actionAt)`).
   - Si ya tiene una entrada viva previa con `at > actionAt` (otro dispositivo escaneó offline antes
     y sincronizó después), la marca más antigua (`actionAt`) gana como primera entrada: actualiza
     `raffle_participant.checked_in_at` / `checked_in_door_name` a la del escaneo más temprano y
     responde `status: "entered"` (con `supersededLaterScan: true`).
   - Si ya tiene una entrada viva con `at <= actionAt`, responde `status: "already"` con la puerta,
     hora y operador de la entrada ganadora (sin duplicar).
4. Para `action = "out"`: registra movimiento de salida con `at = actionAt` (ver §1.2).

Respuesta (`200 OK`, resultado por elemento):

```json
{
  "results": [
    {
      "idempotencyKey": "6c7e2c1a-...",
      "status": "entered",
      "checkInId": "uuid",
      "effectiveAt": "2026-12-18T19:05:12Z",
      "errorCode": null,
      "detail": null
    }
  ]
}
```

`status` posibles por elemento: `entered`, `exited`, `already`, `duplicate`, `not_found`, `ambiguous`,
`not_registered`, `denied`, `invalid`.

### Alcance en frontend y pruebas

- Extender `colaCheckin.ts` (o módulo compartido `colaPuerta.ts` con `localStorage` por `eventId` y
  limpieza al cerrar sesión en `AuthProvider.tsx`) hacia `PuertaPage.tsx`, `PwaScannerPage.tsx`,
  `CheckinPage.tsx` y `ParticipantesTable.tsx`, enviando siempre `leidoEn` como `actionAt` y
  `idempotencyKey`.
- Pruebas de integración en `events-service` con reloj simulado (`IClock` / `FakeTimeProvider`)
  cubriendo: reintento idempotente, dos terminales offline en distinto orden de sincronización
  (gana el `actionAt` menor) y rechazo de `actionAt` futuro.

---

## 1.2 Salida (`check-out`) y aforo físico por puerta

### Cambios en base de datos

En `events.check_in`:

- `direction` (`varchar(8)`, default `'in'`, `NOT NULL`, `ck_check_in_direction`: `direction IN ('in', 'out')`).
- `checked_out_at` (`timestamptz`, nullable) en la fila `'in'` que cierra, o bien emparejamiento por
  último movimiento no deshecho (`undone_at IS NULL`). Se mantiene `direction` (`'in'` | `'out'`) en
  `events.check_in` + `inside_event` (`boolean`, default `false`) en `events.raffle_participant`:
  - `raffle_participant.checked_in` y `checked_in_at` conservan la **primera entrada** (requisito
    legal del sorteo).
  - `raffle_participant.inside_event` refleja si la persona está actualmente dentro (`true` tras
    `'in'`, `false` tras `'out'`).

En `events.event_door`:

- `capacity` (`integer`, nullable; `NULL` = sin límite físico en esa puerta; `ck_event_door_capacity`:
  `capacity IS NULL OR capacity > 0`).

### Reglas y endpoints

- `POST /v1/events/{eventId}/door/check-out` (`check-in:write`): mismo cuerpo que `door/check-in`
  (`code`, `participantId`, `doorId`, `method`). Si la persona no está dentro (`!inside_event`),
  responde `status: "not_inside"` (o `409 DOOR_NOT_CHECKED_IN` si se exige entrada previa).
- También se acepta `action: "out"` en `batch-check-in`.
- **Aforo físico por puerta**: antes de admitir `'in'` en una puerta con `capacity != NULL`, se
  calcula la ocupación actual de esa puerta (participantes con último movimiento activo `'in'` en esa
  `door_id`). Si `ocupacion >= door.capacity` y `!AuthorizeOverLimit`, responde `409` con
  `DOOR_DOOR_CAPACITY_REACHED` (distinto de `DOOR_CAPACITY_REACHED`, que es el tope del plan en
  `IPlanLimitGuard`). Con `AuthorizeOverLimit = true` (exige `raffles:write`), permite el paso.

---

## 1.3 Reglas de puerta: tipo de asistente configurable y ventana horaria

### Cambios en base de datos

1. En `events.event`:
   - `participant_types` (`jsonb` o `text[]`, nullable): lista configurable de tipos permitidos en el
     evento (ej. `["general", "vip", "prensa", "ponente"]`). Si es `NULL`, usa comportamiento clásico.
2. En `events.raffle_participant`:
   - `participant_type` (`varchar(40)`, nullable, normalizado en minúsculas).
3. En `events.event_door`:
   - `allowed_types` (`text[]`, nullable): tipos de participante permitidos en esta puerta. Si es
     `NULL` o vacío, aplica la regla existente de `audience` (`all` / `participants` / `vendors`).
   - `opens_at` (`timestamptz`, nullable) y `closes_at` (`timestamptz`, nullable), con restricción
     `ck_event_door_window`: `opens_at IS NULL OR closes_at IS NULL OR opens_at < closes_at`.

### Validación y códigos de error de máquina

Evaluados en `DoorService.CheckInAsync` (y por cada ítem en `batch-check-in` usando `actionAt`):

| Condición | HTTP | Código de máquina | Notas |
| --- | --- | --- | --- |
| Puerta desactivada | `409` | `DOOR_INACTIVE` | Ya existe en `DoorErrors` |
| Puerta solo proveedores (`audience = 'vendors'`) | `409` | `DOOR_VENDORS_ONLY` | Ya existe en `DoorErrors` |
| Fuera de ventana (`t < opens_at` o `t > closes_at`) | `409` | `DOOR_OUTSIDE_WINDOW` | Incluye `opensAt` / `closesAt` en `detail` |
| Tipo de participante no admitido por `allowed_types` | `409` | `DOOR_AUDIENCE_NOT_ALLOWED` | Incluye tipo del asistente y permitidos |
| Aforo físico de puerta lleno | `409` | `DOOR_DOOR_CAPACITY_REACHED` | Superable con `AuthorizeOverLimit` (`raffles:write`) |
| Tope del plan alcanzado | `409` | `DOOR_CAPACITY_REACHED` | Ya existe (`IPlanLimitGuard`) |

En frontend (`PuertasCard.tsx`), habilitar selector de audiencia/tipos permitidos y ventana horaria
(`opens_at`, `closes_at`, `capacity`) tanto en puertas generales como en puertas de sesión
(`d.sessionId != null`).

---

## 1.4 Rol de puerta con caducidad

### Dependencia

Requiere que `account_admin` pueda asignar puestos de operación y puerta en convocatorias (`AccountId`
con `HasQueryFilter` ya está cubierto en `ConvocatoriasDbContext.cs`).

### Modelo y vigencia

Nueva tabla `events.door_assignment`:

| Columna | Tipo / Restricción | Notas |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `account_id` | `uuid` NOT NULL | Aislamiento multi-tenant (`HasQueryFilter`) |
| `event_id` | `uuid` FK -> `events.event` | |
| `user_id` | `uuid` NOT NULL | `sub` del usuario en Keycloak |
| `door_id` | `uuid` FK -> `events.event_door`, nullable | `NULL` = todas las puertas del evento |
| `role` | `varchar(20)` NOT NULL | `'write'` (`check-in:write`) \| `'read'` (`check-in:read`) |
| `expires_at` | `timestamptz` NOT NULL | Por omisión: cierre del evento (`EndDate` + `EndTime`) + 4 h |
| `revoked_at` | `timestamptz` nullable | Revocación manual inmediata |
| `created_by_id` | `uuid` NOT NULL | |
| `created_at` | `timestamptz` NOT NULL | |

Índice único `(event_id, user_id, door_id)` donde `revoked_at IS NULL`.

### Aplicación en autorización

- Cuando el usuario autenticado opera únicamente con el rol compuesto `event_staff` (sin
  `opt_coordinator`, `opt_director`, `account_admin` ni `central_admin`), los endpoints de puerta
  (`DoorEndpoints` y `convocatorias` check-in) verifican una asignación activa para `(eventId, userId)`
  con `revoked_at IS NULL` y `expires_at > clock.GetUtcNow()`.
- Si no existe o expiró -> `403` con código `DOOR_ACCESS_EXPIRED` (si caducó) o `DOOR_ACCESS_REVOKED`
  (si fue revocada) o `DOOR_ACCESS_DENIED`.
- Si la asignación tiene `door_id != NULL` y el escaneo pide otra puerta -> `403 DOOR_WRONG_DOOR`.

### Endpoints de administración (`users:manage` o `events:write`)

- `GET /v1/events/{eventId}/door-assignments`
- `POST /v1/events/{eventId}/door-assignments` (`userId`, `doorId?`, `role`, `expiresAt?`)
- `DELETE /v1/events/{eventId}/door-assignments/{assignmentId}` (marca `revoked_at = now`).

---

## 1.5 Tablero de llegadas (solo lectura)

### Endpoint

Ampliar `GET /v1/events/{eventId}/door/summary` (o exponer `GET /v1/events/{eventId}/door/arrivals`,
autorizado con `check-in:read` o `platform:staff`).

### Datos devueltos (agregados desde `events.check_in` y `events.raffle_participant`)

- `registered`: total en padrón.
- `checkedInUnique`: total con al menos una entrada no deshecha.
- `currentlyInside`: total con `inside_event = true`.
- `checkedOutTotal`: total de salidas activas (`direction = 'out'`).
- `byHour`: lista `{ hourIso, inCount, outCount }` agrupada por hora de `at` (movimientos con
  `undone_at IS NULL`).
- `byDoor`: lista `{ doorId, doorName, capacity, inCount, currentlyInside }`.
- `byHost`: lista `{ hostLabel, registered, checkedIn }` agrupando por anfitrión (`department` /
  `company` o campo `host` si se configura en el padrón).
- `byOperator`: lista `{ label, count }` (ya existente).
- `byMethod`: lista `{ method, count }` desglosando `CheckInMethod` (`qr`, `barcode`, `typed_id`,
  `name`, `manual`).

---

## Orden de construcción sugerido

1. Migración EF en `events-service` (`check_in`: `direction`, `idempotency_key`; `event_door`:
   `capacity`, `opens_at`, `closes_at`, `allowed_types`; `raffle_participant`: `inside_event`,
   `participant_type`; `door_assignment`).
2. `DoorService` + `DoorRepository` + `DoorEndpoints`: reglas de puerta (§1.3), check-out y aforo
   (§1.2), `batch-check-in` (§1.1) y pruebas con reloj simulado.
3. Asignaciones de puerta con caducidad (§1.4) + tablero de llegadas (§1.5).
4. Frontend: `colaPuerta.ts` en `PuertaPage.tsx`, `PwaScannerPage.tsx`, `CheckinPage.tsx` y
   `ParticipantesTable.tsx`; configuración de puerta en `PuertasCard.tsx`; tablero de llegadas.
