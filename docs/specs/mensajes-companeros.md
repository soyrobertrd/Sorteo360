# Mensajes entre compañeros en la fiesta

Estado: API construida el 2026-12-19 (`peer-messages` en `events-service`); especificado el 2026-12-18. Pedido por el usuario como módulo nuevo para
fiestas y eventos corporativos donde los asistentes pueden dejar dedicatorias o mensajes a otros
compañeros.

## Decisiones

- **Tabla propia (`events.peer_message`), no `events.modality_state`.** `modality_state` guarda un
  único JSONB por `(kind, key)` pensado para estado de una dinámica en memoria (`PersistentModality`).
  Un buzón con envíos concurrentes de cientos de asistentes, moderación por mensaje y consultas por
  destinatario necesita filas independientes e índices propios.
- **Interruptor en dos niveles (cuenta + evento).** Interruptor global/de cuenta en
  `events.feature_switch` (`evento.peer-messages`, **apagado por omisión**) más configuración por
  evento.
- **Moderado por defecto en proyector.** El modo predeterminado cuando se activa en un evento es
  `moderated_wall` para evitar contenido inapropiado en pantalla grande.
- **Sin exposición de PII.** Las respuestas públicas y del proyector solo devuelven nombre visible y
  área/empresa opcional; nunca correos, teléfonos ni cédulas.

---

## Modelo de datos

### 1. Interruptor de cuenta/global

En `FeatureSwitchSetting` (`events.feature_switch`):

- Nueva clave: `PeerMessagesKey = "evento.peer-messages"` (nace apagada: solo una fila con
  `enabled = true` la enciende para la cuenta o globalmente).

### 2. Configuración por evento (`events.peer_message_config`)

Una fila por evento (o creada al habilitar el módulo):

| Columna | Tipo | Defecto | Notas |
| --- | --- | --- | --- |
| `event_id` | `uuid` PK, FK -> `events.event` | — | |
| `account_id` | `uuid` NOT NULL | — | Aislamiento multi-tenant (`HasQueryFilter`) |
| `enabled` | `boolean` NOT NULL | `false` | Interruptor del evento |
| `visibility_mode` | `varchar(24)` NOT NULL | `'moderated_wall'` | `'public_wall'` \| `'moderated_wall'` \| `'private_only'` |
| `allow_anonymous` | `boolean` NOT NULL | `false` | Si el remitente puede ocultar su nombre en la fiesta |
| `max_messages_per_sender` | `integer` NOT NULL | `5` | Límite anti-abuso por evento (`1..50`) |
| `cooldown_seconds` | `integer` NOT NULL | `30` | Tiempo mínimo entre envíos del mismo remitente (`0..600`) |
| `max_length` | `integer` NOT NULL | `280` | Máximo de caracteres por mensaje (`40..500`) |
| `updated_at` | `timestamptz` NOT NULL | — | |
| `updated_by_id` | `uuid` NOT NULL | — | |

Check constraint `ck_peer_message_config_mode`:
`visibility_mode IN ('public_wall', 'moderated_wall', 'private_only')`.

### 3. Mensajes (`events.peer_message`)

| Columna | Tipo | Notas |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `account_id` | `uuid` NOT NULL | Aislamiento multi-tenant (`HasQueryFilter`) |
| `event_id` | `uuid` NOT NULL, FK -> `events.event` | |
| `sender_participant_id` | `uuid` NOT NULL, FK -> `events.raffle_participant` | Quien envía |
| `recipient_participant_id` | `uuid` NOT NULL, FK -> `events.raffle_participant` | Compañero destinatario |
| `body` | `varchar(500)` NOT NULL | Texto plano validado (sin HTML) |
| `is_anonymous` | `boolean` NOT NULL | Solo permitido si `config.allow_anonymous = true` |
| `visibility` | `varchar(16)` NOT NULL | `'public'` \| `'private'` (`ck_peer_message_visibility`) |
| `status` | `varchar(16)` NOT NULL | `'pending'` \| `'approved'` \| `'rejected'` (`ck_peer_message_status`) |
| `moderated_by_id` | `uuid` nullable | Usuario de consola que aprobó/rechazó |
| `moderated_at` | `timestamptz` nullable | |
| `created_at` | `timestamptz` NOT NULL | |

Índices:

- `ix_peer_message_wall` en `(event_id, visibility, status, created_at DESC)`
- `ix_peer_message_recipient` en `(event_id, recipient_participant_id, status, created_at DESC)`
- `ix_peer_message_sender_rate` en `(event_id, sender_participant_id, created_at DESC)`

---

## Reglas de privacidad, moderación y anti-abuso

