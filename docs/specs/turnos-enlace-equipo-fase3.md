# Fase 3.2 y 3.3: Turnos de personal y enlace de equipo

Estado: **Especificación** (2026-12-21).
Origen: `plans/plan-funciones-competencia.md` (Fase 3, puntos 2 y 3).
Alcance: `events-service` y `frontend` (solo diseño de modelo de datos, contratos HTTP, seguridad y migraciones EF Core). No se modifica código de aplicación en esta entrega.

> Nota: el punto 3.1 (gafetes PDF con QR real y plantilla por tipo de asistente) se trata por separado; el PDF ya emite QR real (`d5764dea`).

---

## 0. Reglas transversales de plataforma

- **Sin `xmin`** en migraciones ni entidades EF Core nuevas o modificadas.
- **`account_id` fail-closed**: toda tabla nueva lleva `account_id uuid NOT NULL` y `HasQueryFilter(e => e.AccountId == currentAccountId)` en `EventsDbContext` (nunca se omite el filtro por defecto; si no hay cuenta en contexto, la consulta devuelve vacío).
- **Tokens nunca en texto plano ni en query string**: el enlace de equipo guarda únicamente el hash SHA-256 (`token_hash`). El cliente recibe el token en el fragmento `#t=<token>` y lo envía al servidor por `POST` en el cuerpo JSON (o en cabecera `Authorization: TeamLink <token>`), jamás en query string ni en logs.
- **Errores con código de máquina**: las respuestas `400`/`401`/`403`/`404`/`409`/`410` incluyen `{ "code": "<CODIGO>", "message": "<texto>" }` estable para que la UI de puerta actúe sin parsear texto.
- **Autorización existente**: reutiliza políticas `check-in:read` / `check-in:write` (`AuthorizationPolicies.cs`) y roles de administración del evento (`event_admin`, `account_admin`).

---

## 1. Turnos de personal y voluntarios (Fase 3.2)

### 1.1 Modelo de datos (`events.staff_shift` y `events.staff_shift_task`)

Un turno representa la asignación operativa de un operador o voluntario a un puesto (y opcionalmente a una puerta existente en `events.event_door`) durante una ventana horaria.

```sql
CREATE TABLE events.staff_shift (
    id                uuid PRIMARY KEY,
    account_id        uuid NOT NULL,
    event_id          uuid NOT NULL,
    door_id           uuid NULL REFERENCES events.event_door(id) ON DELETE SET NULL,
    role_title        varchar(80) NOT NULL,          -- p. ej. "Escáner principal", "Soporte registro", "Voluntario"
    location_label    varchar(120) NOT NULL,         -- p. ej. "Puerta Norte", "Mesa de prensa"
    assignee_user_id  uuid NULL,                     -- usuario de plataforma si existe
    assignee_name     varchar(120) NOT NULL,         -- nombre visible en el puesto
    assignee_contact  varchar(160) NULL,             -- teléfono o correo interno de coordinación
    starts_at         timestamptz NOT NULL,
    ends_at           timestamptz NOT NULL,
    status            varchar(20) NOT NULL DEFAULT 'scheduled',
    notes             text NULL,
    created_by_id     uuid NOT NULL,
    created_at        timestamptz NOT NULL,
    updated_at        timestamptz NOT NULL,
    CONSTRAINT ck_staff_shift_time CHECK (ends_at > starts_at),
    CONSTRAINT ck_staff_shift_status CHECK (status IN ('scheduled', 'active', 'completed', 'cancelled'))
);

CREATE INDEX ix_staff_shift_event_time
    ON events.staff_shift (account_id, event_id, starts_at, ends_at);

CREATE INDEX ix_staff_shift_door_status
    ON events.staff_shift (account_id, door_id, status)
    WHERE door_id IS NOT NULL;
```

Cada turno tiene una lista ordenada de tareas operativas (`events.staff_shift_task`):

```sql
CREATE TABLE events.staff_shift_task (
    id                uuid PRIMARY KEY,
    account_id        uuid NOT NULL,
    event_id          uuid NOT NULL,
    shift_id          uuid NOT NULL REFERENCES events.staff_shift(id) ON DELETE CASCADE,
    title             varchar(160) NOT NULL,
    details           varchar(500) NULL,
    sort_order        integer NOT NULL DEFAULT 0,
    is_completed      boolean NOT NULL DEFAULT false,
    completed_at      timestamptz NULL,
    completed_by_name varchar(120) NULL,
    created_at        timestamptz NOT NULL,
    updated_at        timestamptz NOT NULL,
    CONSTRAINT ck_staff_shift_task_completion CHECK (
        (is_completed = false AND completed_at IS NULL)
        OR (is_completed = true AND completed_at IS NOT NULL)
    )
);

CREATE INDEX ix_staff_shift_task_shift_order
    ON events.staff_shift_task (account_id, shift_id, sort_order);
```

