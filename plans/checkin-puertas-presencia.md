# Plan: Sorteo360 para cualquier evento (después de Banreservas)

- **Anotado:** 2026-12-06, revisado dos veces ese día con las respuestas de Robert.
- **Estado al 2026-12-07:** bloques 0 a 11 construidos en `development` (sin commit). Lo que quedó
  distinto del plan o fuera:
  - **Bloque 6:** consulta por código (`lookup`) y lista por enlace (`roster_url`, a mano o cada
    15–1440 min) con prueba de conexión y mapeo de campos. El webhook de entrada acepta `doorName`.
    Las credenciales se cifran con `Connectors__SecretKey` (nueva en `.env.prod`; sin ella no se
    guardan secretos). La demo (`mock`) no llama a sistemas externos.
  - **Bloque 11:** sin rol nuevo `vendors:write`: el organizador usa `raffles:write` y la puerta
    `check-in:write`, para no tocar el realm de producción. Sin correo automático del enlace (se
    copia desde la tarjeta), sin foto del personal, sin cambio de franjas por persona en la
    pantalla (el modelo lo admite) y sin horas trabajadas por persona. Credenciales: página para
    imprimir o guardar PDF con QR `V-…`, desde la tarjeta y desde el portal. En la puerta, un ID
    que no está en el padrón se busca entre proveedores. Retención: 90 días tras `EndDate`.
  - Faltan pruebas de integración con base de datos de conectores y proveedores (Docker apagado).
- **Objetivo:** que lo construido para la fiesta de Banreservas sirva a otros clientes con eventos
  parecidos.

## Decisiones tomadas

| Tema | Decisión |
| --- | --- |
| Clientes y datos | Cada cliente es una cuenta y **solo ve sus datos y sus sorteos**. Robert (`platform-admin`) crea la cuenta y el primer usuario **con contraseña temporal**, y puede entrar en la cuenta de un cliente para crearle un evento y sus sorteos. |
| Evento y sorteos | El evento es dueño de las **personas, sesiones (conferencias), inscripciones, puertas y entradas**, y tiene N sorteos. Cada sorteo elige **quiénes participan**: asistencia general del evento, inscritos o presentes en ciertas sesiones, o los que entraron por ciertas puertas. Una persona participa en todos los sorteos cuya regla cumple. Las sesiones simultáneas no admiten la misma persona. "Un premio por persona en todo el evento" viene encendido y se puede apagar. Ver bloque 8. |
| Diseño de la pantalla | Se elige **al crear el sorteo** y se guarda en él: formato, colores, tipografía, marco, adornos y qué datos del ganador se muestran. No en el navegador. |
| Tipografía | Cada cliente sube las suyas. |
| Formatos de pantalla | Cada sorteo elige **uno de 10 formatos**: los 4 actuales (ruleta, nombres pasando, tablero clásico, libreta) y los **6 nuevos** del bloque 10. |
| Qué muestra toda pantalla | **Todas** muestran al ganador con nombre, ID (completo o los últimos 4), empresa, departamento o ubicación, y el premio. La pantalla del premio también. |
| Cierre con ganadores sin confirmar | Se puede cerrar **solo si todo premio tiene un ganador asignado** (sorteado o entregado). Un sin confirmar cuenta como asignado; uno descartado devuelve su premio, que hay que volver a sortear. |
| Informe de resultados | Quien ganó sin estar presente aparece en el Excel con su nota, haya quedado sin confirmar o descartado. |
| Cédula | Es un **ID como cualquier otro**. Lo da el cliente en el padrón o la persona al registrarse. |
| Integración con sistemas del cliente | Se prepara todo: webhook entrante, consulta a su API y padrón por URL. Todo configurable sin programar. |
| Puertas | Un modo del `/scanner` existente. Cada puerta es de la entrada general o de una sesión. En una fiesta, todas las puertas son de la entrada general, con acceso simultáneo: se entra por cualquiera y cuenta la primera entrada. |
| Tipos de evento | El modelo sirve para cualquier evento; el congreso es solo un ejemplo. Al crear el evento se elige un tipo que deja todo preconfigurado y se puede cambiar (ver bloque 8). |
| Proveedores | Módulo aparte: se registran en un portal, el organizador los aprueba, reciben credencial con QR y entran y salen por las puertas permitidas, en su horario. Nunca participan en sorteos. Ver bloque 11. |
| Landing | Público y general. Solo **"Solicitar una demo"**, con una descripción de todas las funciones. Sin registro propio. |
| Control remoto | El móvil del presentador **sortea**. El premio se ve en una **pantalla aparte**, y los ganadores en la de siempre. |

## Lo que ya existe (punto de partida)

**Cuentas, eventos y sorteos**

- Cada evento tiene `AccountId`, y la cuenta sale del token (`CurrentAccountAccessor`). Hay
  pruebas de aislamiento entre cuentas (`EventChildTenantIsolationTests`).
- Hay **un sorteo por evento** (`/v1/events/{eventId}/raffle`).
- La vinculación existe, pero es **opcional**: un sorteo tiene `LinkedEventId` y
  `GroupEventId => LinkedEventId ?? EventId`.
- `createAccountUser` crea usuarios dentro de la cuenta propia. `platform-admin` no puede crear la
  cuenta de un cliente: solo existe el `signup` público.

**Pantalla**

- Los formatos actuales: ruleta, nombres pasando, tablero clásico y tablero libreta.
- El formato y los ajustes del tablero viven en `localStorage` (`sorteo360.formato.*`,
  `sorteo360.tablero.*`), con un `shortcut` anotado en `tablero.ts`.
- Lo que es de Banreservas está fijo en el código:
  - el marco `public/tablero-clasico/marco.png`;
  - `logo-banreservas.png`;
  - Basic Sans y el celeste en `index.css`;
  - `LETRAS_VERDE` y los adornos;
  - textos en `participantFile.ts`, `CargarParticipantesModal` y `EmpresaAnfitriona`.
- El proyector usa `BroadcastChannel`, que solo funciona en **el mismo navegador**. No hay tiempo
  real en el servidor.

**Check-in y presencia**

- El check-in del padrón está en events-service (`RaffleParticipant.CheckedIn`), sin puerta ni
  operador. La PWA `/scanner` habla con convocatorias, no con el padrón.
- La presencia vencida se anula (`code: 'absent'`) y el tiempo, de 30 a 120 s, vive en
  `localStorage`.
- La ronda tiene nombre (`ronda.name`), pero el tablero solo muestra el número.

**Landing**

- `/` redirige a `/app`, y el héroe pinta el `TableroGanadores` real.
- `CtaRegistro` ya sabe mostrar un `mailto:` a `contactEmail`.

