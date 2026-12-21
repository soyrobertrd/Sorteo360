# Guía de Ingesta, Webhooks en Tiempo Real, Cola Durable y Conectores (>10,000 usuarios)

Documentación de arquitectura, contratos HTTP, seguridad y operación para incorporar participantes, colaboradores y asistencias en **Sorteo360** (`events-service`).

---

## 1. Orden de preferencia recomendado

1. **Sistema propio de registro y puertas de Sorteo360 (ideal, cero integraciones):**
   - Portal de registro público/privado (`convocatorias-service` + `/inscripcion/:eventId`) y escáner de puerta (`/v1/events/{eventId}/door/check-in`).
   - La app de puerta incluye cola offline resiliente ([colaCheckin.ts](../frontend/src/features/sorteo/colaCheckin.ts)) que asigna un `Idempotency-Key` único por lectura, reintenta fallos de red / `408` / `429` / `5xx` hasta 5 veces y registra los rechazos definitivos con su motivo.
2. **Webhook Push en tiempo real (`<20 ms`, plan B principal):**
   - El sistema de check-in o ERP del cliente empuja cada registro o entrada a `POST /v1/events/{eventId}/raffle/webhooks/ingest`.
   - Responde **`202 Accepted`** en `<20 ms`, procesa en segundo plano mediante PostgreSQL (`checkin_ingest_queue`), reintenta automáticamente ante fallos transitorios y audita cualquier error en `ingest_error_log`.
3. **Conector Pull "estilo Postman" en backend (plan C para terceros sin webhooks):**
   - Configurado en el Admin (`ConexionesCard`), ejecutado **siempre desde el servidor** (`ConnectorHttp`) con protección anti-SSRF, compresión `gzip`/`br`, soporte >5 MB (hasta 25 MB), paginación automática (`nextPagePath`) e importación en lotes de 1,000 personas.

---

## 2. Webhook Push asíncrono (`<20 ms`, `202 Accepted`)

### Endpoint
`POST /v1/events/{eventId}/raffle/webhooks/ingest`

### Cabeceras
| Cabecera | Requerida | Descripción |
| :--- | :---: | :--- |
| `X-Api-Key` | Sí | Clave de cuenta (`s360_<prefix>_<secret>`) creada en **Mi Cuenta → Claves de API** (`ADR-0038`). |
| `X-Webhook-Signature` | Sí con clave de cuenta; opcional con la clave propia del evento (si viene, se firma con esa clave y se valida igual) | `t=<unix_epoch>,v1=<HMAC-SHA256-hex de "{t}.{rawBody}">`. Tolerancia: ±5 minutos. |

Una firma válida sirve **una sola vez** por evento: repetir el mismo encabezado `X-Webhook-Signature` (también un reintento) responde 401. Firma de nuevo cada intento, con un `t` actual.

La respuesta de importación trae `weakQrCodes`: cuántos `qrCode` enviados eran cortos (menos de 8 caracteres), repetitivos o solo dígitos (12 o menos). El código del pase es una credencial: omite `qrCode` y el servidor genera uno aleatorio, o envía uno largo y aleatorio.
| `Idempotency-Key` | Recomendada | Clave única del evento origen (ej. UUID del escaneo o `checkin-{id}`). TTL: 48 h. |
| `Content-Type` | Sí | `application/json` (máx. 1 MB por petición). |

### Operaciones soportadas (`operation`)

1. **`upsert_check_in` (recomendada para check-in en tiempo real):** crea o actualiza al participante y registra su asistencia en un solo paso (preservando la puerta y la hora del primer check-in).
```json
{
  "operation": "upsert_check_in",
  "checkedIn": true,
  "doorName": "Puerta VIP",
  "participant": {
    "fullName": "Carla Méndez",
    "email": "carla.mendez@cliente.do",
    "employeeCode": "EMP-701",
    "department": "Operaciones",
    "location": "Santo Domingo",
    "qrCode": "QR-701"
  }
}
```

2. **`check_in`:** marca asistencia de un participante ya existente (`code`, `qrCode`, `email` o `employeeCode`). Si no existe, el worker registra el error `REGISTRATION_NOT_FOUND` en `ingest_error_log` (`stage: check_in`) y envía el ítem a `dead_letter` para poder reintentarlo luego.
```json
{
  "operation": "check_in",
  "code": "EMP-701",
  "checkedIn": true,
  "doorName": "Entrada Principal"
}
```

3. **`registration`:** inserta o actualiza uno o varios participantes (lote JSON).
```json
{
  "operation": "registration",
  "participants": [
    { "fullName": "Ana Pérez", "email": "ana@cliente.do", "employeeCode": "EMP-101" }
  ]
}
```

### Respuestas
- **`202 Accepted`**: `{ "queueId": "...", "status": "pending", "operation": "upsert_check_in" }`.
  - Si se repite la misma `Idempotency-Key` con el mismo cuerpo: devuelve **`202 Accepted`** con el mismo `queueId` y la cabecera `X-Idempotent-Replay: true` (no encola duplicados).
- **`409 Conflict` (`IDEMPOTENCY_KEY_CONFLICT`)**: misma `Idempotency-Key` enviada con un cuerpo distinto.
- **`401 Unauthorized` (`WEBHOOK_UNAUTHORIZED`)**: clave inválida, firma HMAC incorrecta o fuera de la ventana de 5 min.
- **`413 Payload Too Large`**: cuerpo > 1 MB.

