# Fase 2: Registro e invitaciones

Estado: **Especificación** (2026-12-21).
Origen: `plans/plan-funciones-competencia.md` (Fase 0 y Fase 2).
Alcance: `convocatorias-service`, `notification-service` y `frontend` (solo diseño de contrato y rutas). No se modifica código de aplicación en esta entrega.

---

## 0. Punto de partida verificado en el código

| Componente | Estado actual | Archivo de referencia |
| --- | --- | --- |
| `RegisterRequest` | 7 campos fijos (`FirstName`, `LastName`, `Email`, `Phone`, `Company`, `JobTitle`, `Country`) + `EventId` y `Token`. | `convocatorias-service/Sorteo360.Convocatorias.Web/PublicEndpoints/PublicRegistrationContracts.cs` |
| `Registration` | Sin columna de estado (`Inscrito` = fila existente). Tiene `CampaignRecipientId`, `Reference`, `QrCode`, `ContactDetailsDiffer`, `CrmContactId`, `CrmSyncFailedAt`, `CancellationNotifiedAt`. | `convocatorias-service/Sorteo360.Convocatorias.Core/Registrations/Registration.cs` |
| `TemplateKey` | 5 constantes: `save_the_date`, `registration_invite`, `registration_confirmation`, `event_cancelled`, `direct_message`. | `convocatorias-service/Sorteo360.Convocatorias.Core/Templates/TemplateKey.cs` |
| `NotificationBatch` | Sin programación (`ScheduledAt`/`SendAt`). Guarda `Type`, `Language`, `FromAddress`, `Subject`, `Body` (con placeholders sin sustituir), `IdempotencyKey`, `BodySha256`, `TrackingExpected`. | `notification-service/Sorteo360.Notifications.Core/Notifications/NotificationBatch.cs` |
| `NotificationDrainWorker` | Sondea cada 5 s (`PollInterval = 5s`, `ErrorBackoff = 30s`) y ejecuta `INotificationDrainService.DrainAsync` de forma inmediata. | `notification-service/Sorteo360.Notifications.Web/Workers/NotificationDrainWorker.cs` |
| Aislamiento multi-tenant | `CurrentAccountAccessor` + `HasQueryFilter` fail-closed por `account_id` en `ConvocatoriasDbContext`. | `plans/plan-funciones-competencia.md` §Fase 0 |

Reglas transversales de plataforma:
- **Sin `xmin`** en migraciones ni entidades EF Core nuevas o modificadas.
- **`account_id` fail-closed**: toda tabla nueva con datos de cuenta lleva `account_id NOT NULL` y `HasQueryFilter(e => e.AccountId == currentAccountId)` en `ConvocatoriasDbContext`.
- **Tokens nunca en texto plano ni en URL**: se mantiene el patrón `POST` con `#t=` en el cuerpo y hash SHA-256 en almacenamiento.
- **Errores con código de máquina** (p. ej. `FORM_FIELD_REQUIRED`, `SESSION_CAPACITY_REACHED`, `GROUP_SIZE_EXCEEDED`, `APPROVAL_REQUIRED`).

---

## 1. Formularios por tipo de participante y preguntas condicionales

### 1.1 Modelo de datos (`convocatorias.registration_form_schema`)

Una definición de formulario por `(account_id, event_id, participant_type)`. El tipo por defecto es `'general'`.

```sql
CREATE TABLE convocatorias.registration_form_schema (
    id                uuid PRIMARY KEY,
    account_id        uuid NOT NULL,
    event_id          uuid NOT NULL,
    participant_type  text NOT NULL DEFAULT 'general',
    version           integer NOT NULL DEFAULT 1,
    is_active         boolean NOT NULL DEFAULT true,
    fields_json       jsonb NOT NULL,
    created_at        timestamptz NOT NULL,
    updated_at        timestamptz NOT NULL,
    CONSTRAINT uq_form_schema_event_type_version
        UNIQUE (account_id, event_id, participant_type, version)
);
```

En `convocatorias.registration` se agregan:
- `participant_type text NOT NULL DEFAULT 'general'`
- `custom_answers_json jsonb NOT NULL DEFAULT '{}'::jsonb`
- `form_schema_version integer NULL` (nulo para inscripciones históricas)

### 1.2 Esquema JSONB de `fields_json`

Cada elemento de `fields_json` es un descriptor de campo:

