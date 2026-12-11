# Reglas de Sorteo360 (salidas de los planes)

Reglas de trabajo, de negocio y contratos que estaban repartidas en los documentos de `plans/`.
Donde dos choquen, manda la más nueva. `CLAUDE.md` (raíz y de cada servicio) manda sobre todo.

Ya cambió desde que se escribió: `requiresCheckIn` ya no es siempre `true` (A35), la tómbola
(`ball_tombola`) se quitó y la identidad del participante es la de "Identidad" (sin correos
inventados).

## Reglas posteriores (2026-12-09)

- El formulario público de sesiones respeta la lista cerrada: un desconocido solo se agrega al padrón
  si el evento tiene `walk_ins` ("Registro en la puerta"). Al desplegar, activar `walk_ins` en los
  eventos con inscripción abierta al público.
- Límite anónimo por superficie (`PublicRateLimits`), lecturas/escrituras por minuto: cuentas y demo
  10/10, portal del proveedor 600/60, inscripción a sesiones 300/30, sorteo rápido 30/10; IPv6 por
  /64; el 429 trae `RATE_LIMITED` y `Retry-After`.

## Trabajo: commits, herramientas y despliegue

#### Reglas que no cambian

- **Nunca commit ni push sin que Robert lo pida en ese momento.** Mensajes de commit con heredoc,
  terminados en `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No commitear `.env`, `.env.prod`, `frontend/public/linea grafica br/` ni
  `plans/roadmap-sorteos-2027.md`.
- Robert escribe en español y quiere las respuestas en español.
- Un cambio de contrato toca a la vez `frontend/src/api/types.ts`, `client.ts`, `http.ts` y el mock
  (`api/mock/mockClient.ts`), y el mock replica las reglas del servicio.
- Producción: VPS Contabo, carpeta `/var/www/sorteo360/Sorteo360`. Despliegue:
  `git pull origin development` y
  `docker compose -f docker-compose.prod.yml -f docker-compose.contabo.yml --env-file .env.prod up -d --build events-service frontend`.

#### Herramientas en este equipo (Windows)

- Node: `export PATH="/c/Users/Ro.Guzman/AppData/Roaming/nvm/v22.14.0:$PATH"`.
- `dotnet-ef` no está instalado globalmente; usar `dotnet tool install` o el que tenga la sesión.
- Docker suele estar apagado: sin él no corren las pruebas de integración con base de datos (las
  de rutas y permisos sí: `--filter "FullyQualifiedName~AnonymousRoutesTests|FullyQualifiedName~OpenApiDocumentTests|FullyQualifiedName~DoorStaffAccessTests"`).
- Verificación de frontend: `npm run build && npm run lint && npm test` (usar `npm test`, no
  `npx vitest run`, que toma también los e2e) y `npx playwright test` (modo mock, unos 5 minutos).
- Cerrar en el editor el servidor de Playwright y el explorador de Vitest antes de `npm ci`.

## Cómo trabajar un bloque y cómo verificar

1. Leer `bloques-pendientes.md`, `CLAUDE.md` y el `CLAUDE.md` del servicio que se vaya a tocar.
2. Al terminar una tarea, moverla de `bloques-pendientes.md` a `tareas-completadas.md`, con fecha.
3. **No hacer commit, push ni despliegue** sin la orden explícita de Robert.
4. Puede haber otra sesión editando el árbol: correr `git status` antes de ediciones grandes.

##### Verificación

- **Backend**: compilar y correr las pruebas en el contenedor `mcr.microsoft.com/dotnet/sdk:10.0`.
  Las de integración usan Testcontainers: montar el socket de Docker y pasar
  `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal`.
    - Build: `dotnet build events-service/Sorteo360.Events.slnx --no-restore`.
    - Unitarias: `Events.Tests.Unit`, que estaba en 733/733.
    - Integración: `Events.Tests.Integration`.
    - Roles: `scripts/roles-parity.sh`, en un contenedor Alpine con `bash`, `jq` y `coreutils`.
- **Frontend**: Node 22, con `export PATH="/c/Users/Ro.Guzman/AppData/Roaming/nvm/v22.14.0:$PATH"`.
  En `frontend/` correr:
    - `npx tsc -p tsconfig.app.json --noEmit`
    - `npm run lint`: 0 errores.
    - `npm test`
    - `npm run build`

    Demo en modo mock: `npx vite --port 5199 --strictPort`.

## Diseño de la consola

Reglas acordadas para la consola (de no-slop-ui y unslop; `design-taste-frontend` es para el
landing): etiquetas arriba de los campos, cero rayas largas (`—`) en textos, un solo color de
acento, bordes de 1 px suaves, pestañas con subrayado, sin animaciones de adorno, escala de
espaciado de 4 px, radios 8 a 12 px.

## Cuentas y planes (decisiones, catálogo y contratos)

#### 2. Decisiones fijadas por Robert (2026-11-19)

- **Gratis:**
  - 25 participantes por sorteo, 1 sorteo **creado** al mes (los borrados cuentan), **1 ronda**,
    **10 premios** por sorteo y 1 usuario.
  - Sin pantalla de proyector, sin API/webhook y sin marca propia.
- **Planes de pago:** Básico, Pro y Avanzado (claves `basic`, `pro`, `advanced`). Los topes suben
  de plan en plan; están en la tabla de abajo.
- **Forma de pago:**
  - Mensual o **anual con descuento**: el anual cobra 10 meses (2 de regalo).
  - Se paga por **transferencia**: el plan de pago queda como **solicitud** hasta que el
    superadministrador confirma la transferencia.
- **Contraseña:** se elige **al activar**, no al registrarse.
- **El administrador de la cuenta ve todos los módulos, también Eventos y Convocatorias.**
- **Los campos que la rifa muestra se eligen por sorteo** (§10 más abajo): nombre o
  nombre y apellido, ID o boleto, departamento o ubicación.

**Catálogo** (en código, no en base de datos; `null` = sin límite):

| Plan | Participantes por sorteo | Sorteos | Rondas por sorteo | Premios por sorteo | Usuarios | Proyector | API/webhook | Marca propia |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `free` | 25 | 1 creado al mes | 1 | 10 | 1 | no | no | no |
| `basic` | 250 | 3 activos | 5 | 100 | 3 | sí | no | sí |
| `pro` | 1.000 | 10 activos | 20 | 1.000 | 10 | sí | sí | sí |
| `advanced` | null | null | null | null | null | sí | sí | sí |

- Los topes y precios de los planes de pago son una propuesta; Robert todavía fija los precios.
- La copia del catálogo que usa el frontend está en `frontend/src/features/cuenta/planes.ts`. Si
  cambias un número, cámbialo en los dos lados.

#### 3. Contratos que el frontend ya llama

##### 3.1 Cuentas (anónimas)

Van bajo **`/v1/accounts`**, no `/v1/public`. El proxy (`frontend/nginx.conf` y
`frontend/vite.config.ts`) manda todo `/v1/public/` a convocatorias-service, y estas rutas son de
events-service. Las tres llevan `AllowAnonymous` y límite de frecuencia por IP.

```
POST /v1/accounts/signup
  { companyName, fullName, email, plan: "free"|"basic"|"pro"|"advanced",
    billingPeriod: "monthly"|"annual", acceptTerms: true }
  → 200 {}                    // igual exista o no el correo; nunca revela cuentas
  → 400 errors.{companyName|fullName|email|acceptTerms}