### 1.2 Reglas de negocio

1. `ends_at` debe ser estrictamente posterior a `starts_at`; de lo contrario `400 SHIFT_INVALID_TIME_RANGE`.
2. Si `door_id` viene informado, la puerta debe pertenecer al mismo `(account_id, event_id)`; de lo contrario `404 DOOR_NOT_FOUND`.
3. Se permite solapamiento de distintos operadores en la misma puerta. Si se intenta asignar al mismo `assignee_user_id` en dos turnos activos/`scheduled` que se solapan en el mismo evento, responde `409 SHIFT_ASSIGNEE_OVERLAP`.
4. Transiciones de estado válidas:
   - `scheduled` → `active`, `completed`, `cancelled`
   - `active` → `completed`, `cancelled`
   - `completed` y `cancelled` son terminales (`409 SHIFT_INVALID_STATUS_TRANSITION`).
5. Marcar o desmarcar una tarea actualiza `is_completed`, `completed_at` (UTC del servidor) y `completed_by_name` (nombre del usuario autenticado o del enlace de equipo). En turnos `cancelled`, no se pueden completar tareas (`409 SHIFT_CANCELLED`).

### 1.3 Contratos HTTP

| Método y ruta | Política | Propósito |
| --- | --- | --- |
| `GET /v1/events/{eventId}/shifts` | `check-in:read` | Lista turnos del evento. Filtros opcionales: `doorId`, `status`, `activeAt` (ISO UTC), `mine=true`. |
| `POST /v1/events/{eventId}/shifts` | `event_admin` / `account_admin` | Crea un turno y opcionalmente sus tareas iniciales (`tasks[]`). |
| `PATCH /v1/events/{eventId}/shifts/{shiftId}` | `event_admin` / `account_admin` | Actualiza puesto, puerta, horario, operador, notas o `status`. |
| `DELETE /v1/events/{eventId}/shifts/{shiftId}` | `event_admin` / `account_admin` | Elimina un turno (solo si `status = 'scheduled'`; si no, `409 SHIFT_DELETE_NOT_ALLOWED`). |
| `POST /v1/events/{eventId}/shifts/{shiftId}/tasks` | `event_admin` / `account_admin` | Agrega una tarea al turno. |
| `PATCH /v1/events/{eventId}/shifts/{shiftId}/tasks/{taskId}` | `check-in:write` o enlace de equipo válido | Cambia `isCompleted` (y opcionalmente `title`/`details`/`sortOrder` si es admin). |
| `DELETE /v1/events/{eventId}/shifts/{shiftId}/tasks/{taskId}` | `event_admin` / `account_admin` | Elimina una tarea. |

### 1.4 Vistas para el puesto de puerta (frontend)

1. **Consola del organizador (`/eventos/:eventId/operacion/turnos`)**:
   - Línea de tiempo / tabla por puerta y franja horaria.
   - Alta rápida de turno con selección de puerta (`events.event_door`), operador, horario y plantilla mínima de tareas (p. ej. "Probar lector QR", "Verificar aforo inicial", "Cerrar turno y reportar incidencias").
   - Estado en vivo de progreso de tareas (`3/5 completadas`).
2. **Vista compacta del puesto de puerta (`PuertaPage.tsx` / `PwaScannerPage.tsx`)**:
   - Banner superior o panel desplegable **"Mi turno"** con: puesto, puerta asignada, horario restante y lista de tareas marcables con un toque.
   - Cuando el operador entra por enlace de equipo (ver §2), solo ve el escáner/operación de la puerta y el turno autorizados, sin navegación al resto del panel.

---

## 2. Enlace de equipo con vencimiento (Fase 3.3)

### 2.1 Modelo de datos (`events.team_share_link`)

Permite compartir el acceso operativo de una puerta o turno específico sin crear una cuenta completa de plataforma, con alcance acotado, vencimiento automático y revocación inmediata.