```json
[
  {
    "key": "dietary_restriction",
    "label": "Restricción alimentaria",
    "type": "select",
    "required": false,
    "options": ["ninguna", "vegetariana", "vegana", "sin_gluten", "otra"],
    "visibleWhen": null
  },
  {
    "key": "dietary_other",
    "label": "Especifique otra restricción",
    "type": "text",
    "required": true,
    "maxLength": 200,
    "visibleWhen": {
      "field": "dietary_restriction",
      "operator": "eq",
      "value": "otra"
    }
  }
]
```

Tipos soportados: `text`, `textarea`, `email`, `phone`, `number`, `select`, `multiselect`, `checkbox`, `date`.
Operadores de `visibleWhen`: `eq`, `neq`, `in`, `not_empty`. Solo se permite profundidad 1 (un campo condicional depende de un campo anterior en el arreglo) para evitar ciclos.

### 1.3 Validación server-side

Al procesar un registro:
1. Se carga el esquema activo para `(account_id, event_id, participant_type)`.
2. Los 7 campos núcleo (`firstName`, `lastName`, `email`, `phone`, `company`, `jobTitle`, `country`) siguen validándose como columnas tipadas de `Registration` para no romper índices, CRM ni `EmailNormalized`.
3. Se evalúa `visibleWhen` de cada campo adicional en orden sobre `answers`:
   - Si el campo **no es visible**, cualquier valor enviado se descarta silenciosamente (no se persiste).
   - Si el campo **es visible** y `required == true`, la ausencia o vacío devuelve `400 FORM_FIELD_REQUIRED` con `field: key`.
   - Se valida tipo, `maxLength`, rango numérico y pertenencia a `options` (`400 FORM_FIELD_INVALID`).
4. Claves desconocidas en `answers` (no definidas en el esquema activo) se rechazan con `400 FORM_FIELD_UNKNOWN`.
5. El tamaño máximo serializado de `custom_answers_json` es **16 KB**.

### 1.4 Reemplazo compatible de `RegisterRequest`

Se mantienen los 7 campos actuales como opcionales/compatibles y se agregan `ParticipantType` y `Answers`:

```csharp
public sealed record RegisterRequest
{
    public Guid EventId { get; init; }
    public string? Token { get; init; }

    // Campos núcleo (compatibles con clientes actuales)
    public string? FirstName { get; init; }
    public string? LastName { get; init; }
    public string? Email { get; init; }
    public string? Phone { get; init; }
    public string? Company { get; init; }
    public string? JobTitle { get; init; }
    public string? Country { get; init; }

    // Nuevos en Fase 2
    public string ParticipantType { get; init; } = "general";
    public IReadOnlyDictionary<string, object?>? Answers { get; init; }
    public IReadOnlyList<Guid>? SessionIds { get; init; }
    public Guid? GroupId { get; init; }
}
```

Clientes que solo envían los 7 campos fijos siguen funcionando con `ParticipantType = "general"` y `Answers = null`.

---

## 2. Aprobación del solicitante y estados RSVP sobre `Registration`

`Registration` deja de depender solo de la existencia de la fila y añade dos dimensiones explícitas (ortogonales):

1. **Aprobación (`approval_status`)**: solo se usa cuando el evento exige aprobación manual (`requires_approval = true`). En eventos abiertos nace en `approved`.
2. **RSVP (`rsvp_status`)**: respuesta del invitado respecto a su asistencia.

### 2.1 Estados y transiciones

| Columna | Valores permitidos (`CHECK`) | Valor inicial |
| --- | --- | --- |
| `approval_status` | `pending_approval`, `approved`, `rejected` | `pending_approval` (si evento requiere aprobación) o `approved` |
| `rsvp_status` | `no_response`, `rsvp_yes`, `rsvp_no` | `no_response` (o `rsvp_yes` al registrarse por formulario público abierto) |

Columnas de auditoría asociadas en `convocatorias.registration`:
- `approval_decided_at timestamptz NULL`
- `approval_decided_by uuid NULL`
- `approval_note text NULL`
- `rsvp_responded_at timestamptz NULL`

### 2.2 Reglas de negocio