POST /v1/accounts/signup/resend   { email }
  → 200 {}                    // 1 por minuto y 5 por día por correo; igual si no existe

POST /v1/accounts/activate        { token, password }
  → 200 { email, companyName, requestedPlan: null | "basic"|"pro"|"advanced" }
  → 410 code ACTIVATION_TOKEN_INVALID   // vencido (24 h) o usado
  → 409 code ACCOUNT_EMAIL_TAKEN
  → 400 errors.password                 // política del realm; el token NO se quema
```

- `SignupResponse.demoActivationPath` existe **solo en el mock**. El servicio real nunca lo manda.
- El token es aleatorio de 128 bits. En la base se guarda solo su hash, y el correo lleva
  `/activar/{token}`.
- La activación crea el usuario en Keycloak por la Admin API, con una cuenta de servicio:
  - la contraseña queda como credencial definitiva (`temporary: false`);
  - el usuario recibe el atributo `account_id` y el rol compuesto de **administrador de cuenta**.
- La contraseña **no se guarda, no se registra en logs ni entra en la bitácora**. Revisa también
  el log de la petición y de las excepciones.
- Un plan de pago pedido al registrarse:
  - la cuenta queda en `free`;
  - se crea un `PlanRequest` en estado `Pending` (A28) con el `billingPeriod` elegido.

##### 3.2 Premios en bloque (A30, P0)

```
POST /v1/events/{eventId}/raffle/prizes/import
  { prizes: [ { roundNumber: int>=1, name, value: string|null, quantity: int>=1 } ] }
  → 200 { created, roundsCreated }