1. **Estado inicial (`status`) al crear un mensaje:**
   - Si `visibility = 'private'`: nace `'approved'` (solo visible para el destinatario en su pase; si
     `config.visibility_mode = 'public_wall'`, igual no sale en proyector).
   - Si `config.visibility_mode = 'private_only'`: el servidor fuerza `visibility = 'private'` (o
     rechaza `'public'` con `409 PEER_MESSAGE_PUBLIC_DISABLED`).
   - Si `visibility = 'public'` y `config.visibility_mode = 'moderated_wall'`: nace `'pending'` hasta
     que un moderador lo apruebe.
   - Si `visibility = 'public'` y `config.visibility_mode = 'public_wall'`: nace `'approved'`
     directamente.
2. **Anti-abuso:**
   - No se puede enviar un mensaje a uno mismo (`sender == recipient` -> `400 PEER_MESSAGE_SELF_NOT_ALLOWED`).
   - El destinatario debe pertenecer al mismo `event_id` (`404 PEER_MESSAGE_RECIPIENT_NOT_FOUND`).
   - Límite total por remitente en el evento: si `count(sender) >= max_messages_per_sender` ->
     `429 PEER_MESSAGE_LIMIT_REACHED`.
   - Enfriamiento: si el último envío del remitente fue hace menos de `cooldown_seconds` ->
     `429 PEER_MESSAGE_COOLDOWN` (con `retryAfterSeconds`).
   - Si `isAnonymous = true` y `!config.allow_anonymous` -> `400 PEER_MESSAGE_ANONYMOUS_DISABLED`.
   - Sanitización: rechazar o limpiar etiquetas HTML/scripts y espacios vacíos; validar longitud
     `1..config.max_length`.

---

## API

### Rutas públicas del pase del asistente

Autenticadas con el `qrCode` (o token de pase) del participante en el evento (header
`X-Participant-Code` o query/parámetro de pase, resuelto contra `raffle_participant.qr_code` dentro
de `eventId`). Si el interruptor de cuenta o del evento está apagado -> `404` / `409 PEER_MESSAGES_DISABLED`.

- `GET /v1/public/events/{eventId}/peer-messages/peers?q=...`: busca compañeros del padrón del
  evento (mínimo 2 caracteres). Devuelve máximo 20 resultados con `{ id, fullName, area }` (`area` =
  `department ?? company`, sin correo ni teléfono).
- `POST /v1/public/events/{eventId}/peer-messages`: cuerpo `{ recipientParticipantId, body,
  visibility ("public" | "private"), isAnonymous }`. Responde `201` con `{ id, status, visibility,
  createdAt }`.
- `GET /v1/public/events/{eventId}/peer-messages/inbox`: devuelve los mensajes dirigidos al
  participante dueño del pase (`visibility = 'private'` o `status = 'approved'`), con `senderName`
  (o `"Anónimo"` si `is_anonymous = true`).
- `GET /v1/public/events/{eventId}/peer-messages/wall`: si el evento permite muro (`public_wall` o
  `moderated_wall`), devuelve los últimos mensajes con `visibility = 'public' AND status = 'approved'`.

### Rutas de consola y proyector

- `GET /v1/events/{eventId}/peer-messages/config` (`events:write` o `raffles:write`): lee la
  configuración del evento.
- `PUT /v1/events/{eventId}/peer-messages/config` (`events:write`): actualiza interruptor,
  `visibilityMode`, `allowAnonymous`, `maxMessagesPerSender`, `cooldownSeconds`, `maxLength`.
- `GET /v1/events/{eventId}/peer-messages?status=pending&page=1&pageSize=30` (`raffles:write`):
  bandeja de moderación.
- `POST /v1/events/{eventId}/peer-messages/{messageId}/moderate` (`raffles:write`): cuerpo
  `{ decision: "approve" | "reject" }`.
- `GET /v1/events/{eventId}/peer-messages/wall` (`raffles:draw` o `raffles:write`): feed del
  **Proyector** con los mensajes públicos aprobados más recientes (`since` opcional para polling).

---

## UI prevista

1. **Pase del asistente (en la fiesta):**
   - Sección «Dejar mensaje a un compañero»: buscador rápido de compañero, caja de texto con
     contador (`0/280`), selector Público (muro/proyector) / Privado (solo su pase) según config del
     evento, y opción de envío anónimo si está habilitada.
   - Sección «Mensajes para ti»: tarjetas con los mensajes recibidos.
2. **Proyector de la fiesta:**
   - Pestaña o bloque opcional en la vista de proyector que rota las dedicatorias aprobadas
     (`"Para: Ana López — ¡Gracias por un gran año! — De: Carlos"`), respetando el branding del
     evento.
3. **Consola del organizador:**
   - Interruptor del evento y selector de modo (`public_wall` / `moderated_wall` / `private_only`).
   - Cola de moderación con botones de un clic (`Aprobar` / `Rechazar`).

---

## Orden de construcción

1. Interruptor `FeatureSwitchSetting.PeerMessagesKey` + migración EF (`peer_message_config`,
   `peer_message`).
2. Servicio de dominio + endpoints públicos y de consola/proyector + pruebas de integración (límites,
   moderación, privacidad de mensajes privados y aislamiento por evento/cuenta).
3. UI en pase del asistente, consola de moderación y vista de proyector.