## Orden propuesto

| # | Bloque | Tamaño | Backend |
| --- | --- | --- | --- |
| 8 | Clientes (alta, entrar en su cuenta) y evento con personas, sesiones, inscripciones y N sorteos con su regla de participación | XL | sí |
| 0 | Diseño de pantalla guardado en el sorteo; tipografías y marcos por cliente | M | sí |
| 1 | Nombre de la ronda en pantalla | S | no |
| 2 | Presencia hasta 5 min, guardada en el sorteo | S | 1 columna |
| 7 | Landing público | M | no |
| 3 | Ganadores sin confirmar, regla de cierre e informe | M | sí |
| 9 | Control remoto: móvil que sortea y pantalla del premio | L | sí |
| 10 | Seis formatos nuevos; los 10 muestran nombre, ID, detalle y premio | L | no (solo el enum) |
| 4 | Puertas con nombre | M | sí |
| 5 | La puerta: QR, código de barras, lector, ID o nombre | L | sí |
| 6 | Conectores con sistemas del cliente | L | sí |
| 11 | Registro y acceso de proveedores | L | sí |

**El bloque 8 se entrega en tres partes:**

- **8a:** clientes.
- **8b:** evento con N sorteos y los modos de participación sin sesiones (`event_roster`,
  `event_checked_in` y `doors`).
- **8c:** sesiones, inscripciones, formulario público y los modos `session_*`.

Con 8b ya funciona una fiesta con varios sorteos; 8c agrega el congreso.

**Por qué este orden:**

- **8 y 0 primero:** sin ellos no se le entrega a otro cliente.
- **1, 2 y 7:** son cortos.
- **3, 9 y 10:** son la experiencia en vivo. El 10 depende del 0, porque los formatos nuevos leen
  el mismo diseño guardado.
- **4, 5 y 6 al final:** el 6 depende del 5.

---

## Bloque 0: diseño de la pantalla, guardado en el sorteo

Se elige **al crear el sorteo**, en un paso "Pantalla" del asistente, y se puede editar mientras
no esté completado. La consola deja de leer `localStorage`.

**Modelo:**

- `Raffle.Display`, una columna `jsonb` con versión, validada en el dominio:
  - `format`: los actuales más los del bloque 10;
  - `colors`: fondo, letras, monto y acento. Por defecto, los de la marca de la cuenta;
  - `fontFamilyId`: una tipografía de la biblioteca de la cuenta, o la de la marca;
  - `frameFileId`: un marco opcional para el formato clásico;
  - `logoFileId`: si es nulo, el de la marca;
  - `decorations`: `none` o `christmas`, y más adelante otras temporadas;
  - `showPresenceOnScreen`, `title` y `subtitle`. Los dos últimos absorben `BoardTitle` y
    `BoardSubtitle`.
  - **`winnerFields`, qué se muestra del ganador** (en todos los formatos):
    - el nombre, siempre;
    - `idDisplay`: `full`, `last4` (por ejemplo "••••5678") o `none`;
    - `detailField`: `company`, `department`, `location` o `none`;
    - el premio (nombre y valor), siempre.
    - Por defecto: ID `last4` y `department`. Si el ganador no tiene departamento, cae a
      ubicación y después a empresa, como hoy (`winnerLocation || winnerDepartment ||
      winnerCompany`).
    - Una sola función, `datosDelGanador(draw, display)`, arma esas líneas. La usan todos los
      formatos, la pantalla del premio y el móvil, para que no se repita la regla en 10
      componentes.
- **Biblioteca de la cuenta:** `account_assets`, con tipo `font` o `frame`, nombre,
  `StoredFileId` y formato. Así una tipografía o un marco se sube una vez y se usa en todos los
  sorteos de la cuenta.

**API:**

- `GET`, `POST` y `DELETE /v1/account/assets`. Reglas de los archivos:
  - fuentes `.woff2`, `.woff`, `.otf` o `.ttf` de hasta 2 MB; se verifican los bytes mágicos, no
    solo la extensión;
  - marcos PNG o WebP de hasta 5 MB.
- **Servir los archivos:** desde el mismo origen, con `Content-Type` correcto y caché larga.
- **Aplicar las fuentes:** la pantalla inyecta un `@font-face` con la URL del archivo.

**UI:**

- **Paso "Pantalla" del asistente** de creación:
  - una vista previa en vivo, con el componente del formato elegido y datos de muestra;
  - selector de formato con miniaturas, colores, tipografía, marco y adornos.
- **Configuración → Marca → "Biblioteca":** subir tipografías y marcos.
- **"Ajustes de la pantalla" en la consola:** se quedan para corregir en el momento, pero guardan
  en el sorteo, no en `localStorage`.

**Migración de lo de Banreservas:**

- **Los archivos:** el marco, el logo y Basic Sans se suben como activos de **la cuenta de
  Banreservas**, y sus sorteos guardan ese diseño.
- **El código:** se quedan sin nada fijo del banco: `LETRAS_VERDE` y el celeste salen de
  `index.css`, y "Ej. Banreservas" pasa a ser "Ej. Tu empresa".

**Pruebas:**

- Unitarias de la validación de `Display` y de los archivos (extensión falsa, tamaño).
- Aislamiento: una cuenta no ve los activos de otra.
- Capturas de Playwright de cada formato con dos diseños distintos.

## Bloque 1: nombre de la ronda

**Regla:** si la ronda tiene nombre propio (distinto de "Ronda N"), se muestra ese nombre, por
ejemplo "Ronda final"; si no, "Ronda N".

**Tareas:**

- `tablero.ts`: agregar `rondaNombre` a `GrupoPremios` (desde `ronda.name`) y a `EstadoTablero`.
- `TableroConsola`: el `<option>` del grupo muestra el nombre.
- `TableroGanadores`, en los tres lugares:
  - la pastilla "RONDA 01", que crece con `useCabe`;
  - "Ronda No. 1";
  - "Ronda 1:" de la libreta.
- `SorteoEjecucionPage` y su proyector: el mismo criterio.

**Prueba:** unitaria de `agruparPremios`.

## Bloque 2: presencia hasta 5 minutos

- **Dónde vive el tiempo:** `Raffle.PresenceSeconds` (15–300, por defecto 60), con su migración,
  DTO, `types.ts`, el mock y el formulario donde se activa "Confirmar presencia en sala". Así deja
  de vivir en `localStorage`.
- **Tiempos que se ofrecen:** 0:30, 1:00, 1:30, 2:00, 3:00, 4:00 y 5:00.
- **Validación:** un 400 con `errors` en el backend y la misma regla en el mock.

