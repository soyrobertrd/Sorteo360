# Sorteo / Revelación de Ganadores Preseleccionados con Foto

Estado: Especificación propuesta (2026-12-22). Módulo nuevo en `events-service` para ceremonias y
premiaciones corporativas donde el ganador ya fue definido previamente y el proyector realiza una
**revelación escénica con fotografía**.

## 1. Alcance y diferencia explícita frente a sorteos aleatorios

- **Modo ceremonial (`mode = "preselected"`):** este módulo **no** ejecuta un sorteo aleatorio ni usa
  el motor RNG (`csprng` / semilla / hash de verificación).
- **No altera ni suplanta el acta notarial:** los ganadores preseleccionados **no** se escriben en
  las tablas de sorteos aleatorios (`raffle_draw` / acta notarial) ni modifican los totales, hashes
  o certificados de sorteos verificables.
- **Etiquetado obligatorio en UI y proyector:** toda pantalla de administración, feed de revelación
  y vista de proyector debe mostrar de forma visible y persistente la etiqueta **«Ganadores
  preseleccionados»** (y no «Sorteo verificado» ni sellos notariales).
- **Tabla independiente:** se persiste en `events.preselected_winner` (no en `events.modality_state`),
  para permitir ordenamiento, carga de fotos, auditoría y revelación individual sin conflictos de
  concurrencia.

---

## 2. Modelo de datos (`events-service`)

### Tabla `events.preselected_winner`

| Columna | Tipo | Defecto | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` PK | — | Identificador único |
| `account_id` | `uuid` NOT NULL | — | Aislamiento multi-tenant (`HasQueryFilter` fail-closed) |
| `event_id` | `uuid` NOT NULL, FK -> `events.event` | — | Evento al que pertenece la revelación |
| `prize_title` | `varchar(160)` NOT NULL | — | Premio o categoría (ej. «Premio a la Excelencia») |
| `winner_name` | `varchar(160)` NOT NULL | — | Nombre visible del ganador |
| `subtitle_or_company` | `varchar(160)` nullable | `null` | Cargo, área, sucursal o empresa |
| `message` | `varchar(400)` nullable | `null` | Dedicatoria o motivo breve en texto plano (sin HTML) |
| `photo_storage_key` | `varchar(260)` nullable | `null` | Referencia segura relativa al volumen `events-files` (ej. `preselected/{accountId}/{eventId}/{id}.webp`) |
| `photo_content_type` | `varchar(64)` nullable | `null` | `image/jpeg` \| `image/png` \| `image/webp` |
| `photo_url` | `varchar(500)` nullable | `null` | Opcional solo si es URL HTTPS externa validada (o derivada al endpoint interno de lectura) |
| `display_order` | `integer` NOT NULL | `0` | Orden de revelación en el escenario (`>= 0`) |
| `revealed_at` | `timestamptz` nullable | `null` | `null` = pendiente de revelar; con fecha = ya revelado |
| `revealed_by_id` | `uuid` nullable | `null` | Usuario de consola que disparó la revelación |
| `created_at` | `timestamptz` NOT NULL | — | |
| `created_by_id` | `uuid` NOT NULL | — | |
| `updated_at` | `timestamptz` NOT NULL | — | |

### Restricciones, índices y convenciones EF Core

- **Migración sin `xmin`:** no declarar tokens de concurrencia basados en la columna de sistema
  `xmin` en la migración ni en el mapeo EF Core.
- **Aislamiento multi-tenant fail-closed:** `HasQueryFilter` en `account_id == _tenantContext.AccountId`
  (si no hay contexto de cuenta válido, devuelve 0 filas — nunca abre acceso cruzado).
- **Check constraints:**
  - `ck_preselected_winner_display_order`: `display_order >= 0`
  - `ck_preselected_winner_photo_ct`: `photo_content_type IS NULL OR photo_content_type IN ('image/jpeg', 'image/png', 'image/webp')`
- **Índices:**
  - `ix_preselected_winner_event_order` en `(event_id, display_order, created_at)`
  - `ix_preselected_winner_account_event` en `(account_id, event_id)`

---

## 3. Validación de fotografía

1. **Tipos MIME permitidos:** únicamente `image/jpeg`, `image/png` y `image/webp`.
2. **Validación de contenido (magic bytes):** además de revisar `Content-Type` y extensión, validar
   la firma binaria del archivo en servidor para rechazar archivos disfrazados (ej. SVG o HTML
   renombrados a `.png`).
3. **Prohibiciones explícitas:**
   - Rechazar `image/svg+xml` / `.svg` y cualquier archivo ejecutable o con script.
   - Rechazar URLs con esquema `javascript:`, `data:`, `vbscript:` o `http:` inseguro; solo se
     admite subida al volumen `events-files` o URL `https://` válida si se habilita referencia externa.
4. **Tamaño máximo:** **2 MB** (`2_097_152` bytes). Superar el límite responde
   `413 PRESELECTED_PHOTO_TOO_LARGE` (o `400`).