- Un registro en `pending_approval` o `rejected` **no emite QR válido para puerta** (`QrCode` se genera o se mantiene inactivo hasta `approved`; `RegistrationTicketResponse` devuelve `403 APPROVAL_REQUIRED` si no está aprobado).
- Las transiciones permitidas de aprobación son `pending_approval -> approved` y `pending_approval -> rejected` (idempotentes si ya están en el estado destino).
- La respuesta RSVP (`rsvp_yes` / `rsvp_no`) se puede registrar desde el enlace único existente (`POST /v1/public/invitations/rsvp` con `token` en el cuerpo, sin exponerlo en URL).
- Un registro en `rsvp_no` libera automáticamente sus reservas de franja/sesión (§4.1) y deja de recibir recordatorios automáticos (§3).

---

## 3. Recordatorios programados (`notification-service` + `TemplateKey`)

### 3.1 Nueva plantilla en `TemplateKey.cs`

En `convocatorias-service/Sorteo360.Convocatorias.Core/Templates/TemplateKey.cs`:

```csharp
/// <summary>Recordatorio programado previo al evento a inscritos confirmados. Transaccional.</summary>
public const string RegistrationReminder = "registration_reminder";
```

### 3.2 Programación en `NotificationBatch`

Se agrega una columna anulable `scheduled_at timestamptz NULL` (expuesta como `ScheduledAt` en `NotificationBatch.cs` y `SendAt` opcional en `SendNotificationRequest.cs`):
- Si `SendAt` es `null` o `<= clock.GetUtcNow()`, el lote es **inmediato** (comportamiento actual).
- Si `SendAt` es futuro, el lote queda en cola con `scheduled_at = SendAt` y **no se drena antes de esa hora**.

Índice recomendado en `notification-service`:

```sql
CREATE INDEX ix_notification_batch_due
    ON notification_batch (scheduled_at)
    WHERE scheduled_at IS NOT NULL;
```

### 3.3 Drenaje idempotente en `NotificationDrainWorker`

- `NotificationDrainWorker` mantiene `PollInterval = 5s` y `ErrorBackoff = 30s`.
- En `INotificationDrainService.DrainAsync`, la consulta de pendientes filtra:
  ```sql
  AND (b.scheduled_at IS NULL OR b.scheduled_at <= @now)
  ```
- La idempotencia ante reinicios o múltiples réplicas sigue garantizada por:
  1. `IdempotencyKey` único en `NotificationBatch` (ej. `reminder:{eventId}:{registrationId}:{offsetHours}h`).
  2. Reclamación por fila / estado de envío individual en el drain service antes de invocar SMTP.
- Cancelación: antes de enviar un lote `registration_reminder`, el emisor (`convocatorias-service`) verifica que el registro siga en `approval_status = 'approved'` y `rsvp_status <> 'rsvp_no'`; si no, omite el encolado o marca el envío como cancelado.

---

## 4. Cupo por sesión, inscripción en grupo y modo quiosco walk-in

### 4.1 Cupo por sesión y reserva de franja

Nueva tabla `convocatorias.registration_session_reservation`:

```sql
CREATE TABLE convocatorias.registration_session_reservation (
    id               uuid PRIMARY KEY,
    account_id       uuid NOT NULL,
    event_id         uuid NOT NULL,
    session_id       uuid NOT NULL,
    registration_id  uuid NOT NULL REFERENCES convocatorias.registration(id),
    status           text NOT NULL CHECK (status IN ('reserved', 'cancelled', 'waitlisted')),
    created_at       timestamptz NOT NULL,
    updated_at       timestamptz NOT NULL,
    CONSTRAINT uq_session_reservation_reg UNIQUE (account_id, session_id, registration_id)
);
```

- La verificación de cupo se hace **en la misma transacción** que el `INSERT` bloqueando la fila de la sesión (`SELECT ... FOR UPDATE`) o con un contador atómico.
- Si `reservados >= capacity`, devuelve `409 SESSION_CAPACITY_REACHED` (o encola como `waitlisted` si el evento habilita lista de espera).
- Al pasar una inscripción a `rejected` o `rsvp_no`, sus reservas activas pasan a `cancelled` y liberan el cupo.

### 4.2 Inscripción en grupo (un líder, varios participantes)

Nueva tabla `convocatorias.registration_group`:

```sql
CREATE TABLE convocatorias.registration_group (
    id                   uuid PRIMARY KEY,
    account_id           uuid NOT NULL,
    event_id             uuid NOT NULL,
    leader_name          text NOT NULL,
    leader_email         text NOT NULL,
    max_members          integer NOT NULL CHECK (max_members BETWEEN 1 AND 50),
    created_at           timestamptz NOT NULL
);
```