## Bloque 3: ganadores sin confirmar

Al vencerse el tiempo **no se anula**: el ganador queda **sin confirmar**, con una nota, en una
lista aparte. Desde ahí, o tocando su nombre, se confirma o se descarta.

**Modelo:**

- `PrizeDraw.PresenceStatus`: `null`, `pending`, `confirmed` o `unconfirmed`.
- `PresenceNote`, `PresenceResolvedAt` y `PresenceResolvedById`.
- Migración, y los valores en `labels.ts`.

**API:**

- `POST .../prizes/{prizeId}/draw/presence` con `{ status, note? }`. Queda en la bitácora y
  responde 409 si el draw está anulado.
- "Descartar" usa el void existente (`code: 'absent'`) más la nota; el premio vuelve al grupo.

**Regla de cierre:**

- **Cuándo se puede cerrar:** cuando todos los premios tienen un draw vivo (`drawn` o `redeemed`,
  sin importar `PresenceStatus`).
- **Si queda algo sin sortear,** el cierre responde 409 con el código `PRIZES_WITHOUT_WINNER`.
  Pasa si quedan premios sin sortear o descartados sin volver a sortear.
- **El acta** lista a los ganadores sin confirmar con su marca y su nota.

**Informe de resultados (Excel y CSV):** quien ganó sin estar presente aparece con su nota.

- **Hoy no aparece:** `resultadosPorRonda` en `SorteoDetailPage.tsx` solo toma `liveDraw(p)`. Un
  ganador anulado por ausente desaparece del informe y en la fila queda el que salió después.
- **Dos columnas nuevas** en las hojas actuales:
  - **"Presencia":** Confirmado, Sin confirmar o "No aplica", si el sorteo no la pide;
  - **"Nota de presencia":** por ejemplo "No confirmó su presencia en 2:00 min.".
- **Una hoja más, "No se presentaron":** cada draw anulado con `code: 'absent'`, con premio, ronda,
  ID, nombre, hora en que ganó, nota y quién lo descartó. En el CSV van como filas con
  "Estado = Descartado (ausente)".
- **Fuente:** los draws anulados ya vienen en `PrizeResponse`. Si falta el `voidNote` en el DTO,
  se agrega.
- **Prueba:** unitaria de la función que arma las filas, con un confirmado, un sin confirmar y un
  descartado.

**Consola:**

- **Al vencerse el tiempo:** `PresenciaLote` y `SorteoEjecucionPage`, al llegar a 0, marcan
  `unconfirmed` en vez de anular.
- **Panel "Ganadores sin confirmar"**, en la consola del tablero y en la pestaña de ganadores:
  - muestra nombre, número, premio, nota y hora;
  - tiene los botones "Confirmar presente" y "Descartar", este con nota en `ConfirmDialog`;
  - el contador del panel sigue a la vista aunque el panel esté cerrado.
- **Desde el nombre:** en la lista de ganadores, el sin confirmar lleva una insignia; al tocarlo
  se abren las mismas dos acciones.
- **Pantalla del público:** no cambia.

**Pruebas:**

- Unitarias de las transiciones y de la regla de cierre.
- El mock, con la misma regla.
- Adaptar `sorteo-presencia-tablero.spec.ts`: 9 sin confirmar en vez de 9 anulados; se confirma
  uno, se descarta otro y se intenta cerrar.

## Bloque 4: puertas con nombre

**Modelo:**

- `event_doors`: id, eventId (el evento padre), `Name` (único por evento), `Active` y
  `SessionId`. Si `SessionId` es nulo, la puerta es de la entrada general; si no, es de esa
  sesión.
- `raffle_check_ins`, el historial de entradas:
  - participantId, doorId, `SessionId` (copiado de la puerta), `CheckedInById` y
    `CheckedInByName`;
  - `Method`: `qr`, `barcode`, `typed_id`, `name`, `manual`, `api` o `webhook`;
  - `At` y `UndoneAt`.
- El participante conserva `CheckedIn` y `CheckedInAt` para el bombo y gana `CheckedInDoorName` y
  `CheckedInByName`, para la tabla.

**API:**

- CRUD de puertas. Una puerta con entradas no se borra: se desactiva.
- El check-in recibe `doorId` y saca de quién es del token.
- `GET .../check-ins/summary` devuelve los totales por puerta y por operador.

**Rol:** endpoints de puerta con `AuthorizationPolicies.CheckInWrite`. El portero no necesita
`raffles:write`. Actualizar `docs/roles.md` y `roles-parity.sh`.

**UI:**

- Pestaña "Puertas" en el evento (bloque 8).
- Columnas "Puerta" y "Registró" en `ParticipantesTable`, con filtro.
- Totales por puerta.

## Bloque 5: la puerta

**Decisión:** un **modo "sorteo" dentro de `/scanner`**. Ya es PWA instalable, ya tiene cámara,
repetición protegida y cola sin red. El selector de evento muestra los sorteos con padrón; elegido
uno, la página habla con events-service en lugar de convocatorias.

1. **Elegir la puerta** al entrar. Se recuerda en el dispositivo y se puede cambiar.
2. **Identificar a la persona:**
   - **Cámara:** QR del gafete y códigos de barras (Code 128, Code 39, EAN, PDF417), con
     `BarcodeDetector` donde exista y la librería actual de `ScannerCamera` donde no.
   - **Lector físico USB o Bluetooth**, que escribe como teclado y termina en Enter: un campo
     siempre enfocado. Sirve en tableta y laptop.
   - **ID tecleado:** cédula, carné o código, todo es "ID".
   - **Nombre:** la lista de registrados con buscador, paginada desde el servidor, con
     "Registrar entrada" por fila. Muestra si ya entró, por qué puerta y a qué hora.
3. **Resultado grande:**
   - **verde:** entró;
   - **ámbar:** ya había entrado, con puerta, hora y operador;
   - **rojo:** no está en el padrón. Si hay un conector (bloque 6), se ofrece "Buscar en el
     sistema del cliente".
   - **Deshacer:** disponible unos segundos.

**Backend:**

- **El ID es `EmployeeCode`:** la columna "ID" del Excel y el campo del registro.
  - Normalizar al guardar y al buscar (sin guiones, espacios ni ceros de relleno), para que
    "001-1234567-8" y "00112345678" coincidan.
  - Índice por ID normalizado.
- **Búsqueda:** `GET .../participants/search?q=&checkedIn=&doorId=&page=`, con índice por nombre
  normalizado (sin tildes). No se baja el padrón entero a la tableta.
- **Coincidencia ambigua:** si un código coincide con dos personas, se devuelve la lista para que
  el operador elija. Nunca se registra a la primera.