### Ejemplo de firma HMAC-SHA256 (Node.js / TypeScript)
```ts
import crypto from 'node:crypto'

const body = JSON.stringify({
  operation: 'upsert_check_in',
  checkedIn: true,
  doorName: 'Puerta Norte',
  participant: { fullName: 'Ana Pérez', employeeCode: 'EMP-101', email: 'ana@cliente.do' },
})
const t = Math.floor(Date.now() / 1000)
const v1 = crypto.createHmac('sha256', SIGNING_SECRET).update(`${t}.${body}`).digest('hex')

await fetch(`${BASE_URL}/v1/events/${EVENT_ID}/raffle/webhooks/ingest`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Api-Key': API_KEY,
    'X-Webhook-Signature': `t=${t},v1=${v1}`,
    'Idempotency-Key': `checkin-emp-101-${EVENT_ID}`,
  },
  body,
})
```

---

## 3. Cola Durable, Reintentos Automáticos y Registro Unificado de Errores

### Flujo de procesamiento (`CheckInQueueWorker`)
- Consume `events.checkin_ingest_queue` cada **1 segundo** en lotes de 50 ítems usando `SELECT ... FOR UPDATE SKIP LOCKED` (seguro para múltiples réplicas).
- **Errores transitorios** (timeout de BD, indisponibilidad temporal): reintento automático con backoff exponencial:
  - Intento 1: `5 s` → Intento 2: `15 s` → Intento 3: `45 s` → Intento 4: `2 min` → Intento 5: `5 min`.
- **Errores definitivos o intentos agotados**: el ítem pasa a `dead_letter` y se crea un registro en `events.ingest_error_log`.
- **Purga automática**: cada hora elimina filas expiradas de `events.idempotency_key`.

### Registro Unificado de Errores (`events.ingest_error_log`)
Centraliza fallos con su motivo exacto y **sin exponer PII crudo** (`identifierMasked`: `ju***@empresa.do`, `EMP***5678`) en las tres etapas:
- **`registration`**: filas rechazadas al registrar (sin email ni ID, boletos inválidos, tope del plan).
- **`check_in`**: código no encontrado (`REGISTRATION_NOT_FOUND`), JSON inválido o fallos tras agotar reintentos.
- **`raffle_enrollment`**: fallos al pasar invitados confirmados de `convocatorias-service` al padrón del sorteo (`participants/from-invitation`), por ejemplo por límite de participantes del plan.

### Endpoints de monitoreo y reintento (`raffles:write`)
| Método y Ruta | Propósito |
| :--- | :--- |
| `GET /v1/events/{eventId}/raffle/ingest-queue/summary` | Conteos en vivo (`pending`, `processing`, `completed`, `deadLetter`). |
| `POST /v1/events/{eventId}/raffle/ingest-queue/retry` | Reencola ítems en `dead_letter` (opcional `{ "queueItemId": "..." }`; vacío reencola todos). |
| `GET /v1/events/{eventId}/raffle/ingest-errors?page=1&pageSize=20&stage=&resolved=` | Lista paginada de errores filtrable por `stage` (`registration`, `check_in`, `raffle_enrollment`) y `resolved` (`true`/`false`). |
| `POST /v1/events/{eventId}/raffle/ingest-errors/{errorId}/resolve` | Marca un error como revisado/resuelto (`204 No Content`). |

---

## 4. Escala >10,000 usuarios y Conector Pull "estilo Postman"

### Paginación y protección de PII en el Admin
- **`GET /v1/events/{eventId}/raffle/participants/paged?page=1&pageSize=50&search=&checkedIn=&maskPii=true`**:
  - Filtra y pagina directamente en PostgreSQL (`EF.Functions.ILike`, máx. 100 filas por página) para escalar sin cargar 25,000 filas en memoria.
  - `maskPii=true` enmascara correo (`ro***@empresa.do`) y teléfono (`***1234`).
- **`POST /v1/events/{eventId}/raffle/participants/import`**:
  - Devuelve solo conteos y rechazos (`participants: []`), eliminando respuestas >5 MB y exposición innecesaria de PII.

### Conector Pull (`PUT /v1/events/{eventId}/connectors/{kind}`)
Ejecutado **siempre en backend** (`ConnectorHttp` + `ConnectorService`):
- **Compresión y tamaño**: `AutomaticDecompression` (`gzip`, `br`, `deflate`) y tope de **25 MB** por respuesta.
- **Paginación automática**: al configurar `mapping.nextPagePath` (ej. `pagination.next_url`), sigue hasta **50 páginas** validando que cada URL sea `https://` y pertenezca al **mismo host** (evita fugas de credenciales entre dominios).
- **Importación por lotes**: procesa e inserta en bloques de **1,000 participantes** por transacción.
- **Opciones estilo Postman**:
  - Métodos `GET` o `POST` (body JSON hasta 64 KB).
  - Autenticación: `none` (con aviso explícito en UI), `api_key` (header), `api_key_query` (query param), `bearer` y `basic`. Secretos cifrados con AES-GCM (`Connectors__SecretKey`) y nunca devueltos al navegador.
  - Cabeceras personalizadas (`mapping.customHeaders`, máx. 20) bloqueando cabeceras peligrosas (`Host`, `Content-Length`, `Transfer-Encoding`, `Connection`, `Cookie`, `X-Forwarded-*`, `X-Real-IP`).
  - Mapeo extendido: `name`, `email`, `id`, `department`, `location`, `company`, `checkedIn`, `qrCode`, `phone`.
- **Defensa SSRF**: solo `https://`, sin redirecciones (`AllowAutoRedirect = false`) y verificación de IP pública post-DNS en `ConnectCallback` (bloquea `10/8`, `172.16/12`, `192.168/16`, `169.254/16`, loopback, CGNAT y link-local).