- `convocatorias.registration` agrega `group_id uuid NULL REFERENCES convocatorias.registration_group(id)`.
- Endpoint `POST /v1/public/registrations/group`: recibe los datos del líder y un arreglo `members[]`.
  - Valida `members.length <= max_members` (si no, `400 GROUP_SIZE_EXCEEDED`).
  - Se ejecuta en **una sola transacción** (todo o nada): si un miembro falla validación de formulario o cupo de sesión, se revierte el grupo completo y se indica el índice `members[i]`.
  - Cada miembro recibe su propia fila `Registration`, su propio `Reference` y su propio `QrCode`.

### 4.3 Modo quiosco walk-in (rol y ruta aislada)

- **Rol / política**: `kiosk:register` (sin permisos de lectura de listas, campañas, exportación ni configuración). La credencial de quiosco se emite por evento y expira al cierre del evento (mismo mecanismo de caducidad de Fase 1.4).
- **Ruta aislada**: `/kiosk/:eventId` en pantalla completa, sin barra de navegación del panel ni enlaces de retorno al admin.
- **Comportamiento**:
  - Solo permite enviar `POST /v1/kiosk/events/{eventId}/walk-in` (mismo pipeline de validación que `RegisterRequest`, con `origin = 'kiosk'`).
  - Tras confirmar, muestra brevemente el `Reference` / QR de entrada y **limpia el estado del formulario** automáticamente tras unos segundos (sin conservar datos del asistente previo en memoria ni `localStorage`).
  - No devuelve `Prefill` ni permite buscar correos existentes (evita enumeración de asistentes).

---

## 5. Orden de implementación y migraciones EF Core

Reglas comunes para todas las migraciones:
- **Sin `xmin`** (ni `UseXminAsConcurrencyToken()` ni columnas `xmin`).
- **`account_id` fail-closed**: `HasQueryFilter` obligatorio en `ConvocatoriasDbContext` para toda entidad nueva.
- Migraciones aditivas y compatibles hacia atrás (columnas nuevas anulables o con `DEFAULT`).

| Paso | Servicio | Migración EF Core | Contenido |
| --- | --- | --- | --- |
| 1 | `convocatorias-service` | `AddRegistrationApprovalAndRsvp` | Columnas `approval_status`, `rsvp_status`, `approval_decided_at`, `approval_decided_by`, `approval_note`, `rsvp_responded_at` en `registration` + `CHECK` constraints. |
| 2 | `convocatorias-service` | `AddRegistrationFormSchemas` | Tabla `registration_form_schema` (`account_id` + `HasQueryFilter`) + columnas `participant_type`, `custom_answers_json`, `form_schema_version` en `registration`. |
| 3 | `notification-service` | `AddNotificationBatchScheduledAt` | Columna `scheduled_at` anulable + índice parcial `ix_notification_batch_due`. |
| 4 | `convocatorias-service` | (sin migración) | Constante `TemplateKey.RegistrationReminder`, validación condicional server-side y filtro de recordatorios antes de encolar. |
| 5 | `convocatorias-service` | `AddSessionReservationsAndGroups` | Tablas `registration_session_reservation` y `registration_group` (`account_id` + `HasQueryFilter`) + `group_id` en `registration`. |
| 6 | `convocatorias-service` + `frontend` | (sin migración) | Política `kiosk:register`, endpoint `POST /v1/kiosk/events/{eventId}/walk-in` y ruta aislada `/kiosk/:eventId`. |

### Pruebas mínimas antes de cerrar cada paso
- Formularios: campo condicional requerido visible (falla `400`), campo condicional oculto (ignorado), clave desconocida (`400`), compatibilidad con `RegisterRequest` de 7 campos.
- Aprobación/RSVP: `pending_approval` no expone QR activo; `rsvp_no` cancela reservas de sesión.
- Recordatorios: lote con `ScheduledAt` futuro no se drena antes de tiempo; doble encolado con la misma `IdempotencyKey` no duplica envío.
- Cupo y grupos: concurrencia en última plaza devuelve `409 SESSION_CAPACITY_REACHED`; error en `members[i]` revierte todo el grupo.
- Quiosco: token con `kiosk:register` recibe `403` en endpoints de panel/administración.