**Pruebas:**

- Unitarias de la normalización y del lector por teclado.
- Playwright en modo mock: QR, ID, nombre, repetido y desconocido.

## Bloque 6: conectores con sistemas del cliente

No sabemos qué tendrá cada cliente, así que se ofrecen **tres formas**, todas configurables por
sorteo en una pantalla "Conexiones", sin programar:

| Forma | Sentido | Estado |
| --- | --- | --- |
| **Webhook entrante** | El sistema del cliente nos avisa de altas y entradas | Ya existe (`webhooks/participants` y `webhooks/check-in`). Falta aceptar `doorName` y registrar el `Method = webhook`. |
| **Consulta en vivo** | Si el ID no está en el padrón, preguntamos a su API | Nuevo |
| **Padrón por URL** | Traemos el padrón completo de una URL (JSON o CSV), a demanda o cada N minutos | Nuevo |

**Configuración común a las tres:**

- **Plantilla de URL:** `https://…/personas?id={id}`.
- **Autenticación:**
  - ninguna, API key en una cabecera, Bearer o Basic;
  - el secreto va cifrado como los de webhooks y nunca vuelve al navegador.
- **Mapeo de campos:** una ruta JSON por campo (`data.nombre`, `data.cedula`, etc.) o el nombre de
  la columna del CSV, con vista previa del resultado.
- **Botón "Probar conexión":** muestra la respuesta cruda y la persona ya mapeada.

**Ejecución:**

- `AddServiceClient` y Polly, con un timeout corto (3 s) en la puerta.
- Solo HTTPS, y con bloqueo de IPs privadas y `localhost`, para evitar SSRF. Esto es obligatorio
  porque la URL la escribe el cliente.

**Si falla:**

- La consulta en vivo muestra "No se pudo verificar" y deja registrar a mano con una nota.
- El padrón por URL conserva el último padrón bueno y avisa.

**Pruebas:**

- Integración contra un servidor falso: mapeo, autenticación, timeout y SSRF.
- Ejemplos listos en la documentación de la API (Scalar).


## Bloque 7: landing público

**Ruta:**

- `/` muestra `LandingPage` en todas las instalaciones.
- Quien ya tiene sesión ve "Ir a mi cuenta".
- Revisar `nginx.conf` y Caddy.

**Solo "Solicitar una demo":**

- `VITE_SIGNUP_ENABLED` se queda en `false`.
- **Fuera:** la sección de planes con precios (`PlanesSeccion` se queda en el árbol, sin usarse).
- **El botón:** abre un formulario corto (nombre, empresa, correo, teléfono, tipo de evento, fecha
  aproximada y cantidad de personas).
  - El formulario llega a Robert por notification-service.
  - Si no hay SMTP, cae al `mailto:` que `CtaRegistro` ya sabe armar.
- **"Entrar"** lleva a `/app`, para los clientes que ya tienen cuenta.

**Descripción de todas las funciones**, en secciones con una ilustración cada una:

- **Formatos de pantalla:** los cuatro actuales más los del bloque 10, cada uno con una miniatura
  ilustrada.
- **Diseño propio:** colores, tipografía, marco y logo del cliente.
- **Padrón:** Excel, CSV o TXT, API, webhook o enlace a su sistema.
- **Puerta:** puertas con nombre, QR, código de barras, lector, ID o cédula y búsqueda por nombre.
- **Presencia:** contador en pantalla y ganadores sin confirmar.
- **Tipos de evento:** fiestas, congresos con sesiones, ferias.
- **Proveedores:** portal de registro, aprobación, credencial con QR y control de entrada y salida.
- **Control remoto:** sortear desde el móvil y pantalla del premio aparte.
- **Reglas:** un premio por persona o por departamento, exclusiones y sorteos vinculados.
- **Cierre:** acta en PDF, certificados, entrega con firma e informe en Excel.
- **Operación:** funciona en la red del salón sin internet.

**Sin capturas de la app.** Se quitan `TableroGanadores`, `TABLERO_MUESTRA` y
`PRINCIPAL_MUESTRA`, y en su lugar van ilustraciones SVG hechas en código, con los colores de
Sorteo360 y sin marca de cliente:

- una tómbola en el héroe, animada, con pausa y respetando `prefers-reduced-motion`;
- un móvil con el botón "Sortear";
- un móvil escaneando un gafete;
- miniaturas de los formatos.

**Texto general**, no navideño ni bancario: fiestas de empresa, convenciones, ferias y
aniversarios.

**Metadatos:** título, descripción, Open Graph, `sitemap.xml` y `robots.txt`.

**Prueba:** la e2e del landing ya no busca el tablero, y el formulario de demo se valida.

## Bloque 8: clientes, eventos y sorteos

> **8a construido el 2026-12-06 (sin commit):**
>
> - **Backend:** `POST/GET /v1/admin/accounts` y `POST /v1/admin/accounts/{id}/status`, con
>   `PlatformAccountService` y `PlatformAccountRepository`.
> - **Trabajar en la cuenta de un cliente:** la cabecera `X-Account-Id` se acepta solo de
>   `platform-admin` (`CurrentAccountAccessor`) y cada petición hecha así queda en el log.
>   Dentro de la cuenta de un cliente nunca se asigna `central_admin`.
> - **Frontend:** `/admin/clientes`, la contraseña temporal se muestra una sola vez y una barra
>   "Estás en la cuenta de…".
> - **Pendiente de 8a:**
>   - el administrador propio del cliente (`account_admin`) solo puede dar los puestos
>     `account_admin` y proyector, porque los de operación traen roles de convocatorias, que no
>     separa cuentas (NV2). Por ahora los operadores y el personal de puerta del cliente los crea
>     Robert desde su cuenta;
>   - correr `PlatformAccountActAsTests`, que necesita Docker.

**Alta de la cuenta del cliente:**

- `POST /v1/admin/accounts` (`platform-admin`) recibe la empresa, el plan y el primer
  administrador (nombre y correo).
  - Crea la cuenta y el usuario en Keycloak con su rol de administrador de cuenta.
  - Le pone una **contraseña temporal** que Keycloak obliga a cambiar en el primer inicio
    (`requiredActions: UPDATE_PASSWORD`).
  - La contraseña se le muestra a Robert una sola vez, con un botón de copiar, y no se guarda.
- Reutilizar lo que ya hace `signup` (`AccountOnboardingRepository`) sin el auto-registro.
- `resetAccountUserPassword` ya existe dentro de una cuenta. Para el primer usuario, Robert lo usa
  desde la cuenta del cliente (ver "Entrar en la cuenta de un cliente").