```

- **Todo o nada**, en una transacción.
- Crea las rondas que falten por número, con el nombre `Ronda N`, desde max+1 hasta el número más
  alto del archivo.
- Un `roundNumber` menor que ya no existe (la ronda se borró) va a la primera ronda.
- Mismo permiso que `createPrizes` (`raffles:write`). Solo con el sorteo en borrador.
- `quantity` es la cantidad de unidades de esa línea (el archivo trae una columna Cantidad: "Ronda 1 · Bono · 10,000 · 25" son 25 bonos; un premio de 100 puede venir en 4 líneas de 25, una por ronda). Sin tope de 50 por línea, a diferencia de `createPrizes`.
- Tope de 1 a 10.000 unidades (suma de `quantity`) por petición. Si se pasa: 400 en `prizes`.
- Hoy el frontend llama a este endpoint y, si responde 404 o 405, cae al camino lento (una llamada
  a `createPrizes` por grupo). Ese respaldo se borra cuando esto esté publicado: está en
  `frontend/src/features/sorteo/hooks.ts`, en `useImportPrizes`.
- Con A26 este endpoint hace cumplir los topes del plan: `PLAN_ROUND_LIMIT` y `PLAN_PRIZE_LIMIT`,
  con `extensions.remaining`.

##### 3.3 Códigos de error nuevos

Ya están en `frontend/src/api/types.ts` y `frontend/src/lib/labels.ts`; usa estos nombres exactos.

| `code` | HTTP | Cuándo |
| --- | --- | --- |
| `PLAN_PARTICIPANT_LIMIT` | 409 | El padrón pasaría el tope: en la importación, el alta manual, la API y el webhook. Lleva `extensions.remaining` |
| `PLAN_ACTIVE_RAFFLE_LIMIT` | 409 | Crear un sorteo con los activos al tope (planes de pago) |
| `PLAN_MONTHLY_RAFFLE_LIMIT` | 409 | Crear un sorteo con el cupo del mes usado (Gratis). Lleva `extensions.resetsAt` |
| `PLAN_ROUND_LIMIT` | 409 | Crear una ronda por encima del tope, también dentro de `prizes/import` |
| `PLAN_PRIZE_LIMIT` | 409 | Crear premios por encima del tope, en `createPrizes` y en `prizes/import`. Lleva `extensions.remaining` |
| `PLAN_USER_LIMIT` | 409 | Invitar un usuario por encima del tope |
| `PLAN_FEATURE_NOT_INCLUDED` | 403 | API/webhook o marca propia fuera del plan |
| `PLAN_REQUEST_PENDING` | 409 | Ya hay una solicitud de plan pendiente |
| `ACCOUNT_NOT_ACTIVE` | 403 | Cuenta sin activar o suspendida, en todo lo autenticado |
| `ACCOUNT_EMAIL_TAKEN` | 409 | En la activación |
| `ACTIVATION_TOKEN_INVALID` | 410 | En la activación |

#### 5. Para terminar cada tarea

- Build en 0 errores, más las unitarias y las de integración de lo que tocaste (Testcontainers).
- Migración generada, y probada aplicándola sobre una base que ya tenga los datos de Banreservas.
- `scripts/roles-parity.sh` en verde si tocaste roles.
- Una entrada en el "Handoff" de `plans/sorteo360.md` que diga qué quedó, cómo se verificó y qué
  falta.

## Cuentas, planes y pagos (lógica, sorteo360.md §9)

#### 9. Registro, cuentas y planes (Sorteo360 como producto)

> **Encargo vigente del Agente A:** `plans/agente-a-cuentas-planes-escala.md` (catálogo con rondas y
> premios por plan, pago mensual/anual, rutas `/v1/accounts/*`, `prizes/import`, escala 25.000/10.000).
> Manda sobre lo que diga esta sección si chocan.

Pedido de Robert (2026-11-19): el landing (`/`) no entra directo a la plataforma. Lleva a un
**registro que activa al usuario**, con un **plan gratis de hasta 25 empleados** y **3 planes de
pago**. Esta sección es la lógica; nada está implementado. No toca la entrega de Banreservas del
miércoles: Banreservas queda como una cuenta más, sin límite.

##### 9.1 Conceptos

- **Cuenta** (`Account`): la empresa cliente. Todo lo demás (eventos, sorteos, participantes,
  marca, usuarios) pertenece a una cuenta. Es el "multi-cliente" que §4 dejaba para después.
- **Usuario**: vive en Keycloak, como hoy. Lleva el atributo `account_id`, que viaja en el token
  como claim. Un usuario pertenece a una sola cuenta.
- **Plan**: un catálogo fijo en código (no en base de datos), con sus límites. La cuenta guarda
  qué plan tiene y desde cuándo.
- **Empleado** = **participante en el padrón de un sorteo**. "Hasta 25 empleados" es el tope de
  personas que entran a **un** sorteo, sin contar a los dados de baja (decidido por Robert,
  2026-11-19).

##### 9.2 Planes (nombres fijados; topes de pago y precios, propuesta)

| Plan        | Participantes por sorteo | Sorteos                  | Usuarios | Modo proyector | Extras                                         |
| ----------- | ------------------------ | ------------------------ | -------- | -------------- | ---------------------------------------------- |
| Gratis      | **25**                   | **1 creado al mes**      | **1**    | **No**         | Marca de agua "Sorteo360" en el acta           |
| Básico      | 250                      | 3 activos a la vez       | 3        | Sí             | Su marca, sin marca de agua                    |
| Pro         | 1,000                    | 10 activos a la vez      | 10       | Sí             | + API/webhook, modo salón sin internet         |
| Avanzado    | Sin límite               | Sin límite               | Sin lím. | Sí             | + SSO, soporte; contrato (Banreservas va aquí) |

Fijado por Robert (2026-11-19): Gratis completo y los nombres Básico, Pro y Avanzado. Los topes de
los planes de pago y los precios siguen siendo propuesta. Claves en código: `free`, `basic`, `pro`,
`advanced`.

- **"1 sorteo al mes"** (Gratis) = sorteos **creados** en el mes calendario de la cuenta (zona
  `America/Santo_Domingo`). Uno borrado **sigue contando**: si no, crear-borrar-crear daría
  sorteos ilimitados. El cupo vuelve el día 1 a las 00:00.
- **"Sorteo activo"** (planes de pago) = en borrador o en curso; uno completado no cuenta.
- **Sin modo proyector** (Gratis): el sorteo se gira solo en la consola del operador; no se ofrece
  "Abrir pantalla del proyector" ni abre `/proyector/:eventId`. El proyector corre en el navegador
  (`BroadcastChannel`, B4) y no llama al servidor, así que el backend no lo puede bloquear: el
  servidor publica `features.projector` en `GET /v1/account` y el frontend lo respeta. Es una
  barrera comercial, no de seguridad; si hace falta que sea dura, la pantalla tendría que pedir
  un permiso al servidor al abrir (no se propone).

##### 9.3 Registro y activación

1. `/crear-cuenta` (anónima): empresa, nombre, correo y aceptar términos. **No pide contraseña.**
   Con `?plan=basic|pro|advanced` llega con el plan elegido; sin él, Gratis.
2. `POST /v1/public/signup`: valida, crea la cuenta en estado `PendingActivation` y guarda un
   token de activación (aleatorio de 128 bits; en la base solo su hash; vence en 24 h). Manda el
   correo por notification-service con el enlace `/activar/{token}`. Responde lo mismo exista o no
   el correo (no revela quién tiene cuenta).
3. `/activar/:token` (anónima) pide **la contraseña, dos veces** (decidido por Robert,
   2026-11-19). `POST /v1/public/activate {token, password}`: si el token es válido y no venció,
   crea el usuario en Keycloak (Admin API, cuenta de servicio) con esa contraseña como credencial
   definitiva, el rol compuesto **administrador de la cuenta** y el atributo `account_id`; pasa la
   cuenta a `Active` y quema el token. La contraseña va directo a Keycloak en esa misma petición:
   **no se guarda ni aparece en logs ni en la bitácora**. La política (largo mínimo, etc.) es la
   del realm; si Keycloak la rechaza, responde 400 con el error en el campo `password` y el token
   **no** se quema. Después el usuario entra por el login de Keycloak normal.
4. Reenviar activación: `POST /v1/public/signup/resend {email}`, como máximo 1 por minuto y 5 por
   día por correo.
5. Un plan de pago elegido en el registro deja la cuenta activa en **Gratis** y abre una
   **solicitud de plan** (§9.5); el plan sube solo cuando se confirma la transferencia.

**El administrador de la cuenta ve todos los módulos** (decidido por Robert, 2026-11-19): el rol
compuesto que recibe al activar incluye todos los permisos de la plataforma dentro de su cuenta
(sorteos, participantes, check-in, premios y entrega, marca, usuarios, plan). Los interruptores de
módulos (eventos y convocatorias apagados) siguen mandando: "todos" son todos los encendidos. Los
usuarios que él invite (planes de pago) reciben roles más chicos (operador, puerta), como hoy.

##### 9.4 Reglas que hace cumplir el backend

Todas devuelven ProblemDetails con `code` (regla de plataforma):

| Regla                                                          | Dónde                                              | `code`                          | HTTP |
| -------------------------------------------------------------- | -------------------------------------------------- | ------------------------------- | ---- |
| Padrón de un sorteo no pasa el tope del plan                   | importar, alta manual, API y webhook de participantes | `PLAN_PARTICIPANT_LIMIT`        | 409  |
| Sorteos activos no pasan el tope (planes de pago)              | crear sorteo/evento                                | `PLAN_ACTIVE_RAFFLE_LIMIT`      | 409  |
| Sorteos creados en el mes no pasan el tope (Gratis)            | crear sorteo/evento                                | `PLAN_MONTHLY_RAFFLE_LIMIT`     | 409  |
| Usuarios no pasan el tope                                      | invitar usuario                                    | `PLAN_USER_LIMIT`               | 409  |
| Función fuera del plan (API/webhook, marca)                    | endpoint de la función                             | `PLAN_FEATURE_NOT_INCLUDED`     | 403  |
| Proyector fuera del plan (Gratis)                              | solo frontend, por `features.projector` (§9.2)     | —                               | —    |
| Cuenta no activada o suspendida                                | todo lo autenticado                                | `ACCOUNT_NOT_ACTIVE`            | 403  |
| Correo ya registrado (solo en activación, nunca en signup)     | activate                                           | `ACCOUNT_EMAIL_TAKEN`           | 409  |
| Token de activación vencido o usado                            | activate                                           | `ACTIVATION_TOKEN_INVALID`      | 410  |
| Contraseña rechazada por la política del realm                 | activate                                           | `errors.password`               | 400  |
| Ya hay una solicitud de plan pendiente                         | pedir plan                                         | `PLAN_REQUEST_PENDING`          | 409  |

- Una importación que pasaría el tope **no entra a medias**: se rechaza entera y el error dice
  cuántos caben (`extensions.remaining`), para que la vista previa lo muestre antes de enviar.
- `PLAN_MONTHLY_RAFFLE_LIMIT` trae `extensions.resetsAt` (el día 1 siguiente) para que la pantalla
  diga "Tu próximo sorteo gratis se habilita el 1 de diciembre".
- El conteo mensual se guarda en la cuenta al crear (contador por mes), no se recalcula sobre los
  sorteos vivos, porque los borrados también cuentan.
- Bajar de plan no borra nada: lo que ya existe sigue, pero no se puede agregar más por encima del
  tope nuevo.
- Un sorteo ya iniciado no se corta por el plan: la tómbola está congelada.
- **Aislamiento**: toda consulta filtra por el `account_id` del token (filtro global de EF Core).
  Un id de otra cuenta responde 404, nunca 403. Las rutas públicas (portal de registro de
  invitados, consulta de premios) resuelven la cuenta por el evento.

##### 9.5 Pagos: solicitud hasta confirmar la transferencia

Decidido por Robert (2026-11-19): un plan de pago **se registra como solicitud** y no se activa
hasta confirmar el pago por transferencia. Sin pasarela.

- **`PlanRequest`**: cuenta, plan pedido, estado (`Pending` → `Approved` | `Rejected` |
  `Cancelled`), fecha, quién la pidió, referencia de la transferencia (texto, opcional) y, al
  decidir, quién, cuándo y el motivo si se rechaza.
- **Quién la abre**: el registro con plan (§9.3, paso 5) o el administrador de la cuenta desde
  "Mi plan" (`POST /v1/account/plan-requests {plan, transferReference?}`). Una sola pendiente por
  cuenta (`PLAN_REQUEST_PENDING`); el administrador puede cancelarla.
- **Qué ve el cliente**: los datos bancarios para transferir (configuración de la plataforma), el
  monto del plan y el estado de su solicitud. Mientras está pendiente sigue en su plan actual.
- **Quién la confirma**: el superadministrador (rol `platform-admin`, fuera de las cuentas) lista
  las pendientes, revisa la transferencia y aprueba o rechaza
  (`POST /v1/admin/plan-requests/{id}/approve|reject`). Aprobar cambia el plan de la cuenta en la
  misma transacción y guarda el período pagado (desde/hasta).
- **Correos** (notification-service): al cliente cuando se abre, se aprueba o se rechaza; al
  superadministrador cuando entra una nueva.
- **Vencimiento**: al terminar el período pagado sin otra solicitud aprobada, la cuenta baja a
  Gratis (no se borra nada, §9.4). Aviso al cliente 7 días antes.

##### 9.6 Dónde vive

Recomendado: un módulo `Accounts` en **events-service** (dueño de sorteos y participantes, que es
donde se cuentan los topes) con tablas `account`, `account_activation` y `account_id` en
`event` (los sorteos y participantes cuelgan del evento). Un servicio nuevo

Ya decidido (2026-11-19): 25 participantes por sorteo; Gratis con 1 sorteo al mes, 1 usuario y
sin proyector; contraseña al activar; planes Básico, Pro y Avanzado; pago por transferencia como
solicitud; pago mensual o anual con descuento (anual = 10 meses); Gratis con 1 ronda y 10
premios, topes que suben por plan; el administrador ve todos los módulos, también Eventos y
Convocatorias; campos visibles del participante configurables.

## Campos visibles del participante (sorteo360.md §10)

#### 10. Campos visibles del participante en la rifa

Pedido de Robert (2026-11-19): qué datos del participante se muestran en la rifa se elige por
sorteo. Tres huecos:

| Hueco         | Opciones                                          | Por omisión      |
| ------------- | ------------------------------------------------- | ---------------- |
| Nombre        | Nombre completo · Nombre y apellido · Solo nombre | Nombre completo  |
| Identificador | Número de boleto · ID de empleado · Ninguno       | Número de boleto |
| Detalle       | Departamento · Ubicación · Empresa · Ninguno      | Departamento     |

- **Dato**: el participante gana `firstName`, `lastName` y `location` (opcionales). `fullName`
  sigue obligatorio: si el archivo trae nombre y apellido separados y no el completo, se arma
  `firstName + " " + lastName`. Si faltan los separados, "Nombre y apellido" y "Solo nombre" caen
  a `fullName`. ID de empleado es `employeeCode`, que ya existe.
- **Configuración**: `displayFields {name, identifier, detail}` en el sorteo
  (`PUT /v1/events/{id}/raffle/display-fields`), editable hasta que el sorteo se inicia; después
  queda fija, como la tómbola.
- **Dónde se aplica**: consola del operador, pantalla del proyector, animación (ruleta y nombres
  pasando), tarjeta del ganador e historial de ganadores.
- **Dónde no**: el **acta notarial** y el certificado siempre llevan nombre completo, boleto e ID
  de empleado si lo hay, para identificar al ganador sin ambigüedad. El check-in sigue buscando
  por todos los campos.
- **Importación**: el mapeo de columnas del padrón suma Nombre, Apellido y Ubicación (alias:
  `nombres`, `apellidos`, `ubicacion`, `sucursal`, `localidad`, `oficina`).
- Si el hueco elegido viene vacío en un participante, no se muestra para él (nada de "—" en la
  pantalla grande).

## Reglas del sorteo y contrato del padrón (sorteo360.md §3 y §8.1)

Reglas configurables por sorteo, escritas en el acta: debe tener check-in, excluido del padrón,
exclusión/inclusión manual, un premio por persona, un premio por departamento por ronda, ausente
al ser llamado → anular y re-sortear. Fuera: CRM, `walk_in`, DO Travel Awards y **dominio `.do`**
(dejaría fuera a todos los empleados dominicanos).

##### 8.1 Contrato compartido

**Se adopta el contrato que ya está implementado en los dos lados** (endpoint
`RaffleParticipantWebhookEndpoints.cs` en events-service, hoy con un store en memoria, y
`listRaffleParticipants`/`importRaffleParticipants`/... en `frontend/src/api`). Reescribirlo a
otra forma cuesta días que no hay. A lo persiste sin cambiar rutas ni formas.

Todo bajo `/v1/events/{eventId}/raffle`, JSON camelCase, errores ProblemDetails con `code`.

```
RaffleParticipantInput { fullName*, email?, company?, department?, employeeCode?, phone?, qrCode?, checkedIn? }
RaffleParticipantItem  { id, fullName, email, company, department, employeeCode, phone, qrCode,
                         checkedIn, checkedInAt, source: 'convocatoria'|'excel'|'csv'|'txt'|'manual'|'api'|'webhook',
                         qualified, override: 'included'|'excluded'|null }
ImportRequest  { participants: RaffleParticipantInput[], replaceExisting?, markCheckedIn?, source? }
ImportResponse { imported, updated, total, participants: RaffleParticipantItem[] }

GET    participants                       → RaffleParticipantItem[]
POST   participants/import                ImportRequest → ImportResponse          (raffles:write)
POST   participants/check-in              { code | qrCode | email | employeeCode | registrationIdOrCode, checkedIn } → RaffleParticipantItem
POST   participants/check-in-bulk         { checkedIn } → 204
POST   participants/remove                { email } → 204   (también DELETE participants?email=)
POST   webhooks/participants              anónimo con clave → ImportResponse
POST   webhooks/check-in                  anónimo con clave → RaffleParticipantItem
```

Identidad del participante: `employeeCode` si viene; si no, `email`. El archivo (Excel/CSV/TXT) lo
lee el navegador y manda JSON a `import`: la vista previa y los errores por fila son del
frontend.

**Contrato adicional ya implementado en el backend (listo para B3 y modo `http`):**

- **Patrocinador como texto (`B3`)**:
  - `POST /v1/events/{eventId}/raffle/prizes` y `PATCH /v1/events/{eventId}/raffle/prizes/{prizeId}` aceptan `sponsorName?: string | null` (texto libre, sin requerir `sponsorCompanyId` ni `sponsorContactId`).
  - `PrizeResponse.sponsor` devuelve `{ companyId: string | null, companyName: string | null, contactId: string | null, contactName: string | null, logo: PrizeSponsorLogoResponse | null }` (o `null` si no hay patrocinador; con patrocinador en texto viene `companyId: null` y `companyName: "<sponsorName>"`).
  - `PUT|DELETE /v1/events/{eventId}/raffle/prizes/{prizeId}/sponsor/logo` funciona también con patrocinador en texto (sin `companyId`).
- **Reglas del sorteo (`B3`)**:
  - `PATCH /v1/events/{eventId}/raffle` acepta los campos planos (`onePrizePerPerson`, `onePrizePerCompany`, `onePrizePerDepartmentPerRound`) y/o el objeto `rules: { requireCheckIn?, onePrizePerPerson?, onePrizePerDepartmentPerRound? }`. En persistencia, `onePrizePerDepartmentPerRound` se almacena sobre `one_prize_per_company` y `requireCheckIn` es siempre `true`.
  - `RaffleResponse` devuelve `onePrizePerPerson`, `onePrizePerCompany`, `onePrizePerDepartmentPerRound` y `rules: { requireCheckIn: true, onePrizePerPerson, onePrizePerDepartmentPerRound }`.
- **Motivos de exclusión sin CRM**: `RaffleParticipantDto.exclusionReason` devuelve `'manually_excluded' | 'not_checked_in' | 'already_won' | 'same_department' | null`; `ticketNumber` en formato `000-000`.
- **Webhook** (ADR-0038): clave de API de la cuenta en `X-Api-Key` con firma HMAC-SHA256 obligatoria en `X-Webhook-Signature` / `X-Callback-Signature` (`t=<epoch>,v1=<hex>`, ventana de 5 min), o la clave propia del evento en `X-Webhook-Key`, sin firma. No hay clave global.
- **Branding**: `GET|PUT /v1/branding` (GET anónimo) y `GET|PUT /v1/events/{eventId}/raffle/branding`.
- **Bitácora y reactivación**: `drawnByName`, `voidedByName`, `redeemedByName` en `PrizeDrawSummary`/`Void`/`Handover`; `POST /v1/events/{eventId}/raffle/attendees/{attendeeId}/reinstate` y `RaffleResponse.reinstatedAttendeeIds`.

## Identidad y exclusión en lote

##### Identidad: email **o** ID, sin correos inventados

**Decisión de Robert (2026-11-24): el sistema no inventa correos.** Hoy el padrón le da a quien llega
sin correo uno interno (`…@sorteo.local`, `RaffleParticipant.SyntheticEmailDomain`,
`RaffleParticipantRepository.cs:~405-420`). Esa función se elimina en el **paso 0**. Después del
paso 0:

- Un participante tiene **email**, **ID** (`employee_code`, "ID de empleado"; el lector de archivos
  lo toma de las columnas `id`, `codigo`, `cedula`, etc., `participantFile.ts:64-80`) o los dos. Una
  fila sin ninguno de los dos se **rechaza** al cargar el padrón y se informa en el resultado del
  import.
- La clave de una persona dentro de un evento es `identity_key`: el email normalizado si tiene, y
  si no, `id:` + el ID recortado y en minúsculas. Es una clave interna: nunca se muestra, nunca se
  usa como dirección y no es un correo.
- Entre eventos, una persona se reconoce si coincide **el email o el ID**: con uno basta.
- Quien no tiene correo no recibe correos (por ejemplo, el aviso al ganador): queda como "sin
  correo", no falla.

Dentro del evento destino, la exclusión se guarda como `AttendeeOverride` sobre la `identity_key`
del asistente.

Fuera de alcance: varios sorteos por evento (ver "Después" al final), excluir automáticamente sin que
el operador lo pida, y cambiar exclusiones con el sorteo ya arrancado.

#### Reglas para todos los agentes

- Leer primero `CLAUDE.md` (raíz), `events-service/CLAUDE.md` y `frontend/CLAUDE.md`. Mandan.
- Nombres de dominio en inglés; textos de UI, logs y comentarios en español (ADR-0008).
- Todo error lleva su `code` de máquina (ProblemDetails del chassis).
- Frontend: toda llamada pasa por `ApiClient`, con **las dos** implementaciones (http y mock), y el
  mock replica las reglas y los `code` de error.
- Multi-tenant: el sorteo fuente tiene que ser de la **misma cuenta** que el destino. Usar los
  filtros de cuenta existentes (S1.4). Un evento de otra cuenta responde `404`, igual que uno que
  no existe.
- **No hacer commit ni push** salvo que Robert lo pida. Al terminar cada paso, dejar el resumen y la
  salida de las pruebas.

#### Contrato (fijo: backend y frontend trabajan contra esto)

```
POST /v1/events/{eventId}/raffle/attendees/overrides/bulk-exclude
Autorización: la misma política que POST .../attendees/overrides
```

Request (exactamente una de las dos fuentes):

```json
{
  "sourceEventId": "guid | null",
  "identifiers": ["ana@banco.com", "E-10234"],
  "note": "texto opcional | null"
}
```

- `sourceEventId`: excluye a los ganadores vivos del sorteo de ese evento.
- `identifiers`: emails o IDs; hasta 5000, se recortan y se descartan los vacíos y los repetidos.
  Si el valor contiene `@` es un email; si no, es un ID (`employee_code`)
  del padrón del evento destino.
- `note`: si viene vacía, el servidor pone `Ganador de «{nombre del evento A}»` o
  `Importado en lote`.

Response `200`:

```json
{
  "excluded": 12,
  "alreadyExcluded": 2,
  "notInRoster": ["x@y.com", "E-999"],
  "invalid": ["no-es-nada"],
  "unidentifiable": ["María Pérez"]
}
```

- `excluded`: exclusiones nuevas, o decisiones `included` que pasaron a `excluded`.
- `alreadyExcluded`: ya tenían `excluded`; no se tocan.
- `notInRoster`: no están en la puerta o el padrón del evento destino.
- `invalid`: no parece email y no hay ningún participante con ese ID.
- `unidentifiable`: solo con `sourceEventId`. Son los nombres de los ganadores de la fuente que no
  tienen email ni ID (solo pasa con filas viejas `legacy:` del paso 0), así que no se pueden buscar en el destino. El operador los excluye a
  mano. Con `identifiers` siempre es `[]`.

Errores:

| Status | code | Cuándo |
|---|---|---|
| 400 | `RAFFLE_BULK_EXCLUDE_SOURCE_REQUIRED` | ninguna fuente o las dos a la vez |
| 400 | `RAFFLE_BULK_EXCLUDE_TOO_MANY` | más de 5000 identificadores |
| 400 | `RAFFLE_BULK_EXCLUDE_SAME_EVENT` | `sourceEventId` igual a `eventId` |
| 404 | `RAFFLE_NOT_FOUND` | el destino o la fuente no tienen sorteo (o son de otra cuenta) |
| 409 | `RAFFLE_NOT_DRAFT` | el destino ya arrancó |

Todo o nada: las exclusiones se escriben en **una transacción**. Un fallo no deja medio lote escrito.

## Eventos, pantalla, puertas, sesiones, conectores y proveedores

#### Decisiones tomadas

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

**Regla:** si la ronda tiene nombre propio (distinto de "Ronda N"), se muestra ese nombre, por
ejemplo "Ronda final"; si no, "Ronda N".

**Regla de cierre:**

- **Cuándo se puede cerrar:** cuando todos los premios tienen un draw vivo (`drawn` o `redeemed`,
  sin importar `PresenceStatus`).
- **Si queda algo sin sortear,** el cierre responde 409 con el código `PRIZES_WITHOUT_WINNER`.
  Pasa si quedan premios sin sortear o descartados sin volver a sortear.
- **El acta** lista a los ganadores sin confirmar con su marca y su nota.

- `AddServiceClient` y Polly, con un timeout corto (3 s) en la puerta.
- Solo HTTPS, y con bloqueo de IPs privadas y `localhost`, para evitar SSRF. Esto es obligatorio
  porque la URL la escribe el cliente.

**Si falla:**

- La consulta en vivo muestra "No se pudo verificar" y deja registrar a mano con una nota.
- El padrón por URL conserva el último padrón bueno y avisa.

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

**Reglas:**

- **Borrar el evento:** uno con sorteos no se borra; se borran o cancelan primero los sorteos.
- **Mover un sorteo:** no cambia de evento ni de regla de participación de forma retroactiva.
  Después del primer giro, el cambio pide confirmación y queda en la bitácora.
- **Sesión en un sorteo:** una sesión cancelada que está en la regla de un sorteo avisa en el
  sorteo y en la consola.
- **Aislamiento:** padre, hijos, sesiones y puertas siempre en la misma cuenta. Se valida al crear
  y se agrega a `EventChildTenantIsolationTests`.

**Reglas:**

- **Un solo sorteo a la vez:** si la consola y el móvil pulsan "Sortear" al mismo tiempo, el
  servidor acepta uno y responde 409 al otro. Ya existe un bloqueo por sorteo; hay que verificar
  que lo cubre.
- **La consola manda:** puede revocar el móvil en cualquier momento.
- **Sin red:** el móvil muestra "Sin conexión" y no sortea. La consola sigue sola.

- **Reglas comunes:**
  - leen el diseño guardado (bloque 0): colores, tipografía, logo y adornos;
  - al revelar muestran nombre, ID (completo o los últimos 4), detalle (empresa, departamento o
    ubicación) y premio, con `datosDelGanador`. **Los 4 formatos actuales también:** verificar
    que la ruleta y nombres pasando muestren los cuatro datos, y completarlos si falta alguno;
  - sirven para uno o para un lote de hasta 10;
  - respetan `prefers-reduced-motion` con una revelación sin animación;
  - corren en el proyector sin red;
  - el ganador lo decide el servidor **antes** de animar: la animación solo lo revela.

**Seguridad y datos:**

- El portal solo ve y edita el personal de su propio proveedor.
- El token caduca en la fecha límite más unos días, y el organizador puede regenerarlo.
- Las fotos y los IDs son datos personales:
  - las fotos se guardan como `StoredFile` de la cuenta;
  - el informe exportado muestra el ID completo solo a `vendors:write`.
  - **Retención: 90 días.** Un trabajo diario borra fotos, IDs y placas del personal de proveedores
    90 días después de que termina el evento. Quedan solo el nombre de la empresa y los totales.
- Todo cambio de estado queda en la bitácora del evento.

## Roadmap 2027: reglas operativas

#### 3. Reglas operativas para sostener el ritmo semanal

> [!IMPORTANT]
> **Meta App Review (Crítico para S10):** La revisión de permisos de Meta (`instagram_basic`, `instagram_manage_comments`, `pages_read_engagement`) puede tardar entre 2 y 4 semanas. Enviar la solicitud a mediados de **febrero (S6)** para llegar con aprobación lista a **S10 (12 Mar)**.

- **Cadencia fija por semana:**
  - **Lunes:** especificación corta + migración/contratos API.
  - **Martes–Miércoles:** implementación backend + frontend + tests unitarios.
  - **Jueves:** QA interno, pruebas E2E y feature flag en producción (`FeatureSwitches`).
  - **Viernes:** activación del feature switch y publicación del lanzamiento.
- **Despliegue seguro con `FeatureSwitches`:** cada modalidad nueva nace detrás de un interruptor de función (ya existente en Sorteo360) para activar primero a cuentas piloto y luego abrir al público sin riesgo.
- **Paquetes comerciales sugeridos:**
  - **Gratis / Captación:** Ruleta Rápida (S3), Angelito Express (S15), Giveaway básico con marca de agua.
  - **Pro / Creadores:** Giveaway Multi-red sin marca de agua (S9–S11), Talonario Digital (S16).
  - **Enterprise / Corporativo:** API de Fidelidad y Facturas (S1–S2, S4), QR en vivo, Eliminatorio, Cajas Misteriosas, Acta Notarial PDF y soporte multi-evento.