5. **Almacenamiento seguro en `events-files`:**
   - Ruta normalizada bajo `preselected/{accountId}/{eventId}/{winnerId}.{ext}` usando el `id`
     generado por servidor (nunca usar el nombre de archivo enviado por el cliente para evitar
     *path traversal*).
   - Al reemplazar o eliminar el ganador, borrar el archivo anterior en `events-files` de forma
     segura (si existe).
6. **Cabeceras de lectura:** al servir la foto, devolver `Content-Type` verificado y
   `X-Content-Type-Options: nosniff`.

---

## 4. Endpoints propuestos

Todas las rutas administrativas requieren autenticación y política **`RafflesWrite`** (con
verificación de `account_id` sobre el `eventId`).

### CRUD y administración (`RafflesWrite`)

- `GET /v1/events/{eventId}/preselected-winners`
  Lista todos los registros del evento ordenados por `display_order ASC, created_at ASC`. Incluye
  `mode: "preselected"`, `photoUrl` (ruta segura de lectura o `null`) y `revealedAt`.
- `POST /v1/events/{eventId}/preselected-winners`
  Crea un ganador preseleccionado. Cuerpo: `{ prizeTitle, winnerName, subtitleOrCompany?, message?,
  displayOrder?, photoUrl? }`. Responde `201 Created`.
- `PUT /v1/events/{eventId}/preselected-winners/{winnerId}`
  Actualiza campos editables y `displayOrder`. Responde `200 OK`.
- `DELETE /v1/events/{eventId}/preselected-winners/{winnerId}`
  Elimina el registro y su archivo asociado en `events-files`. Responde `204 No Content`.

### Fotografía (`events-files`)

- `POST /v1/events/{eventId}/preselected-winners/{winnerId}/photo` (`RafflesWrite`,
  `multipart/form-data`, campo `file`)
  Valida tipo MIME, magic bytes y tamaño (<= 2 MB). Guarda en `events-files` y actualiza
  `photo_storage_key` y `photo_content_type`. Responde `200 OK` con `{ photoUrl, contentType }`.
- `GET /v1/events/{eventId}/preselected-winners/{winnerId}/photo`
  Sirve la imagen desde `events-files` con `X-Content-Type-Options: nosniff` y `Cache-Control`
  adecuado. Valida pertenencia a `eventId` (y `account_id` en rutas autenticadas; o clave de
  evento/proyector si se expone en pantalla).

### Revelación / feed de proyector

- `POST /v1/events/{eventId}/preselected-winners/{winnerId}/reveal` (`RafflesWrite`)
  Marca `revealed_at = UtcNow` y `revealed_by_id = currentUserId` (idempotente si ya estaba
  revelado). Responde `200 OK` con `{ id, revealedAt, mode: "preselected" }`.
- `GET /v1/events/{eventId}/preselected-winners/feed`
  Devuelve el feed ordenado para la consola/proyector con `mode: "preselected"`,
  `label: "Ganadores preseleccionados"`, y la lista de ganadores (filtrable con
  `?revealedOnly=true` para mostrar en pantalla solo los ya revelados).

### Códigos de error sugeridos

| HTTP | Código | Causa |
| --- | --- | --- |
| `400` | `PRESELECTED_INVALID_PHOTO_TYPE` | Tipo MIME o magic bytes no permitidos (incluye SVG) |
| `400` | `PRESELECTED_INVALID_PHOTO_URL` | URL no válida o esquema prohibido (`javascript:`, `data:`, etc.) |
| `413` | `PRESELECTED_PHOTO_TOO_LARGE` | Archivo supera 2 MB |
| `404` | `PRESELECTED_WINNER_NOT_FOUND` | No existe en el evento/cuenta actual |
| `403` | — | Usuario sin permiso `RafflesWrite` |

---

## 5. Pruebas requeridas

1. **Aislamiento multi-tenant:** una cuenta no puede leer, editar, borrar, subir foto ni revelar un
   `preselected_winner` de otra cuenta (`HasQueryFilter` fail-closed).
2. **Separación de sorteos aleatorios:** crear/revelar ganadores preseleccionados no crea filas en
   tablas de sorteo RNG ni altera actas notariales; el feed siempre expone `mode = "preselected"`.
3. **CRUD y ordenamiento:** alta, edición, listado ordenado por `display_order` y borrado.
4. **Validación de foto:**
   - Acepta JPEG, PNG y WEBP <= 2 MB.
   - Rechaza archivo > 2 MB (`413`).
   - Rechaza SVG y archivo HTML/script renombrado a `.png` (`400`).
   - Rechaza URL `javascript:...` y `data:...` (`400`).
   - Sirve foto con `X-Content-Type-Options: nosniff` y borra el archivo al eliminar el registro.
5. **Revelación:** `reveal` establece `revealed_at` de forma idempotente; `feed?revealedOnly=true`
   omite los no revelados.
6. **Autorización:** endpoints de escritura y `reveal` devuelven `403` sin `RafflesWrite`.