**Pantalla "Clientes"** en Administración, solo para `platform-admin`:

- lista de cuentas con plan, eventos, sorteos y uso;
- crear, desactivar y "Entrar en esta cuenta".

**Entrar en la cuenta de un cliente** (para crearle el evento y los sorteos):

- `platform-admin` elige una cuenta y el frontend manda `X-Account-Id` en cada llamada.
  `CurrentAccountAccessor` lo acepta **solo** si el token tiene `platform-admin`; a cualquier otro
  le responde 403.
- Cada acción hecha así queda en la bitácora con "por Robert, en nombre de la cuenta X".
- Una barra fija arriba dice "Estás en la cuenta de X · Salir".
- **Pruebas de seguridad:**
  - la cabecera sin el rol se rechaza;
  - el cliente nunca ve otra cuenta;
  - la bitácora registra a quién y en nombre de quién.

**El cliente:**

- Inicia sesión con la contraseña temporal y la cambia.
- Ve solo su cuenta, que ya está aislada por `AccountId`.
- Crea sus propios usuarios en Administración → Usuarios, que ya existe.

**Evento con sus sorteos, sesiones y asistencia**

> **8b construido el 2026-12-06 (sin commit):**
>
> - **Modelo:** `event.parent_event_id` (migración `AddEventParent`). Cada sorteo de un evento es
>   un evento hijo con su sorteo, y el padrón y el check-in se leen y escriben en el padre.
> - **Vínculo:** el sorteo nace vinculado a sus hermanos y solo se puede desvincular o volver a
>   vincular con el padre.
> - **Reglas:** el evento con sorteos no se borra ni recibe sorteo propio.
> - **Frontend:** Rifas en vivo → Eventos (lista y detalle), el selector "Evento" en Nuevo sorteo
>   y "Sorteos del evento" con la casilla "Un premio por persona en todo el evento".
> - **Decisiones de esta versión:**
>   - Los sorteos vinculados de antes siguen como estaban, con un padrón cada uno. No se migran,
>     para no tocar datos de Banreservas.
>   - "Quiénes participan" sigue siendo el `requiresCheckIn` de cada sorteo.
>   - No se hizo el tipo de evento.
> - **Pendiente:**
>   - pestaña de participantes propia del evento (hoy se carga desde cualquiera de sus sorteos);
>   - puertas y sesiones (8c, bloques 4 y 5);
>   - correr `EventRafflesEndpointsTests` con Docker.

**Ejemplo que el modelo tiene que resolver:**

- Un congreso con 10 conferencias, cada una con su sorteo.
- Cada conferencia exige inscripción para entrar.
- Algunas son simultáneas: quien se inscribió en la de las 10:00 en la sala A no puede estar en
  otra de las 10:00, pero sí en la de las 12:00.
- Cada sorteo es solo entre quienes entraron a **su** conferencia.

**Y el caso opuesto:** una fiesta con 3 sorteos, en la que todos los que entraron al evento
participan en los tres.

**Hoy:**

- Cada sorteo **es** un evento (índice único `ux_raffle_event_id`).
- El padrón, el check-in, la marca y las 39 rutas `/v1/events/{eventId}/raffle/...` cuelgan de ese
  `eventId`.
- Cada sorteo tiene su propio padrón y la vinculación (`LinkedEventId`) es opcional.

**El modelo:**

```
Cuenta (cliente)
└── Evento "Congreso 2027"              ← Event.Kind = occasion
    ├── Personas (padrón del evento)    una sola vez por persona (IdentityKey)
    ├── Sesiones                        conferencias, salas, zonas: con horario y cupo
    │   ├── "Conferencia IA"  10:00–11:00  sala A
    │   ├── "Conferencia Ventas" 10:00–11:00  sala B   (simultánea con IA)
    │   └── "Conferencia Cierre" 12:00–13:00
    ├── Inscripciones                   persona ↔ sesión
    ├── Puertas                         cada una de la entrada general o de una sesión
    ├── Entradas (check-ins)            persona + puerta + quién + cuándo → al evento o a una sesión
    ├── Conectores, diseño por defecto
    └── Sorteos                          ← Event.Kind = raffle, ParentEventId = el evento
        ├── "Sorteo IA"      participan: entraron a la sesión "Conferencia IA"
        ├── "Sorteo Cierre"  participan: inscritos en "Conferencia Cierre"
        └── "Gran sorteo"    participan: entraron al evento (asistencia general)
```

**Tipos de evento.** El congreso es solo un ejemplo. Al crear el evento se elige un tipo, que solo
precarga valores; todo se puede cambiar después.

| Tipo | Sesiones | Puertas | Quiénes participan, por defecto | Un premio por persona |
| --- | --- | --- | --- | --- |
| **Fiesta corporativa** | no | todas generales, acceso simultáneo | `event_checked_in` (o `event_roster` sin check-in) | sí |
| **Congreso o conferencias** | sí, con horario y cupo | por sesión, más la entrada general | `session_checked_in` de su sesión | no |
| **Feria o exposición** | opcional (zonas o pabellones) | generales y por zona | `event_checked_in` o `doors` | sí |
| **Lanzamiento o evento cerrado** | no | general | `event_roster` | sí |
| **Personalizado** | lo que se elija | lo que se elija | lo que se elija | lo que se elija |

**Puertas con acceso simultáneo** (el caso normal de una fiesta):

- Varias puertas de la entrada general funcionan a la vez.
- Una persona puede entrar por cualquiera; la primera entrada es la que cuenta para el sorteo.
- Si vuelve a pasar por otra puerta, se ve en ámbar "Ya entró a las 19:05 por Puerta Norte".
- Dos puertas que leen a la misma persona en el mismo segundo no crean dos entradas. Un índice
  único por persona y alcance (evento o sesión) en las entradas vivas lo garantiza en la base de
  datos.

**Sesiones**, en una tabla nueva `event_sessions`:

- **Campos:** nombre, inicio, fin, lugar, cupo (opcional), `RequiresRegistration` y
  `AllowsOverlap` (por defecto `false`).
- **Una fiesta no necesita sesiones:** sin ellas, todo funciona con la entrada general del evento.

**Inscripciones**, en una tabla nueva `session_registrations`:

- **Campos:** persona, sesión, fecha, origen y estado: `registered` o `cancelled`.
  - Origen: `import`, `public_form`, `door`, `manual`, `api` o `webhook`.
- **Choque de horario:** una persona no puede estar inscrita en dos sesiones que se solapan, salvo
  que alguna tenga `AllowsOverlap`.
  - El servidor lo valida y responde 409 con el código `SESSION_TIME_CONFLICT`, nombrando la
    sesión con la que choca.