```sql
CREATE TABLE events.team_share_link (
    id                uuid PRIMARY KEY,
    account_id        uuid NOT NULL,
    event_id          uuid NOT NULL,
    door_id           uuid NULL REFERENCES events.event_door(id) ON DELETE CASCADE,
    shift_id          uuid NULL REFERENCES events.staff_shift(id) ON DELETE CASCADE,
    label             varchar(120) NOT NULL,         -- p. ej. "Enlace Puerta Norte - Turno Mañana"
    scope             varchar(32) NOT NULL,          -- 'door_read' | 'door_checkin' | 'shift_tasks'
    token_hash        char(64) NOT NULL,             -- SHA-256 hex en minúsculas (nunca texto plano)
    expires_at        timestamptz NOT NULL,
    revoked_at        timestamptz NULL,
    revoked_by_id     uuid NULL,
    last_used_at      timestamptz NULL,
    use_count         bigint NOT NULL DEFAULT 0,
    created_by_id     uuid NOT NULL,
    created_at        timestamptz NOT NULL,
    CONSTRAINT uq_team_share_link_token_hash UNIQUE (token_hash),
    CONSTRAINT ck_team_share_link_scope CHECK (scope IN ('door_read', 'door_checkin', 'shift_tasks')),
    CONSTRAINT ck_team_share_link_target CHECK (door_id IS NOT NULL OR shift_id IS NOT NULL),
    CONSTRAINT ck_team_share_link_expiry CHECK (expires_at > created_at)
);

CREATE INDEX ix_team_share_link_event_active
    ON events.team_share_link (account_id, event_id, expires_at)
    WHERE revoked_at IS NULL;
```

### 2.2 Seguridad del token

1. **Generación**: 32 bytes criptográficamente aleatorios (`RandomNumberGenerator.GetBytes(32)`) codificados en Base64URL sin padding.
2. **Almacenamiento**: solo `SHA-256(UTF8(token))` en hexadecimal minúsculas (`token_hash`). El token en texto plano se devuelve **una única vez** en la respuesta `201 Created` de creación.
3. **Transporte**: la URL compartible usa fragmento (`https://<app>/puerta-equipo#t=<token>`). El navegador no envía el fragmento al servidor HTTP. La SPA lee `#t=`, lo guarda solo en memoria/`sessionStorage` (no en `localStorage` ni en URL) y lo envía por:
   - `POST /v1/public/team-links/resolve` con `{ "token": "<token>" }` en el cuerpo JSON.
   - Cabecera `X-Team-Link-Token: <token>` (o `Authorization: TeamLink <token>`) en los endpoints operativos de alcance acotado.
4. **Prohibición**: cualquier petición que envíe el token en query string (`?token=...` o `?t=...`) es rechazada con `400 TEAM_LINK_TOKEN_IN_QUERY`.
5. **Comparación en tiempo constante**: si se revalida contra hash, usar `CryptographicOperations.FixedTimeEquals`.
6. **Expiración automática**: por defecto `expires_at` = fin del turno (+ 2 h de margen) o fin del evento (+ 4 h de margen). Máximo permitido: 7 días desde `created_at` (`400 TEAM_LINK_INVALID_EXPIRY`).
7. **Revocación inmediata**: `revoked_at = clock.GetUtcNow()` invalida el enlace al instante; el siguiente uso responde `410 TEAM_LINK_REVOKED`.

### 2.3 Alcance (scope)

| Scope | Permite | No permite |
| --- | --- | --- |
| `door_read` | Consultar resumen/aforo de la `door_id` asignada y buscar asistentes en esa puerta. | Registrar check-in/out, ver otras puertas, editar turnos. |
| `door_checkin` | Todo lo de `door_read` + `check-in`, `check-out`, `batch-check-in` y deshacer en esa `door_id` únicamente. | Acceder a otra puerta, administración del evento, datos de facturación o exportación global. |
| `shift_tasks` | Ver detalle del `shift_id` asignado y marcar/desmarcar sus tareas (`PATCH .../tasks/{taskId}`). | Check-in (salvo que también tenga `door_id` con otro enlace), ver otros turnos. |

### 2.4 Contratos HTTP