- **Cupo:** si la sesión está llena, responde 409 con el código `SESSION_FULL`.
- **Cambiar de sesión:** se cancela una inscripción y se toma otra. La de las 10:00 y la de las
  12:00 conviven sin problema porque no se solapan.
- **Formas de inscribirse:**
  - **Excel** del padrón, con una columna "Sesiones" separada por `;`.
  - **Formulario público** del evento (`/registro/:evento`): la persona se identifica con su ID o
    correo y elige sesiones. El formulario ya oculta las que chocan con las suyas y las llenas.
  - **En la puerta:** "Inscribir aquí", si hay cupo y no hay choque.
  - **Por API o webhook** (bloque 6).

**Asistencia de cada sorteo:** `Raffle.Eligibility` se configura en el asistente, en un paso
"Quiénes participan".

| Modo | Participa quien… | Ejemplo |
| --- | --- | --- |
| `event_roster` | está en el padrón del evento, sin pedir entrada | Sorteo con padrón de Banreservas (sin check-in) |
| `event_checked_in` | entró al evento por cualquier puerta | Fiesta: "Gran sorteo" |
| `session_registered` | está inscrito en las sesiones elegidas | Sorteo entre inscritos, aunque no hayan llegado |
| `session_checked_in` | entró por la puerta de las sesiones elegidas | Congreso: "Sorteo IA" |
| `doors` | entró por una de las puertas elegidas | "Los que entran por la puerta norte" |

- **Combinaciones:** se pueden elegir una o varias sesiones o puertas, más el **segmento** que ya
  existe (departamento, ubicación, empresa o una columna).
- **Validación:** el servidor arma el bombo con esa regla en cada giro. Un cambio de regla rige
  desde el giro siguiente y queda en la bitácora.
- **Vista previa:** el paso "Quiénes participan" muestra en vivo cuántas personas cumplen la regla.

**Participar en varios sorteos:**

- Una persona está en todos los sorteos cuya regla cumple. Si entró a la de las 10:00 y a la de las
  12:00, entra a los dos sorteos.
- La regla de ganadores entre sorteos es una opción del evento, **"Un premio por persona en todo
  el evento"**, encendida por defecto como pediste: ganó en uno, queda fuera de los demás.
- En un congreso puede apagarse, para que quien gane a las 10:00 pueda volver a ganar a las 12:00.
- Los sorteos del evento siguen agrupados (`GroupEventId = ParentEventId`); lo que cambia es si
  esa exclusión se aplica.

**Implementación, sin reescribir las 39 rutas:**

- **`Event.Kind`** (`occasion` o `raffle`) y **`Event.ParentEventId`.**
  - El sorteo sigue siendo un `Event` con su `Raffle`, así que las rutas del sorteo no cambian.
- **`RosterScope`** resuelve `rosterEventId = ParentEventId ?? EventId`. Personas, sesiones,
  inscripciones, puertas, entradas y conectores cuelgan del evento padre.
- **`EligibilityResolver`** reemplaza el `requiresCheckIn` de `IAttendanceSource.GetAttendeesAsync`.
  Recibe la regla del sorteo y devuelve las personas que la cumplen, con una sola consulta SQL
  (joins a entradas o inscripciones e índices por sesión y puerta), sin traer el padrón a memoria.
- **Un sorteo sin padre** se comporta como hoy: su propio padrón y su propio check-in.

**API:**

- `POST /v1/events` con `kind: occasion`, y `POST /v1/events/{parentId}/raffles` para crear el
  evento hijo y su sorteo en una sola transacción.
- **Sesiones:** `GET`, `POST`, `PATCH` y `DELETE /v1/events/{parentId}/sessions`. Una sesión con
  inscripciones o entradas no se borra: se cancela, y sus inscritos quedan en el historial.
- **Inscripciones:**
  - `POST`, `DELETE /v1/events/{parentId}/sessions/{sessionId}/registrations`;
  - `GET /v1/events/{parentId}/people/{personId}/sessions`.
- **Público:** `GET /v1/public/events/{slug}/sessions` y
  `POST /v1/public/events/{slug}/registrations`, con límite de peticiones y captcha, como el
  portal de convocatorias.
- **Elegibles:** `GET /v1/events/{eventId}/raffle/eligible/count` alimenta la vista previa.
- **Resultados:** `GET /v1/events/{parentId}/results.xlsx` consolida todos los sorteos, con la hoja
  "No se presentaron".

**Reglas:**

- **Borrar el evento:** uno con sorteos no se borra; se borran o cancelan primero los sorteos.
- **Mover un sorteo:** no cambia de evento ni de regla de participación de forma retroactiva.
  Después del primer giro, el cambio pide confirmación y queda en la bitácora.
- **Sesión en un sorteo:** una sesión cancelada que está en la regla de un sorteo avisa en el
  sorteo y en la consola.
- **Aislamiento:** padre, hijos, sesiones y puertas siempre en la misma cuenta. Se valida al crear
  y se agrega a `EventChildTenantIsolationTests`.

**UI:**

- **Página del evento**, con pestañas:
  - **Sorteos:** cada tarjeta muestra la regla ("Entraron a: Conferencia IA") y cuántos cumplen;
  - **Personas:** padrón único con entradas e inscripciones;
  - **Sesiones:** agenda por hora y sala, con inscritos, entradas y cupo;
  - **Puertas, Conexiones, Diseño y Resultados.**
- **"Nuevo sorteo"** se crea dentro del evento. El asistente tiene los pasos Datos → Quiénes
  participan → Premios → Pantalla.
- **La puerta (bloque 5):**
  - al elegir una puerta de sesión, la pantalla dice "Conferencia IA · 10:00";
  - si la persona no está inscrita, sale en rojo "No está inscrita en esta sesión";
  - si choca con otra, sale "Inscrita a la misma hora en Conferencia Ventas".
  - Desde ahí el operador puede "Inscribir aquí" (si hay cupo y no hay choque) o "Mover a esta
    sesión".
- **Eventos queda siempre encendido** (hoy depende de un interruptor en `featureCatalogue`).

**Migración de lo que existe:**

- **Sorteos vinculados por `LinkedEventId`:** se crea un evento padre por grupo y pasan a ser sus
  hijos.
  - Los padrones se fusionan por `IdentityKey`, conservando la primera entrada.
  - La regla de cada sorteo queda en `event_checked_in` o `event_roster`, según su
    `requiresCheckIn` de hoy.
  - Va en un script idempotente, con prueba, y se corre primero sobre una copia de producción.
- **Sorteos sueltos:** quedan igual.

**Pruebas:**

- **Unitarias:**
  - choque de horarios (bordes: termina 11:00 y la otra empieza 11:00, que no choca);
  - cupo;
  - cada modo de `Eligibility`;
  - la exclusión entre sorteos, encendida y apagada.
- **Integración:**
  - las 10 sesiones, con dos simultáneas;
  - la persona inscrita a las 10:00 y a las 12:00 entra a los dos sorteos;
  - la inscrita en la sala A no sale en el sorteo de la sala B;
  - la migración.
- **Playwright:** crear un evento con 3 sesiones (dos simultáneas), inscribir desde el formulario
  público (la simultánea aparece bloqueada), registrar entradas por puerta y sortear en dos
  sesiones.

## Bloque 9: control remoto y pantalla del premio

**Tres piezas:**

1. **El móvil del presentador** (`/control/:eventId`), que **sortea**:
   - elegir el grupo o premio (ronda, nombre y cuántos quedan);
   - el botón grande "Sortear" (o "Sortear 10" en el tablero);
   - después de sortear, "Presente" o "No se presentó" por cada ganador (bloque 3);
   - "Siguiente premio".
   - Tiene los mismos permisos y reglas que la consola: `raffles:draw` y presencia pendiente
     bloquea el sorteo.
2. **La pantalla del premio** (`/pantalla-premio/:eventId`), para un segundo proyector o TV.
   Muestra el premio en juego: foto, nombre, valor, patrocinador y ronda con su nombre. Usa el
   diseño del sorteo (bloque 0). Al sortear, agrega al ganador con los mismos datos que toda
   pantalla: nombre, ID, detalle y premio, según `winnerFields`. En un lote, la lista de los 10.
3. **La pantalla de ganadores**, la de siempre (`/proyector/:eventId`).

**Conexión** (hoy no hay tiempo real en el servidor):

- **Estado de la pantalla por sorteo** en events-service: premio en juego, escena, lote en curso
  y versión.
  - **Cambiarlo:** `POST .../raffle/screen`.
  - **Escucharlo:** `GET .../raffle/screen/stream` (Server-Sent Events).
  - **Leerlo por `fetch` en streaming:** las pantallas necesitan mandar la cabecera
    `Authorization`, que `EventSource` no envía.
- **Sortear desde el móvil** usa el mismo endpoint de sorteo que la consola. El estado nuevo se
  difunde por el stream, y las dos pantallas y la consola se actualizan.
- **El `BroadcastChannel` se queda** como atajo local entre consola y proyector en la misma
  laptop.
- **Emparejar el móvil:**
  - la consola muestra un QR con un token de un solo uso y unos 10 minutos de vida;
  - el token da al móvil permiso de sortear **ese sorteo y nada más**;
  - es revocable desde la consola, y el móvil no necesita iniciar sesión en el salón.
- **Las pantallas** se abren con un enlace firmado de solo lectura, sin sesión.
- `shortcut`: el estado en memoria de events-service vale con una sola instancia. Si se escala,
  pasarlo a Postgres `LISTEN/NOTIFY`.

**Reglas:**

- **Un solo sorteo a la vez:** si la consola y el móvil pulsan "Sortear" al mismo tiempo, el
  servidor acepta uno y responde 409 al otro. Ya existe un bloqueo por sorteo; hay que verificar
  que lo cubre.
- **La consola manda:** puede revocar el móvil en cualquier momento.
- **Sin red:** el móvil muestra "Sin conexión" y no sortea. La consola sigue sola.

**Pruebas:**

- Unitarias del token: caducidad, alcance y revocación.
- Concurrencia de dos sorteos al mismo tiempo.
- Playwright con tres páginas: el móvil sortea, la pantalla del premio cambia y la de ganadores
  muestra al ganador.

## Bloque 10: seis formatos nuevos de pantalla

Se suman a ruleta, nombres pasando, tablero clásico y libreta, y cada sorteo elige uno de los 10
en su paso "Pantalla". Todos son diseños propios y todos
cumplen lo mismo:

- **Reglas comunes:**
  - leen el diseño guardado (bloque 0): colores, tipografía, logo y adornos;
  - al revelar muestran nombre, ID (completo o los últimos 4), detalle (empresa, departamento o
    ubicación) y premio, con `datosDelGanador`. **Los 4 formatos actuales también:** verificar
    que la ruleta y nombres pasando muestren los cuatro datos, y completarlos si falta alguno;
  - sirven para uno o para un lote de hasta 10;
  - respetan `prefers-reduced-motion` con una revelación sin animación;
  - corren en el proyector sin red;
  - el ganador lo decide el servidor **antes** de animar: la animación solo lo revela.

| Formato | Cómo se ve | Lote de 10 |
| --- | --- | --- |
| **Bombo** | Esferas numeradas que giran dentro de un bombo transparente; una sale por el tubo, se abre y muestra el número y el nombre. | Salen 10 esferas seguidas y se acomodan en una fila. |
| **Rodillos** | Rodillos verticales, uno por dígito del boleto o ID, que se detienen de izquierda a derecha; al parar el último aparece el nombre. | Diez filas de rodillos, que paran una tras otra. |
| **Cartas** | Una cuadrícula de cartas boca abajo con nombres del padrón; se barajan, quedan las del lote y se voltean. | Diez cartas que se voltean juntas al final. |
| **Letrero de estación** | Paletas que giran letra por letra, como el tablero de salidas de una estación, hasta formar el nombre y el área. | Diez renglones que se asientan de arriba abajo. |
| **Sobre dorado** | Un sobre que entra, se abre y saca una tarjeta con el nombre; luz y confeti con los colores del diseño. | Una tarjeta grande y nueve pequeñas en abanico. |
| **Cuadrícula que se apaga** | Todos los nombres del bombo en mosaico; se apagan por bloques hasta que queda uno encendido y crece. | Quedan 10 encendidos que forman la lista. |

**Implementación:**

- **El enum:** cada formato es un valor de `format` en `Raffle.Display`; el backend solo valida
  que exista. Los nombres en código van en inglés: `drum`, `reels`, `cards`, `split_flap`,
  `envelope`, `grid_fade`.
- **El componente:** cada formato es uno propio con la misma interfaz que `TableroGanadores`
  (`estado`, diseño). La consola, el proyector y el control remoto no cambian por formato.
- **Las animaciones:** CSS con `transform` y `opacity`, más `requestAnimationFrame` donde haga
  falta (rodillos y letrero). Nada de librerías nuevas.
  - **Bombo:** SVG con física simple.
  - **Cuadrícula:** un `canvas` si el padrón pasa de unos miles.