| Método y ruta | Autorización | Propósito |
| --- | --- | --- |
| `GET /v1/events/{eventId}/team-links` | `event_admin` / `account_admin` | Lista enlaces del evento (sin `token_hash` ni token plano). Incluye `status`: `active` / `expired` / `revoked`. |
| `POST /v1/events/{eventId}/team-links` | `event_admin` / `account_admin` | Crea enlace y devuelve `token` en texto plano **una sola vez** + `sharePath` (`/puerta-equipo#t=<token>`). |
| `POST /v1/events/{eventId}/team-links/{linkId}/revoke` | `event_admin` / `account_admin` | Revoca inmediatamente el enlace (`revoked_at`). Idempotente. |
| `POST /v1/public/team-links/resolve` | Público (rate-limited por IP) | Cuerpo `{ "token": "..." }`. Valida hash, expiración y revocación; devuelve `{ linkId, eventId, doorId, shiftId, scope, label, expiresAt }` y actualiza `last_used_at` / `use_count`. |

---

## 3. Migraciones EF Core

- Proyecto: `events-service/Sorteo360.Events.Infrastructure`.
- Migración única: `AddStaffShiftsAndTeamShareLinks`.
- **Sin `xmin`** (ni `IsRowVersion()`, ni `UseXminAsConcurrencyToken()`).
- Configuraciones `IEntityTypeConfiguration<T>`:
  - `StaffShiftConfiguration` → `events.staff_shift`
  - `StaffShiftTaskConfiguration` → `events.staff_shift_task`
  - `TeamShareLinkConfiguration` → `events.team_share_link`
- En `EventsDbContext.OnModelCreating`: aplicar `HasQueryFilter(e => e.AccountId == CurrentAccountId)` fail-closed a las 3 entidades.
- Orden de despliegue: migración aditiva (compatible con versión previa en ejecución); luego backend y finalmente frontend.

---

## 4. Códigos de error de máquina

| Código | HTTP | Cuándo se devuelve |
| --- | --- | --- |
| `SHIFT_INVALID_TIME_RANGE` | 400 | `ends_at <= starts_at` al crear o editar un turno. |
| `SHIFT_NOT_FOUND` | 404 | El turno no existe o pertenece a otra cuenta/evento. |
| `SHIFT_TASK_NOT_FOUND` | 404 | La tarea no existe en ese turno/cuenta. |
| `SHIFT_ASSIGNEE_OVERLAP` | 409 | El mismo `assignee_user_id` ya tiene un turno solapado en el mismo evento. |
| `SHIFT_INVALID_STATUS_TRANSITION` | 409 | Transición no permitida desde `completed` o `cancelled`. |
| `SHIFT_CANCELLED` | 409 | Intento de completar/editar tareas en un turno cancelado. |
| `SHIFT_DELETE_NOT_ALLOWED` | 409 | Intento de borrar un turno que no está en estado `scheduled`. |
| `DOOR_NOT_FOUND` | 404 | `door_id` no existe en `(account_id, event_id)`. |
| `TEAM_LINK_TOKEN_IN_QUERY` | 400 | El cliente envió el token en la query string. |
| `TEAM_LINK_INVALID_TARGET` | 400 | Falta tanto `door_id` como `shift_id`, o `scope` no coincide con el objetivo. |
| `TEAM_LINK_INVALID_EXPIRY` | 400 | `expires_at` está en el pasado o excede el máximo de 7 días. |
| `TEAM_LINK_NOT_FOUND` | 404 | El enlace (o `token_hash`) no existe. |
| `TEAM_LINK_EXPIRED` | 410 | `expires_at <= now()`. |
| `TEAM_LINK_REVOKED` | 410 | `revoked_at IS NOT NULL`. |
| `TEAM_LINK_SCOPE_DENIED` | 403 | El enlace no tiene `scope` suficiente o apunta a otra `door_id` / `shift_id`. |

---

## 5. Criterios de aceptación (QA)

1. Crear turno con `door_id` de otra cuenta devuelve `404 DOOR_NOT_FOUND` (fail-closed por `account_id`).
2. `events.staff_shift`, `events.staff_shift_task` y `events.team_share_link` se crean sin columna ni token `xmin`.
3. `POST /v1/events/{eventId}/team-links` nunca persiste el token en texto plano; solo `token_hash` SHA-256 de 64 caracteres hex.
4. `GET /v1/events/{eventId}/team-links` no expone `token` ni `token_hash`.
5. Cualquier llamada con `?token=` o `?t=` responde `400 TEAM_LINK_TOKEN_IN_QUERY`.
6. Tras revocar un enlace, `POST /v1/public/team-links/resolve` responde `410 TEAM_LINK_REVOKED` de inmediato.
7. Con reloj simulado pasado `expires_at`, responde `410 TEAM_LINK_EXPIRED`.
8. Un enlace `door_checkin` sobre Puerta A no puede operar Puerta B (`403 TEAM_LINK_SCOPE_DENIED`).