- **Vista previa:** cada formato tiene la suya en el paso "Pantalla" (bloque 0) y una miniatura
  ilustrada para el landing (bloque 7).

**Pruebas:**

- Unitarias de la lógica de cada animación: orden de parada y que el revelado coincida con el
  ganador del servidor.
- Capturas de Playwright de cada formato, con uno y con 10 ganadores.

---

## Bloque 11: registro y acceso de proveedores

Proveedores son quienes trabajan en el evento pero no participan en los sorteos: banquete, sonido,
decoración, seguridad, fotografía, montaje. Necesitan registrarse antes y entrar por las puertas
que les toquen, en su horario, y se lleva cuenta de quién está adentro.

**Por qué es un módulo aparte del padrón:**

- No van a los sorteos, y viven en tablas propias, así que **nunca pueden caer en un bombo**.
- Entran **y salen** varias veces (montaje, evento, desmontaje). Para los invitados basta la
  primera entrada.
- Los registra su empresa y no el cliente, y el cliente los aprueba.

**Modelo** (events-service, del evento padre):

- `event_vendors`, la empresa proveedora:
  - nombre, RNC o ID, tipo de servicio, contacto (nombre, teléfono y correo) y notas;
  - estado: `invited`, `submitted`, `approved` o `rejected`;
  - `MaxStaff`, la fecha límite de registro y `PortalToken` (guardado con hash, con caducidad y
    revocable).
- `vendor_staff`, cada persona del proveedor:
  - nombre, ID (como cualquier otro: cédula, pasaporte o carné), cargo, teléfono, foto opcional y
    placa de vehículo opcional;
  - estado: `pending`, `approved`, `rejected` o `revoked`;
  - `CredentialCode`, su QR.
- `vendor_access_windows`, las franjas de acceso:
  - nombre ("Montaje", "Evento", "Desmontaje"), inicio y fin;
  - las puertas permitidas: todas las del evento o algunas;
  - se asignan por proveedor, con la opción de cambiarlas para una persona.
- `vendor_access_log`: persona, puerta, `Direction` (`in` u `out`), hora, operador y resultado.
  - Resultados: `allowed`, `denied_window`, `denied_door`, `denied_status` y `override` (con nota).

**Flujo:**

1. **El organizador crea el proveedor** en la pestaña "Proveedores" del evento, con el contacto, el
   tipo, el máximo de personas y las franjas. El sistema le manda un enlace por correo.
2. **El proveedor completa su registro** en un portal público, `/proveedores/:token`, sin cuenta:
   - agrega a su personal a mano o con un Excel (nombre, ID, cargo, placa);
   - puede corregir la lista hasta la fecha límite;
   - pulsa "Enviar para aprobación".
3. **El organizador aprueba o rechaza**, por proveedor o persona por persona, con nota. Puede
   revocar a alguien después, aunque ya tenga credencial.
4. **Credenciales:**
   - **Contenido:** un PDF por persona, o todo el proveedor junto, con el QR, el nombre, la
     empresa, el cargo y las franjas. Se reutiliza la generación de gafetes que ya existe
     (`participants/badges.pdf`).
   - **Envío:** por correo al contacto, y también se pueden descargar desde el portal.
5. **En la puerta** (el mismo `/scanner`, bloque 5):
   - **Reconocer la credencial:** el QR lleva el prefijo `V-`, que `classifyCode` reconoce. La
     búsqueda por nombre o ID busca también en proveedores, marcados como tales.
   - **Entrada o salida:** la puerta registra **entrada** o **salida**. Se elige en un interruptor
     grande, o se alterna sola según el último registro de esa persona.
   - **Verde:** "Banquetes Caribe · Montaje · entrada", con la foto si la hay.
   - **Rojo:**
     - fuera de horario, con la franja permitida;
     - puerta no permitida, con las puertas que sí;
     - revocado o no aprobado.
   - **Pasar de todos modos:** el operador puede dejarlo pasar con una nota y queda como
     `override`.
6. **En vivo:**
   - "Adentro ahora" por proveedor (entradas menos salidas);
   - quién no ha salido al cerrar la franja;
   - horas por persona y por proveedor;
   - exportación a Excel.

**API:**

- **Del organizador**, con un rol nuevo `vendors:write`:
  - CRUD de proveedores, personal y franjas;
  - aprobar o rechazar, reenviar el enlace y revocar;
  - credenciales en PDF;
  - informe.
- **Del portal público:**
  - `GET` y `PUT /v1/public/vendors/{token}/staff`, con límite de peticiones, tamaño máximo del
    Excel y validación de cada fila (el ID no se repite dentro del evento);
  - el token no da acceso a nada más.
- **De la puerta**, con `CheckInWrite`, la política que ya existe: `POST .../vendor-access` con el
  código, la puerta y la dirección.

**Seguridad y datos:**

- El portal solo ve y edita el personal de su propio proveedor.
- El token caduca en la fecha límite más unos días, y el organizador puede regenerarlo.
- Las fotos y los IDs son datos personales:
  - las fotos se guardan como `StoredFile` de la cuenta;
  - el informe exportado muestra el ID completo solo a `vendors:write`.
  - **Retención: 90 días.** Un trabajo diario borra fotos, IDs y placas del personal de proveedores
    90 días después de que termina el evento. Quedan solo el nombre de la empresa y los totales.
- Todo cambio de estado queda en la bitácora del evento.

**Opcional, para después:** documentos del proveedor (seguro o permisos) con fecha de vencimiento,
y avisos de vencimiento.

**UI:**

- **Pestaña "Proveedores" del evento:**
  - **Lista** con estado, personal aprobado sobre el máximo, "Adentro ahora" y acciones.
  - **Detalle del proveedor:** su personal, las franjas, el historial de accesos y las
    credenciales.
- **Portal del proveedor:** pensado para el teléfono, con la plantilla Excel descargable.

**Pruebas:**

- **Unitarias:** ventanas de acceso (bordes de hora y zona horaria del evento), alternar
  entrada y salida, y la validación del Excel.
- **Integración:**
  - el token de un proveedor no ve a otro;
  - un revocado se rechaza en la puerta;
  - un proveedor nunca aparece en el bombo de un sorteo;
  - aislamiento entre cuentas.
- **Playwright:** crear el proveedor, cargar el personal desde el portal, aprobarlo, escanear
  la entrada y la salida, y probar el rechazo por puerta y por horario.

---

## Preguntas que quedan

Ninguna que frene el inicio. Se decidirá al construir:

- el `idDisplay` y el `detailField` por defecto (propuesto: los últimos 4 y el departamento);
- si "Sorteo de niños" y casos parecidos necesitan un padrón propio dentro de un evento, o basta
  con el segmento.
