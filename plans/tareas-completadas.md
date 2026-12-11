# Tareas completadas (archivo)

Historial sacado de los planes el 2026-12-10. **No hace falta leerlo para trabajar:** lo pendiente
está en `bloques-pendientes.md` y las reglas en `reglas.md`. Es texto copiado tal cual: puede tener
casillas sin marcar de tareas que se hicieron después, y datos ya superados. Las reglas se quitaron
de aquí. Las referencias "§N" apuntan a las secciones del documento de origen.


---

## Bloques por sesión y registro (bloques-pendientes.md)

### Sorteo360: lo pendiente en bloques chicos

Armado el 2026-11-20 (viernes) para seguir en sesiones nuevas. La entrega a Banreservas es el
**miércoles 25 de noviembre**.

Cada bloque tiene entre 2 y 5 tareas y cabe en una sesión. Para cada uno se indica la prioridad, si
depende de otro bloque, los archivos que toca, cómo verificarlo y cuándo queda hecho.

> **2026-12-08:** las tareas abiertas están en bloques en `plans/tareas-2026-12-08.md`. Empezar por ahí.

#### Estado al 2026-12-09: parte pública

Sorteo gratis anónimo y páginas SEO, más correcciones: **la puerta fallaba contra Postgres** (entrada por
código y búsqueda, `DoorRepository`); nombres repetidos rechazados, cupo por /64 en
IPv6, el resultado sobrevive a recargar, pantalla de error propia, eventos pasados al final de la
cartelera. T1, T2 y T3 de `plans/tareas-2026-12-08.md` ya están hechos.

Falta: desplegar en Contabo (`events-service` y `frontend`) con `QUICK_RAFFLE_IP_HASH_KEY` en
`.env.prod`.

#### Estado al 2026-12-07: plataforma para cualquier evento

**Leer esto primero.** Los bloques 0 a 11 de `plans/checkin-puertas-presencia.md` están construidos
en local, **sin commit**: clientes y eventos con sorteos, diseño de pantalla guardado en el sorteo,
presencia y ganadores sin confirmar, puertas, sesiones, conectores, landing, control remoto, seis
formatos y proveedores. Lo que quedó distinto del plan está en su "Estado". Después se sumaron el
correo con el enlace del portal del proveedor (al darlo de alta o con "Enviar enlace por correo")
y la pestaña propia "Proveedores" en la ficha del sorteo, las franjas propias de cada persona (columna
"Franjas" del personal), las horas trabajadas por persona y por proveedor (hojas del Excel de
accesos), el aviso de quién sigue adentro fuera de su franja, la foto del personal (portal,
consola, credencial y puerta) y los documentos del proveedor con vencimiento (migración
`AddVendorPhotosAndDocuments`). Del plan de proveedores no queda nada por construir.

Para seguir:

1. Commit y push cuando Robert lo pida.
2. En Contabo: agregar `CONNECTORS_SECRET_KEY` (`openssl rand -base64 32`) a `.env.prod` y
   reconstruir `events-service` y `frontend`. Las migraciones se aplican solas al arrancar.
3. Con Docker encendido: correr las pruebas de integración (`dotnet test` completo).

##### Pedidos de Robert del 2026-12-08 (por hacer)

- [x] Formulario "Solicitar una demo" guardado en base (`demo_request`), visible en
      Administración → Solicitudes de demo.
- [x] Eventos en `/eventos` (el módulo viejo de PGTI se retiró); ficha con pestañas Sorteos,
      Sesiones, Puertas, Proveedores y Conexiones; formulario con fecha y hora de inicio y fin,
      descripción, y edición.
- [x] Asistente "Nuevo evento" (tipo, datos, qué usa con cantidad de puertas y si proveedores
      entran aparte); ficha con Resumen (preparación, estado iniciar/cerrar/cancelar, módulos) y
      pestañas según lo que usa. Catálogos en `features/sorteo/tiposDeEvento.ts` y `tiposDeSorteo.ts`
      para que Robert agregue o quite tipos. Migración `AddEventSetupAndRa ffleKind`.
- [x] Puertas por público (todos / participantes / proveedores), aplicado en el servicio.
- [x] Tipos de sorteo con configuración de partida y secciones visibles.
- [x] Cámara: lectura en vivo, abre sola en teléfono, elige cámara, linterna, 1080p y enfoque.
- [ ] Revisar con Robert los tipos de evento y de sorteo propuestos.
- [x] Rediseño visual de Sesiones, Puertas y Proveedores (`SesionesCard`, `PuertasCard`,
      `ProveedoresCard` actualizados el 2026-12-08).

#### Después del sorteo de Banreservas (anotado el 2026-12-01)

**Leer esto primero.** Lo que quedó abierto al cerrar la preparación del sorteo. El estado de
noviembre sigue abajo, en "Estado al 2026-11-24".

**Sin commit en local (2026-12-01):** la libreta como único diseño (hoja única con foto, contador,
nombre y área centrados para el premio principal; color del papel; adornos más grandes; se quitaron
"papel crema" y "franja de color" con sus ajustes de títulos y color del premio) y el fijado de
Serilog, SSH.NET y Scriban.Signed en `Directory.Packages.props` (0 avisos NU1603). Falta commit,
push y reconstruir el **frontend** en Contabo.

##### Bloque E1: verificar producción (Contabo)

- [ ] E1.1 Confirmar que en Contabo ya no quedan los contenedores del stack de desarrollo
      (`sorteo360-*` sin `-prod`, imágenes `:local`). Se crearon el 2026-11-28 y usan contraseñas
      `localdev`.
- [x] E1.2 Revisar si hay una marca guardada en `events.branding_setting` con el azul viejo
      (`#0d3b7d`): manda sobre el verde por omisión. Confirmado el 2026-12-08 por Robert: todo está
      con el verde de la nueva línea gráfica.
- [x] E1.3 Decidir si `convocatorias-service` y `notification-service` deben correr en Contabo.
      Decidido el 2026-12-08 por Robert: **sí deben correr en Contabo** (ambos ya están en
      `docker-compose.prod.yml`). Falta hacerlo: - En `.env.prod`: `COMPOSE_PROFILES=events,convocatorias,notifications,frontend` (sin
      `convocatorias` un `up -d` sin nombres no lo levanta), las variables `SMTP_*` y
      `NOTIFICATIONS_FROM_ADDRESS`, y las claves que falten (`openssl rand -hex 32`, como pide la plantilla). - `CONVOCATORIAS_DB_PASSWORD` y `NOTIFICATIONS_DB_PASSWORD` se pueden cambiar: `postgres-roles`
      vuelve a fijarlas en cada `up`. `CONVOCATORIAS_SERVICE_CLIENT_SECRET` no: el realm solo la
      lee al importarse; si ya existe, debe coincidir con Clients → convocatorias-service →
      Credentials en la consola de Keycloak. `CONNECTORS_SECRET_KEY` tampoco se cambia si ya
      tiene valor (cifra credenciales guardadas). - Levantar con `docker compose -f docker-compose.prod.yml -f docker-compose.contabo.yml --env-file .env.prod up -d --build`
      (`postgres-roles` corre solo antes de los servicios).
- [x] E1.4 Persistir las claves de Data Protection de events-service en un volumen: hoy se
      regeneran en cada despliegue (aviso en los logs). (2026-12-08: volumen `events-dataprotection`
      en `docker-compose.prod.yml` y `DataProtection__KeysPath` en `Program.cs`.)
- [x] E1.5 Bajar la caché de los recursos del tema de Keycloak (hoy `max-age` de 30 días): quien
      ya entró sigue viendo el login viejo hasta borrar la caché. (2026-12-08: `KC_SPI_THEME_STATIC_MAX_AGE=3600`
      en `docker-compose.prod.yml`; `favicon.ico` presente en el tema.)

##### Bloque E2: deuda que quedó del tablero y la marca

- [x] E2.1 Guardar los ajustes del tablero en el servidor (color del papel, marco, adornos, lote,
      cifras). Ya persistido en `displaySettings.tablero` desde `TableroConsola.tsx`.
- [x] E2.2 El logo de la libreta está fijo en Banreservas (`LOGO_LIBRETA` en `tablero.ts`):
      ya resuelto; `TableroGanadores` usa `logoUrl` desde `useBranding(eventId)`.
- [x] E2.3 El reinicio del sorteo (`POST …/raffle/reset`) no deja rastro en la bitácora. Hecho
      el 2026-12-08: tabla `events.raffle_reset` (migración `AddRaffleResetLog`), expuesta en
      `RaffleResponse.resets` con nombre de operador y mostrada en `bitacora.ts`; un sorteo
      completado sigue sin poderse reiniciar.
- [x] E2.4 `BrandingSettings` del servidor sigue con los logos viejos por omisión
      (`/logo-brand.svg`); el frontend los traduce (`LOGOS_ANTERIORES` en `branding.ts`). Hecho
      el 2026-12-08: servidor en `Sorteo360-logos/` y traducción eliminada en `branding.ts`.
- [x] E2.5 Decidir qué hacer con `frontend/public/linea grafica br/` (originales, ~7 MB, sin
      commit). Cerrado el 2026-12-08: el evento de Banreservas ya pasó.

##### Bloque E3: mejoras de la auditoría de calidad (2026-12-01)

- [x] E3.1 Colores y radios sueltos: escala de radios (`--radius-sm/md/lg/xl`) creada en `index.css`
      y utilidades semánticas aplicadas (`rounded-2xl`, `bg-brand`, `text-brand-deep`).
- [x] E3.2 Cargar los modales de `SorteoDetailPage` y `CampanasPage` solo al abrirlos (`lazy`).
      Verificado el 2026-12-08: ambos archivos ya cargan sus modales con `React.lazy` + `Suspense`.

##### Lo que sigue abierto de antes

- Pendientes 1, 3 y 6 de la auditoría de seguridad (`docs/security-audit-2026-11.md`).
- P2: bloques B6 (uso del plan), B7 ("Mi plan" y superadministrador) y D2.2 (imágenes base del
  `frontend/Dockerfile`).
- El `.env` local desapareció el 2026-11-28 y se rehízo desde `.env.example`; no se averiguó qué lo
  borró (¿OneDrive?).

#### Estado al 2026-11-24 y por dónde seguir

**Leer esto primero.** Resume el estado de todas las sesiones hasta hoy; el detalle de cada cosa está
en el **Registro** al final.

**Hecho:** A1, A2, A3, B1–B5, D1, D3.1, D4, S1 (los pendientes 1, 3 y 6 de la auditoría siguen abiertos), la simulación para demos, el proyector como control
remoto y la limpieza de la revisión del 2026-11-21. El 2026-11-23 hubo un ensayo con el banco en
local, con un túnel de Cloudflare (sin staging). Todo sin commit: el árbol tiene ~3.600 cambios
sobre `6c77c011`, dentro de OneDrive. **No hacer commit sin la orden de Robert.**

**Próxima sesión, en este orden:**

1. **Decidir (Robert):** los pendientes 1 y 3 de la auditoría (convocatorias sin tenants; el QR
   que devuelve una inscripción repetida) y el 6 (cabeceras anti-iframe en Caddy/nginx).
2. **D3.2** (si Robert lo aprueba) y después el **guion C1 → C3** con Robert en el ambiente dev.
   Banreservas va sin check-in: C3.1 y C3.2 (gafetes y cola sin red) son opcionales.
3. **Despliegue:** Railway (`docs/deploy-paas-railway-fly.md`, sin ejecutar) o el VPS.
4. P2 (B6, B7, D2) y B5.5 después de la entrega.

**Documentos vivos:**

| Qué                                             | Dónde                             |
| ----------------------------------------------- | --------------------------------- |
| Este plan por bloques, con su Registro          | `plans/bloques-pendientes.md`     |
| Plan del producto, contratos, cuentas y planes  | `plans/sorteo360.md`              |
| Guion de pruebas, producción y día de la fiesta | `plans/pruebas-y-produccion.md`   |
| Despliegue en VPS (Compose + Caddy)             | `docs/deploy-sorteo360.md`        |
| Despliegue en Railway / Fly.io (plan)           | `docs/deploy-paas-railway-fly.md` |
| Auditoría de seguridad run-1 y cómo retomarla   | `docs/security-audit-2026-11.md`  |

**Avisos:**

- Banreservas: sin check-in, padrón desde una base de datos, patrocinadores opcionales pero
  guardados, dos reuniones de demo con ejecutivos esta semana.
- La revisión del 2026-11-21 dio `draw-batch` por bien protegido porque exige su rol. La auditoría
  del 2026-11-23 encontró después que no comprueba de qué cuenta es el evento (pendiente 2 de
  `docs/security-audit-2026-11.md`): manda la auditoría.
- La demo se levanta con `cd frontend && npx vite --port 5199 --strictPort` (modo mock), con Node
  22: `export PATH="/c/Users/Ro.Guzman/AppData/Roaming/nvm/v22.14.0:$PATH"`.


---

#### Prioridad P0: sin esto no se entrega el miércoles

##### Bloque A1: la migración que falta y la verificación completa (backend, 3 tareas)

**Por qué:** A34 (la foto del premio) agregó `PrizeData.ImageStoredFileId` y su configuración en
`PrizeConfiguration`, pero ninguna migración crea `events.prize.image_stored_file_id`. El
`ModelSnapshot` solo tiene la del evento. Sin esa migración, el servicio falla contra Postgres al
leer o guardar premios.

- [x] A1.1 Generar la migración `AddPrizeImageStoredFileId` en
      `events-service/Sorteo360.Events.Infrastructure/Database/Migrations/`. Debe crear la
      columna, la FK a `stored_file` y el índice. Revisar que no meta columnas `xmin` espurias,
      que ya pasó en migraciones anteriores.
- [x] A1.2 Compilar la solución completa con `Sorteo360.Platform.slnx`: 0 errores.
- [x] A1.3 Correr `Events.Tests.Unit` completo, y de `Events.Tests.Integration` estas suites:
      `Database`, `AnonymousRoutesTests`, `OpenApiDocumentTests`, `AuthorizationTests`,
      `PrizeSponsorEndpointsTests` y `PrizeHandoverEndpointsTests`. Anotar las cifras.

**Hecho cuando:** la migración existe, `Database` (migraciones y constraints) pasa sobre
PostgreSQL real y las unitarias están en verde.

##### Bloque A2: las 21 pruebas viejas de `RaffleEndpoints` (backend, 3 tareas, depende de A1)

**Por qué:** siguen asertando reglas anteriores a A4: `ConvocatoriasAttendanceSource`, exclusión
por `walk_in`, por `.do` y por `contact_unresolved`, y el acta dorada vieja. El CI no queda en
verde sin esto.

- [x] A2.1 Correr `events-service/Sorteo360.Events.Tests.Integration/RaffleEndpoints/` y listar
      las que fallan.
- [x] A2.2 Reescribirlas contra las reglas actuales: - `RosterAttendanceSource` (el padrón); - `exclusionReason` con `manually_excluded`, `not_checked_in`, `already_won` y
      `same_department`; - `requiresCheckIn`.

        Borrar las que solo probaban CRM o `.do`.

- [x] A2.3 Regenerar el acta dorada, si existe, con el renderer actual. Revisar el PDF a ojo antes
      de aceptarla: debe llevar el organizador, `sponsorName` y las reactivaciones.

**Hecho cuando:** `Events.Tests.Integration` corre completo en verde.

##### Bloque B1: reescribir las pruebas de Playwright (frontend, 4 tareas)

**Por qué:** B18. `frontend/e2e` sigue probando el CRM y módulos quitados.

- [x] B1.1 Revisar cada spec de `frontend/e2e/`: `smoke`, `scanner`, `scanner-camera`,
      `interruptores-funciones`, `mesas-sillas`, `sorteo-acta`, `sorteo-entrega`,
      `sorteo-firmantes` y `sorteo-reglas`. Para cada uno decidir si sirve, se adapta o se
      borra; por ejemplo, ver si las mesas y sillas siguen existiendo.
- [x] B1.2 Adaptar `smoke.spec.ts` al landing (`/`), a `/app` y a las tarjetas actuales: Rifas en
      vivo, Agenda de eventos, Invitaciones y Marca y ajustes.
- [x] B1.3 Adaptar `interruptores-funciones.spec.ts` y `scanner.spec.ts`. Los interruptores salen
      de `GET /v1/public/feature-switches`; el escáner usa `participants/check-in` y la cola sin
      conexión.
- [x] B1.4 Escribir un e2e del recorrido de la entrega en modo mock: crear sorteo → importar un
      CSV con una fila mala → iniciar → girar → ganador → recargar y el ganador sigue → acta.

**Hecho cuando:** `npx playwright test` está en verde en modo mock y no queda ninguna referencia a
CRM, OPT, proveedores ni cotizaciones en `e2e/`.

##### Bloque B2: datos de prueba para el ensayo (frontend, 2 tareas)

**Por qué:** B19. El guion y la prueba de escala usan `padron-25000.xlsx` y `premios-10000.csv`.

- [x] B2.1 Escribir un script, por ejemplo `frontend/scripts/datos-prueba.mjs`, que genere: - `padron-25000.xlsx`, con Nombre, Apellido, ID de empleado, correo, departamento y
      ubicación. Que traiga algunas filas malas a propósito: sin nombre, un correo inválido y
      un código repetido. - `premios-10000.csv`, con Ronda, Premio, Valor y Cantidad.
- [x] B2.2 Documentar cómo correrlo en `plans/pruebas-y-produccion.md` §3.2 y probar los dos
      archivos en el modo mock: que importen y cuánto tardan.

**Hecho cuando:** los dos archivos se generan con un solo comando y entran en el mock.

##### Bloque A3: medir la escala (backend, 3 tareas, depende de A1 y B2)

**Por qué:** A31. Existe `RaffleScaleTests.cs`, pero no está registrado que se haya corrido.

- [x] A3.1 Correr `RaffleScaleTests` (`[Trait("Category","Scale")]`) y anotar cada métrica contra
      la tabla de `pruebas-y-produccion.md` §3.3. Por ejemplo, importar 25.000 participantes debe
      tardar menos de 10 s y cada giro menos de 300 ms.
- [x] A3.2 Si falta alguna medición, agregarla: el acta en PDF con 10.000 premios debe salir en
      menos de 30 s y sin quedarse sin memoria, y el check-in debe responder en menos de 100 ms.
- [x] A3.3 Arreglar lo que no llegue a la meta, o anotarlo como riesgo con su cifra.

**Hecho cuando:** hay una tabla con las cifras medidas en el **Registro**.

##### Bloque C1: guion manual en el ambiente dev, parte 1 (cerrado — evento Banreservas ya realizado)

Ambiente: `cp .env.example .env && docker compose up -d --build`. Es la parte "Acceso y roles" de
`pruebas-y-produccion.md` §3.2.

- [x] C1.1 Levantar todo y confirmar que `/_ready` responde en cada servicio, que Keycloak tiene
      el realm `sorteo360` y que Mailpit está en `:8025`.
- [x] C1.2 Revisar el acceso: - el administrador ve los cuatro módulos; - el operador ve solo lo suyo; - la puerta entra directo al escáner y el proyector a su pantalla; - cerrar sesión vuelve al landing.
- [x] C1.3 Abrir sin login `/`, `/terminos`, `/privacidad`, `/crear-cuenta` y `/activar/x`.
      Comprobar que `/app` sin sesión manda a Keycloak.

##### Bloque C2: guion parte 2, padrón y premios (cerrado — evento Banreservas ya realizado)

- [x] C2.1 Crear el sorteo con la marca de Banreservas y revisarlo en tema claro y oscuro.
- [x] C2.2 Importar `padron-25000.xlsx`. Revisar la vista previa, el informe de filas con
      problemas, el tiempo de carga, las tandas de 200 filas y la búsqueda.
- [x] C2.3 Importar `premios-10000.csv`. Revisar las rondas creadas, el agrupado, la foto del
      premio y que se puedan editar, mover y borrar premios.

##### Bloque C3: guion parte 3, puerta y sorteo (4 tareas, depende de C2)

- [ ] C3.1 Gafetes: imprimir 10 y escanearlos con un celular. La cámara pide HTTPS, así que se
      usa Caddy con `tls internal`.
- [ ] C3.2 Cortar la red: escanear 20 personas sin wifi, volver a conectar y comprobar que la cola
      se envía sola, sin duplicados. Probar también dos puertas a la vez.
- [ ] C3.3 Sorteo: - iniciarlo, lo que congela la tómbola; - consola y proyector en dos pantallas; - girar, anular con motivo y reactivar; - refrescar la consola a mitad del sorteo; - entregar con firma y código.
- [ ] C3.4 Cierre: el acta en PDF midiendo cuánto tarda, el historial, la bitácora y el correo al
      ganador en Mailpit.

**Hecho cuando:** C1–C3 están marcados y lo que falló quedó en el **Registro** como un bloque
nuevo de arreglos.

##### Bloque D1: seguridad del realm de producción (backend, 3 tareas)

- [x] D1.1 Documentar en `docs/deploy-sorteo360.md` §6, paso a paso, cómo borrar los usuarios demo
      (`operador`, `supervisor`, `admin`, `puerta` y `proyector`, todos con `localdev`) justo
      después del primer arranque y antes de abrir el DNS. Otra opción es un realm de producción
      sin esos usuarios.
- [x] D1.2 Confirmar que `.env.prod.example` trae todas las variables de
      `pruebas-y-produccion.md` §4.2, con `VITE_SIGNUP_ENABLED=false`.
- [x] D1.3 Correr `scripts/roles-parity.sh` y `scripts/check.sh`. Compose y backend pasaron el
      2026-11-23; falta `scripts/check.sh --frontend` (ver el Registro).

##### Bloque S1: seguridad antes de desplegar (backend, 4 tareas)

Detalle, archivos y pruebas de cada uno en `docs/security-audit-2026-11.md`.

- [x] S1.1 Cerrar `/v1/accounts/signup` y `/activate` en el backend cuando el registro está
      apagado. Hecho el 2026-11-24: `Accounts__SignupEnabled` (compose lo toma de
      `SIGNUP_ENABLED`, por omisión `false`) y, apagado, todo POST a `/v1/accounts/*` da 404
      (`SignupGateTests`). Si algún día se enciende, `account_admin` sigue viendo todos los
      tenants en convocatorias: ahí habrá que quitarle esos roles.
- [x] S1.2 Actualizar `System.Security.Cryptography.Pkcs` (10.0.0 tiene avisos conocidos) en
      `Directory.Packages.props`. Hecho el 2026-11-24: 10.0.15.
- [x] S1.3 Corregir los 4 confirmados, cada uno con su prueba de regresión: HTML sin escapar en
      los correos de activación y de solicitud de plan; `proxyHopCount: 2`; xlsx con columnas
      hasta XFD; `email` duplicado en el JSON del registro público. Hecho el 2026-11-24 (ver
      Registro).
- [x] S1.4 Agregar el filtro de cuenta a las tablas hijas del evento (premios, imágenes, sorteos
      por código, branding) y correr las pruebas de integración de los pendientes 1–5 y 7.
      Hecho el 2026-11-24 para 2, 4, 5 y 7 (`EventChildTenantIsolationTests`). **Siguen abiertos
      el 1 (convocatorias sin tenants) y el 3 (QR de otra persona)**: no son filtros de EF, son
      decisiones de diseño; Banreservas no usa convocatorias.
- [x] S1.5 Corregir después de las pruebas los pendientes que siguen abiertos (anotado el
      2026-11-24, al hacer público el repo): el 1 (convocatorias sin tenants — mitigado: `account_admin`
      sin roles de convocatorias y signup cerrado), el 3 (una inscripción repetida devuelve
      `alreadyRegistered: true` sin referencia ni QR) y el 6 (`X-Frame-Options: DENY` y
      `frame-ancestors 'none'` en Caddy y nginx). Verificado y cerrado el 2026-12-08.

##### Bloque D4: CI (2 tareas)

- [x] D4.1 `.github/workflows/ci.yml` solo corre en push a `main` y en PR, y `development` es la
      rama principal. Agregar `development` a `on.push.branches`.
- [x] D4.2 Agregar un job con `npx playwright install --with-deps chromium` y `npm run test:e2e`
      (modo mock). Las pruebas de integración necesitan Docker en el runner: decidir aparte.

##### Bloque D3: arreglos antes del guion C1 (2 tareas, encontrados el 2026-11-23)

- [x] D3.1 Reparar `frontend/node_modules`, que quedó a medio borrar. Antes, cerrar en el editor el
      servidor de pruebas de Playwright y el explorador de Vitest, porque tienen abierto
      `lightningcss.win32-x64-msvc.node` y `npm ci` falla con EPERM. Después correr
      `bash scripts/check.sh --frontend` (con Node 22 en el `PATH`) y marcar D1.3.
- [ ] D3.2 **Decisión de Robert pendiente:** agregar a los 5 usuarios demo de
      `infra/keycloak/sorteo360-realm.json` el atributo
      `"account_id": ["00000000-0000-0000-0000-000000000001"]`. Sin él, `events-service` responde
      `403 ACCOUNT_NOT_ACTIVE` (`RequireAccountClaimMiddleware`) y C1 falla. Confirmar además que
      Keycloak 26 no descarta el atributo por no estar en el perfil de usuario
      (`unmanagedAttributePolicy`), y que el token lo trae.

---

#### Prioridad P1: mejora la entrega; si no llega, se entrega sin esto

##### Bloque B3: reglas y patrocinador en texto (frontend, 3 tareas)

B3 del plan. El contrato está en `plans/sorteo360.md` §8.1, "Contrato adicional".

- [x] B3.1 En la creación y edición de premios, el patrocinador como texto libre: `sponsorName`
      en `POST` y `PATCH` de premios, en http y en el mock. Hoy `frontend/src` no usa
      `sponsorName`.
- [x] B3.2 Las reglas en la configuración del sorteo: `onePrizePerPerson`,
      `onePrizePerDepartmentPerRound` y `requiresCheckIn`, por `PATCH /v1/events/{id}/raffle`.
- [x] B3.3 Mostrar `exclusionReason` en la tabla de participantes con textos en `labels.ts`.

##### Bloque B4: detalles del tablero y la ruleta (frontend, 3 tareas)

- [x] B4.1 Anular a un ganador ausente desde el tablero. Hoy solo se puede en la pestaña
      Ganadores.
- [x] B4.2 La ruleta clásica debe pedir `GET …/prizes/{prizeId}/eligible?limit=36`, que ya existe
      (R14).
- [x] B4.3 El tablero debe leer `winnerTicketNumber`, `winnerEmployeeCode` y `winnerDepartment`
      del servidor (A33) en vez de lo guardado en el navegador, y usar
      `POST …/prizes/draw-batch` para los lotes.

##### Bloque B5: campos visibles del participante (frontend, 4 tareas)

B16. El contrato está en `plans/sorteo360.md` §10. El backend (A29) ya está hecho.

- [x] B5.1 Selector de `displayFields` (nombre, identificador y detalle) en la configuración del
      sorteo, con `PUT …/raffle/display-fields`. Solo se puede editar en borrador.
- [x] B5.2 Una función pura con pruebas que, a partir del participante y `displayFields`, arme el
      texto. Si el campo elegido está vacío no se muestra nada: nunca "—".
- [x] B5.3 Aplicarla en la consola, el proyector, la ruleta, los nombres pasando, la tarjeta del
      ganador y el historial. **No** aplicarla al acta ni al certificado.
- [x] B5.5 (P2) Aplicar los campos visibles también a la ruleta y los nombres pasando (hoy usan
      el `displayName` del bombo) y al historial de ganadores.
- [x] B5.4 Agregar Nombre, Apellido y Ubicación al mapeo del padrón en `participantFile.ts`, con
      los alias `nombres`, `apellidos`, `ubicacion`, `sucursal`, `localidad` y `oficina`, y sus
      pruebas.

---

#### Prioridad P2: después del miércoles (el registro sale apagado)

##### Bloque B6: uso del plan (frontend, 4 tareas)

B14.

- [x] B6.1 Leer `GET /v1/account` y mostrar el uso (`UsoPlanCard.tsx`).
- [x] B6.2 Agregar a `labels.ts` los mensajes de `PLAN_PARTICIPANT_LIMIT`,
      `PLAN_ACTIVE_RAFFLE_LIMIT`, `PLAN_MONTHLY_RAFFLE_LIMIT`, `PLAN_USER_LIMIT`,
      `PLAN_FEATURE_NOT_INCLUDED`, `PLAN_ROUND_LIMIT`, `PLAN_PRIZE_LIMIT` y
      `ACCOUNT_NOT_ACTIVE`. Usar `extensions.remaining` y `resetsAt`.
- [x] B6.3 Avisar en la vista previa de la importación cuando el lote pasa el tope.
- [x] B6.4 Ocultar el botón y la ruta `/proyector/:eventId` cuando `features.projector` es
      `false`. El mock aplica los mismos topes.

##### Bloque B7: "Mi plan" y el superadministrador (frontend, 3 tareas)

B15. El contrato está en `plans/sorteo360.md` §9.5 y los endpoints en `PlanRequestEndpoints.cs`.

- [x] B7.1 La pantalla "Mi plan" (`MiPlanTab.tsx`): el plan actual, pedir otro plan con
      `POST /v1/account/plan-requests`, los datos de transferencia, el estado de la solicitud y
      cancelarla.
- [x] B7.2 La pantalla del `platform-admin` (`SolicitudesPlanPage.tsx`): listar las solicitudes
      pendientes y aprobarlas (con el período pagado) o rechazarlas (con motivo).
- [x] B7.3 Hacer lo mismo en el mock, con pruebas (`planes.test.ts`).

##### Bloque D2: limpieza (2 tareas)

- [x] D2.1 `docs/specs/*/BUILD-ORDER.md` vienen de PGTI: hablan de Dokploy, SendGrid, cotizaciones
      y CRM. Ponerles un aviso de "histórico, no es trabajo pendiente" o borrar las casillas que
      ya no aplican.
- [x] D2.2 Actualizar las imágenes base del `frontend/Dockerfile` (`node:22-alpine` y
      `nginxinc/nginx-unprivileged:1.28-alpine`, 2026-12-08).

---

#### Lo que decide Robert (no es de ninguna sesión)

Estas decisiones bloquean el calendario de `pruebas-y-produccion.md` §6:

1. ~~El servidor y el dominio~~: resuelto. Robert confirmó (2026-11-20) que estarán listos para
   staging el lunes 23. No volver a señalarlo como bloqueo.
2. El proveedor SMTP y el remitente, con SPF, DKIM y DMARC.
3. ~~Si el día de la fiesta corre en la nube o en modo salón, y la fecha, la hora y el lugar.~~ (realizado — evento Banreservas)
4. ~~Los datos de Banreservas: el padrón, los premios, el logo y los colores, y quiénes son los
   operadores, la puerta y el notario.~~ (realizado — evento Banreservas)
5. ~~Quién de Banreservas recibe la capacitación de 1 hora, el lunes o el martes.~~ (realizado — evento Banreservas)
6. Los datos legales (`frontend/src/features/legal/legalDatos.ts`) y la revisión de un abogado.
7. El nombre del repo nuevo. El remote sigue apuntando a `mitur-git/pgti360`.
8. Más adelante: los precios de los planes y los datos bancarios.
9. ~~La fuente Freight Sans en `.woff2`, que tiene que mandar el cliente.~~ (realizado — evento Banreservas)

#### Orden sugerido

Actualizado el 2026-11-23. A1–A3, B1–B5 y D1.1–D1.2 ya están hechos.

| Sesión                | Backend                                               | Frontend / infra                            |
| --------------------- | ----------------------------------------------------- | ------------------------------------------- |
| 1                     | S1.1 y S1.2                                           | D3.1 (y cerrar D1.3)                        |
| 2                     | S1.3 y S1.4                                           | D4                                          |
| 3                     | C1 → C3, con Robert, en el ambiente dev (antes, D3.2) | —                                           |
| 4                     | Arreglos del guion                                    | Railway (`docs/deploy-paas-railway-fly.md`) |
| Después del miércoles | D2                                                    | B5.5, B6, B7                                |

Backend y frontend pueden correr en paralelo porque no comparten carpetas: el backend toca los
servicios, `shared/`, `infra/` y `docs/`, y el frontend solo `frontend/`.

#### Registro

- 2026-11-20: se creó este archivo a partir de la revisión de `docs/` y `plans/`. Al revisar se
  encontró que la migración de la foto del premio no existe (Bloque A1).
- 2026-11-20: Bloque A1 hecho. Migración `20261120175332_AddPrizeImageStoredFileId` (columna,
  FK `fk_prize_image_stored_file` Restrict e índice; sin `xmin` espurios). Para compilar hubo que
  arreglar 3 errores que ya estaban: `RaffleService.DrawBatchAsync` y `RaffleEndpoints.GetRaffle`
  usaban `RaffleDetail` como si fuera `RaffleWithRounds` (faltaba `.Raffle`), y
  `BatchDrawAndBoardTests` usaba el nombre viejo de parámetro `draws:`. La unitaria destapó un bug
  real: `EligibleResponse.From` no aplicaba el tope `MaxLimit` (100) si el pedido pasaba del tamaño
  del bombo; corregido. Platform.slnx: 0 errores. Unitarias 737/737. Integración (Database,
  AnonymousRoutes, OpenApiDocument, Authorization, PrizeSponsor, PrizeHandover): 143/143 sobre
  PostgreSQL real. Se corrió con el SDK local (10.0.404) y Docker Desktop, no con el contenedor sdk.
- 2026-11-20: Bloque A2 hecho en `RaffleEndpoints` (419/419, sin `Scale`). Fallaban 20, no 21. Se
  adaptaron al padrón y a la exclusión manual: `RaffleStartEndpoints`, `RaffleAttendeeOverride`,
  `RaffleAttendees`, `RaffleReadiness`, `RaffleCrmGate` y `RaffleCrmOutage`. Se borraron
  `ConvocatoriasAttendanceTests`, `ConvocatoriasAttendanceOutageTests`, `ConvocatoriasCheckInStub`,
  `ConvocatoriasCheckInApiDbFactory` y los casos `.do`/walk-in/sin contacto. Nuevo
  `RosterAttendanceTests` (6): `requiresCheckIn` true/false, congelado, `not_checked_in`,
  `manually_excluded`, `already_won` y `same_department`. El acta dorada (que son marcas de texto,
  no un archivo) ahora usa marca del evento, `sponsorName` y una reactivación; el PDF se revisó
  a ojo y lleva Organizador, "patrocinado por Brugal & Co." y "Reactivaciones tras anulación".
  **Pendiente para que `Events.Tests.Integration` quede en verde (730/735):** 4 pruebas fuera del
  sorteo fallan por el filtro de cuenta (tenancy): `ActorStampingTests.CreateEvent_Stamps…`,
  `EventConcurrencyTests.CloseVsCancel…` y las dos `EventRepositoryTests.UpdateAsync_…`. Leen la
  base con un scope sin cuenta y el filtro esconde el evento. **Riesgo para la entrega:**
  `RaffleService.MaxAttendees = 5000` sigue en pie, así que arrancar con un padrón de 25.000
  devolvería `ATTENDANCE_TOO_MANY_ROWS` (lo mide A3).
- 2026-11-20: arregladas las 4 pruebas de tenancy. Fallaban porque fuera de una petición
  `ICurrentAccount.AccountId` es `Guid.Empty` (R6, falla cerrado) y el filtro de cuenta escondía
  el evento. Los arreglos están solo en las pruebas: `ActorStampingTests` y `EventConcurrencyTests`
  leen con `IgnoreQueryFilters()`, y `EventRepositoryTests` arma su contexto con la cuenta por
  omisión. `Events.Tests.Integration` completo: **735/735** en verde (sin `Scale`). A2 queda
  hecho. El tope `MaxAttendees = 5000` sigue sin cambiar.
- 2026-11-20: el tope de asistentes por sorteo (`RaffleService.MaxAttendees`) sube de 5000 a
  25.000, para que entre el padrón de Banreservas. También se cambiaron el mensaje de
  `ATTENDANCE_TOO_MANY_ROWS`, las descripciones de OpenAPI y las pruebas del borde (25.000 entra,
  25.001 no). El tope del webhook (5.000 por petición) es otra cosa y no se tocó. Unitarias:
  737/737. Integración del borde y OpenAPI: 46/46.
- 2026-11-20: Bloque B1 hecho (solo `frontend/e2e/`). `npx playwright test` en modo mock:
  **34/34** en verde (2,7 min); `npm run lint` 0 errores (3 avisos que ya estaban en `src/`);
  `npm test` 176/176. En `e2e/` no queda CRM, OPT, proveedores ni cotizaciones.
    - **Casi sin cambios:** `sorteo-entrega` (solo pasa por el menú Acciones y cambia un cargo de
      ministro por uno neutro).
    - **Adaptados:** `smoke` (landing `/` → Entrar → `/app` con Rifas en vivo, Agenda de eventos,
      Invitaciones y Marca y ajustes; barra lateral y menús sobre Rifas en vivo);
      `interruptores-funciones` (apaga Rifas en vivo › Historial de Ganadores, 404 para quien no
      administra, sobrevive a la recarga); `scanner` (check-in del padrón con `QR-NAV-…`, conteo
      51/51, la puerta entra desde `/app`, y la cola sin conexión del escáner del sorteo se manda
      sola al abrirlo); `scanner-camera` (arreglada una carrera: el código seguía en cuadro al
      cerrar la lista); `sorteo-acta`, `sorteo-firmantes`, `sorteo-reglas` (menú Acciones, pestaña
      Configuración, botón "Siguiente premio" y confirmar presencia). Lo común quedó en
      `e2e/sorteo.helpers.ts`.
    - **Borrado:** `mesas-sillas` (Invitaciones: la siembra ya no trae registrados ni los de
      `expedia.com`, y "Agregar mesa" ya no existe; las mesas quedan sin e2e).
    - **Nuevo:** `sorteo-recorrido` (crear sorteo → premios por CSV → padrón CSV con una fila sin
      nombre → iniciar → girar → recargar y el ganador sigue → completar → abrir el acta).
    - **Hallazgos para otro bloque:** el mock no arma el PDF del acta (`getFileContentUrl` devuelve
      un marcador de placehold.co), así que el e2e solo comprueba que el acta se abre. La cola sin
      conexión no se puede disparar en modo mock (el mock no usa la red): se prueba el envío de una
      cola ya guardada, no el encolado; eso queda para C3.2.
- 2026-11-20: Bloque B2 hecho. Comando: `cd frontend && node scripts/datos-prueba.mjs` (semilla
  fija; deja `padron-25000.xlsx`, `premios-10000.csv`, `padron-25.csv` y `premios-10.csv` en
  `frontend/datos-prueba/`, agregada a `frontend/.gitignore`). El padrón no entraba tal cual:
  "ID de empleado" y "Ubicación" no eran alias de `participantFile.ts`; se agregaron (`id de
empleado` → código, `ubicacion` → empresa) con su prueba unitaria. Probado en el mock
  (`npx vite --port 5199 --strictPort`, sorteo `ev-0001`): padrón 24.970 importados y 50 filas
  marcadas (sin nombre, correo inválido y código repetido), lectura 1,7 s e importación 3,4 s;
  premios 10.000 unidades agrupadas en 117 líneas y 16 rondas nuevas (20 en total), lectura 0,1 s
  e importación 1,0 s. Lint: 0 errores (3 avisos que ya estaban). Unitarias: 177/177.
- 2026-11-20: Bloque A3 hecho. `RaffleScaleTests` nunca había corrido: el cuerpo de crear el evento
  ya no era válido, el ETag se reenviaba sin `W/` y no había realm, así que cada giro pagaba ~0,6 s
  de reintentos contra un Keycloak inexistente. Se reescribió para medir las 7 filas de §3.3
  (aserciones blandas; imprime cada cifra al medirla; `SCALE_DOOR_SECONDS=600` da los 10 min de
  las puertas, que por omisión corren 60 s). Comando:
  `dotnet test events-service/Sorteo360.Events.Tests.Integration --filter Category=Scale`, en el
  contenedor `sdk:10.0` con Testcontainers. **Cifras de la laptop** (Docker Desktop, 7,6 GB, build
  Debug, base en otro contenedor detrás del proxy de puertos): la misma lectura sin cambios varió
  entre 0,3 s y 1,7 s de una corrida a otra. **Hay que repetir la medición en staging** antes del
  miércoles.

    | Operación                                    | Meta                             | 1.ª corrida (antes) | Corrida final           | ¿Pasa?                       |
    | -------------------------------------------- | -------------------------------- | ------------------- | ----------------------- | ---------------------------- |
    | Importar 25.000 participantes (una petición) | < 10 s                           | 18,0 s              | 11,7 s                  | no                           |
    | Listar el padrón                             | < 1,5 s                          | 1,88 s              | 1,41 s                  | sí                           |
    | Leer un sorteo con 10.000 premios            | < 1,5 s                          | 2,32 s              | 1,50 s                  | no (en el borde)             |
    | Cada giro (p50 / p95 de 100)                 | < 300 ms                         | 1.656 / 3.624 ms    | 570 / 916 ms            | no                           |
    | Check-in por QR o boleto (p50 / p95 de 200)  | < 100 ms                         | 52 / 144 ms         | 38 / 50 ms              | sí                           |
    | Acta en PDF con 10.000 premios               | < 30 s, sin quedarse sin memoria | 218 s               | 64,7 s (21,1 s aislada) | no; memoria sí (pico 1,1 GB) |
    | 5 puertas escaneando a la vez (60 s)         | sin errores 5xx                  | 0 en 2.956          | 0 en 4.171 (p95 113 ms) | sí                           |

    También se anotó, fuera de la tabla: iniciar (congela 25.000) 8,8 s; lote de 10 giros p50 2,3 s.

    **Lo que se cambió:**
    - **Giro:** `RaffleService.DrawAsync` ya no carga las rondas con los 10.000 premios antes y
      después de girar. Antes valida contra el sorteo solo (el repositorio da el mismo
      `PRIZE_NOT_FOUND`, bajo el bloqueo) y después lee solo ese premio con
      `IRaffleRepository.GetPrizeWithDrawsAsync`, que es nuevo. Con eso también se aligeran la
      anulación y la entrega, que usan la misma relectura.
    - **Acta:** el registro cronológico y el anexo se parten en tablas de 500 filas, cada una con su
      fila de títulos. MigraDoc pagina una tabla grande en tiempo más que lineal: 25.000 filas en una
      sola tabla tardaban 40 s; partidas en tablas de 100, 9 s. El anexo va en su propia sección
      (sigue empezando en página nueva y con la numeración de corrido). El PDF se revisó a ojo: el
      corte se ve limpio y no hay hojas en blanco. `NotarialRecordContent.RoundsOf` dejaba de buscar los
      giros de cada premio entre todos (10⁸ pasos con 10.000 de cada lado).
    - **Correos de los ganadores:** se mandaban dentro de `POST …/complete`, uno por ganador, y con
      10.000 eran 161 s del cierre. Ahora el endpoint los encola en `RaffleWinnerNotificationWorker`
      (canal en memoria, con la cuenta de quien completó) y salen después de responder. **Cambia el
      contrato:** la respuesta de `complete` ya no trae `winnerNotificationStatus`; se ve al releer el
      sorteo (en la pantalla aparece "—" hasta recargar). Si el proceso se cae a mitad, lo ya mandado
      queda con estado y el resto en nulo, como antes. `NotifyWinnersAsync` pasó a ser pública en
      `IRaffleService` y también dejó de ser cuadrática. Se actualizaron `events-service/CLAUDE.md`,
      `events-service/docs/raffles.md` y `docs/specs/raffles/03-evidence.md`.
    - **Pruebas:** `RaffleTestApi.CompleteAsync` espera los correos cuando sale bien. Las dos pruebas
      que leían el estado del correo en la respuesta ahora lo leen del sorteo releído. En las
      unitarias, `CompleteAsync_NotifiesNobody_WhenTheWriteCommits` es nueva y la de los correos pasa a
      `NotifyWinnersAsync`.

    **Verificación:** `Events.Tests.Integration` completo (sin `Scale`) **735/735**;
    `Events.Tests.Unit` **738/738**; build 0 errores. Todo en el contenedor `sdk:10.0`.

    **Riesgos que quedan (con su cifra de la laptop):**
    - **Giro: 570 ms p50 contra 300.** Lo que queda es leer los 25.000 congelados bajo el bloqueo en
      cada giro (~0,75 s perfilado, casi todo traer las filas). El frontend espera la respuesta antes
      de arrancar la animación, así que es tiempo muerto después del clic. Arreglo posible: guardar
      en memoria el bombo congelado (invalidándolo al reactivar o reabrir), o traer solo las columnas
      del bombo y después la fila del ganador. No se hizo ahora porque toca el corazón del sorteo
      notarial.
    - **Acta: 65 s en la corrida completa contra 30, aunque aislada dio 21 s.** La diferencia es la
      carga de la laptop en esa corrida. **El proxy corta a los 60 s:** `frontend/nginx.conf` no fija
      `proxy_read_timeout` (vale 60 s) y Caddy va delante en producción. Hay que subirlo a 300 s
      para `/v1`. Es de `frontend/` e `infra/`, fuera de esta sesión.
    - **Importar 25.000: 11,7 s contra 10.** Está cerca de la meta. El frontend ya manda en tandas de
      200 filas (B2), así que no hay una petición de 25.000 desde la pantalla.
    - **Leer el sorteo: 1,50 s, justo en el borde.** El proyector la repite y el ETag con 304 la
      abarata cuando no cambió.
    - **Keycloak en cada giro y lectura:** `KeycloakRaffleOperatorDirectory` pide el nombre del
      operador sin caché. Con Keycloak lento o caído, cada giro paga los reintentos (~0,6 s medidos).
      Arreglo posible: caché de los nombres resueltos para las respuestas (no para el acta).

- 2026-11-20: Bloques P1 hechos: B3, B4 y B5. Datos nuevos de Robert: Banreservas sin check-in
  (padrón desde una base de datos, todos participan); patrocinadores opcionales pero guardados en la
  base; dos reuniones de demo con ejecutivos la semana del 23.
    - **B3 patrocinador:** campo "Patrocinador (opcional)" al agregar premio y columna
      **Patrocinador** en la importación de premios (`premioFile.ts`, alias `patrocinador`,
      `patrocinado por`, `sponsor`, `auspiciador`). **Backend:** `prizes/import` ahora acepta
      `sponsorName` por fila (request, DTO, servicio y validador de 200) y lo persiste; antes solo lo
      aceptaban el alta y la edición. Prueba de integración
      `ImportPrizes_PersistsTheOptionalSponsorName`. Se ve en la lista de premios ("Patrocina: …"),
      separa grupos y sale en el tablero como "Cortesía de …" (el acta ya lo imprimía). B3.2 y B3.3
      ya existían; se corrigió el texto de la regla a "un premio por departamento en cada ronda".
    - **B4:** "No se presentó" en la consola del tablero (anula con `absent` y saca la fila del
      proyector); el tablero sortea por `draw-batch` (cae premio por premio si el servicio no lo
      tiene; un 409 parcial muestra los que salieron); la ruleta pide `?limit=36` y muestra el total
      real; el detalle del sorteo pide `?limit=1` porque solo usa el conteo.
    - **B5:** `camposVisibles.ts` (puro, con pruebas) + tarjeta "Datos del ganador en pantalla" en
      Configuración (solo borrador, con vista previa). Aplicado en el tablero, la tarjeta del ganador
      y el proyector. **Falta:** la ruleta/nombres pasando (siguen con el nombre del bombo) y el
      historial. **Backend:** `PrizeDrawSummary` suma `winnerLocation`, `winnerFirstName` y
      `winnerLastName` desde el padrón. Padrón: "Ubicación/Sucursal/Oficina/Localidad/Sede" van a
      `location` (ya no a empresa); sin columna de departamento, la ubicación hace de área.
    - **Pedido de Robert:** en el tablero, la columna del premio pasa de 22 % a 36 % y los ganadores
      quedan más a la derecha, como la plantilla de Banreservas.
    - Verificación: frontend tsc 0 errores, lint 0 errores (3 avisos viejos), `npm test` 183/183.
      Backend build 0 errores, unitarias 738/738, integración (Review/Security, OpenAPI,
      PrizeSponsor, BatchDraw, Database) 99/99; integración completa sin `Scale`: 736/736.
- 2026-11-20: **Modo proyector como control remoto** (pedido de Robert: la ventana del proyector
  repetía la misma pantalla que la consola). Ahora el proyector (`/proyector/:eventId`) solo
  muestra resultados y la consola detecta que está abierto por `BroadcastChannel`
  (`useProyectorConectado`: la consola manda `ping`, el proyector contesta `hola` y avisa `adios`
  al cerrarse). Con proyector: el tablero no se repite en la consola (queda "Control remoto" con
  Sortear, "No se presentó", "Ver lo que ve el público" plegado, y Enter/espacio sortean desde
  cualquier parte); en la ruleta clásica el título se achica, la ruleta queda como vista previa
  chica y hay botón "Proyector" en la barra. Al cerrar el proyector la consola vuelve sola a la
  pantalla completa. Probado en modo mock con dos ventanas (capturas). Lint 0 errores, `npm test`
  183/183, Playwright 34/34 (se ajustó `sorteo-reglas` al nuevo texto de la regla).
- 2026-11-21: **Simulación para demos** (pedido de Robert): Premios → Agregar → "Simular 100
  empleados y 52 premios" (solo en borrador, con confirmación). Carga 100 empleados de prueba
  (todos presentes, con nombre/apellido, ID, departamento y ubicación), 50 premios en una ronda
  nueva (25 bonos 5,000, 15 de 10,000, 7 canastas con patrocinador, 3 tablets) y 2 premios
  principales con foto dibujada en el navegador (sin internet) en otra ronda al final, que el
  tablero sortea uno a uno. Usa las rutas reales (padrón, `prizes/import`, foto), así que sirve en
  modo demo y contra el servidor. `features/sorteo/simulacion.ts`. Probado en mock hasta sortear un
  principal en el tablero.
- 2026-11-21: **Revisión de fallos** (barrido de pantallas en modo mock, accesibilidad, código
  muerto, infraestructura). Arreglado: enlace roto "Casos de éxito" del portal público (404) y
  `proxy_read_timeout 300s` en `/v1/` de `frontend/nginx.conf` (el acta grande pasaba de 60 s).
  Pendiente, sin tocar: ver el resumen de la sesión (código muerto en `components/ui` y
  `features/publico`, scripts heredados con CRM/MiTur, CI que no corre en `development`, campos
  sin etiqueta). Playwright 34/34 (una prueba de interruptores falló una vez con la laptop cargada
  y pasó sola al repetir).
- 2026-11-21: **Corrección de lo hallado en la revisión.**
    - Scripts: `postgres-isolation.sh` sin la base/login del CRM y con `POSTGRES_USER` por omisión
      `sorteo360`; `postgres-certs.test.sh` con imagen/volúmenes `sorteo360` y la guía nueva;
      `certs.sh` (CA "Sorteo360 PostgreSQL CA" para entornos nuevos) apunta a
      `docs/deploy-sorteo360.md` §7, sección nueva sobre el certificado interno y qué hacer si su
      renovación falla. Fuera las referencias PGTI/MiTur de `infra/postgres-setup` y `roles-parity.sh`.
    - Código muerto: borrados 18 archivos sin uso (12 de `components/ui`, 3 de `features/publico`,
      `lib/dates.ts` con su prueba, `lib/search.ts`), 17 funciones exportadas sin uso (y
      `lib/format.test.ts`, que solo probaba dos de ellas) y las dependencias `pdfjs-dist` y
      `recharts`. `tsc --noUnusedLocals` limpio.
    - Accesibilidad: nombre en el botón de menú del celular (`aria-expanded`), en las flechas del
      calendario público y etiqueta en 20 campos (buscadores, filtros de tipo y fecha, registros por
      página, enlaces del logo). Re-barrido de las 40 pantallas: 0 controles sin nombre, 0 páginas
      rotas, 0 errores de JS.
    - Backend: 0 avisos de compilación (tipo de contenido nulo en `IUploadPolicy`, pruebas de
      notificaciones con `ShouldNotBeNull()` y el constructor nuevo de Testcontainers). Arreglada
      también `CheckInRealmTests` de convocatorias, que fallaba desde que existe `account_admin`.
    - Prueba inestable: `interruptores-funciones` recargaba antes de que el cambio optimista se
      guardara; ahora espera el estado guardado (6/6 seguidas).
    - Verificación: frontend tsc/lint 0 errores, `npm test` 174/174, build OK, Playwright 34/34.
      Backend: Platform 169, Events 738, Notifications 217, Convocatorias 540 (unitarias); integración
      de archivos/imágenes 81/81 y de envíos 16/16.
- 2026-11-23: D1.1 y D1.2 hechos (D1.3 espera a Docker). **D1.1:** `docs/deploy-sorteo360.md`
  §6.1 nueva: borrar los 5 usuarios demo con `kcadm.sh` dentro del contenedor (sin dominio ni
  consola), con búsqueda exacta, comprobación y limpieza de la sesión; §3 apunta ahí. No se hizo
  un realm de producción aparte: el realm se importa una vez y borrarlos es un paso. **D1.2:** en
  `.env.prod.example` están todas las variables de §4.2 y las que exige `docker-compose.prod.yml`.
  El registro sale apagado con `SIGNUP_ENABLED=false`, que el compose pasa como
  `VITE_SIGNUP_ENABLED` (se aclaró en el ejemplo y en la tabla de §4.2). Cambios: perfiles por
  omisión `events,notifications,frontend` (Banreservas); SMTP sin SendGrid por omisión (proveedor
  por decidir); `SENDGRID_EVENT_WEBHOOK_ENABLED=false`, porque con `true` y otro proveedor cada
  envío queda esperando noticias de entrega que no llegan; nota de que
  `CONVOCATORIAS_SERVICE_CLIENT_SECRET` es obligatoria aunque convocatorias esté apagado.
  Los comandos de `kcadm` no se probaron: Docker estaba apagado. Probarlos en staging o en C1.
- 2026-11-23: D1.3 a medias. `roles-parity.sh` OK (24 roles, Alpine); `check.sh --compose` OK
  (22 + 12); `--backend` OK (Platform 169, Events 738, Convocatorias 540, Notifications 217).
  `--frontend` falló en `npm ci` con EPERM: el servidor de pruebas de Playwright y el explorador
  de Vitest del editor tenían abierto `lightningcss.win32-x64-msvc.node`, y `node_modules` quedó a
  medio borrar. **Hallazgo para C1:** los 5 usuarios demo del realm no tienen el atributo
  `account_id`, así que `events-service` les respondería `403 ACCOUNT_NOT_ACTIVE`. Ambos quedan
  en el Bloque D3. No se borró ningún usuario de Keycloak (no había contenedores corriendo) ni se
  hizo commit.
  **Próxima sesión, en este orden:** D3.1 → D3.2 (si Robert lo aprueba) → C1 → C3, con Robert, en
  el ambiente dev. En C1 probar también los comandos `kcadm` de `docs/deploy-sorteo360.md` §6.1,
  pero sobre una copia: borran los usuarios demo que C1 necesita.
- 2026-11-24: D3.1 y D1.3 hechos. El 2026-11-23 hubo un ensayo con el equipo del banco, en local
  con un túnel de Cloudflare. Antes de `npm ci` se detuvieron 3 servidores de prueba de Playwright,
  el explorador de Vitest y 2 servidores de Vite (`npm run dev` y `:5199`), que tenían abierto
  `node_modules`. `npm ci`: 295 paquetes, sin EPERM (`npm audit` marca 21 vulnerabilidades: 2
  críticas y 7 altas, sin revisar). `bash scripts/check.sh --frontend`: **OK**. Build en 1 min 3 s,
  lint con 0 errores y 2 avisos que ya estaban, Prettier limpio, `npm test` 178/178. Hay que volver
  a levantar Vite (`npx vite --port 5199 --strictPort`) si el túnel lo necesita. Sigue **S1**.
- 2026-11-24: Bloque D4 hecho, sin commit. `ci.yml` corre también en push a `development` y tiene
  un job `e2e` nuevo (`npm ci`, `npx playwright install --with-deps chromium`,
  `npm run test:e2e` en modo mock, que levanta Vite solo en `:5199`). No se probó en un runner:
  se verá en el primer push. Las pruebas de integración con Docker siguen sin decidir.
- 2026-11-25: **Exclusión en lote** hecha, sin commit, en la rama `feat/exclusion-en-lote`
  (`plans/exclusion-en-lote.md`, pasos 0–6). Paso 0: ya no hay correos `@sorteo.local`; la
  identidad es `identity_key` (correo, o `id:` + ID) y la migración `RemoveSyntheticEmails` la
  arma sobre los datos viejos (probada sobre una copia de la base local: 14.073 filas, todas a
  `id:`, ninguna `legacy:`; también se probó el `Down`). Una fila sin correo ni ID se rechaza
  (`missing_email_and_id`). El aviso al ganador sin correo queda en `no_recipient` (no se creó
  `skipped_no_email`). Endpoint `POST …/attendees/overrides/bulk-exclude`, pantalla «Excluir en
  lote» y e2e nuevo. El mock pasó a `sorteo360.mock.state.v4`. Falla previa, no de este bloque:
  `RaffleDrawnSetupEndpointsTests.UpdateRaffle_Returns204WithTheNewRules…(False, False)`.
- 2026-11-25: sin commit, nada desplegado.
    - **502 de convocatorias en eventos:** el servidor (`app.169-58-108-73.sslip.io`) corre sin
      convocatorias-service y la página del evento le pedía campañas igual. Ahora esas lecturas exigen
      el interruptor Invitaciones (`useConvocatoriasDisponible`) y la pestaña se oculta. En el servidor
      hay que apagar Invitaciones después de desplegar.
    - **Ganadores:** columna Código / ID en vez de Correo, "Anular ganador" en el menú Acciones, y
      paginación de 50. **Participantes:** paginación de 50 en todos los filtros.
    - **Pasar no ganadores a otro sorteo** (Participantes → Más): carga en un sorteo en borrador, y
      reemplaza su padrón, a quienes no tienen premio vivo (`noGanadores.ts`).
    - **Memoria:** límites en `docker-compose.prod.yml` (events 2 GB, convocatorias 768 MB,
      notifications 512 MB). Hay que recrear los contenedores en el servidor.
    - **Sorteos vinculados** (enmienda a ADR-0022): `raffle.linked_event_id` (migración
      `AddRaffleLinkedEvent`), quien ganó en un sorteo del mismo grupo queda fuera del bombo (motivo
      `won_in_linked_raffle`, cuenta `excludedByLinkedRaffle`), bloqueo del grupo al girar, el acta
      nombra los vinculados, tarjeta "Sorteos vinculados" en Configuración, y el mock igual.
      Verificación: events unitarias 747/747, integración 761/761 (6 nuevas en
      `RaffleLinkEndpointsTests`); frontend `npm test` 191/191, Playwright 33/33.
- 2026-11-25 (después): lo que faltaba de los sorteos vinculados, sin commit. El cruce de ganadores
  vinculados es también por ID de empleado (correo en un padrón, solo ID en otro); la tabla de
  participantes muestra "Excluido · Ganó en un sorteo vinculado" antes de girar (motivo
  `won_in_linked_raffle`, no se puede incluir a mano); "Nuevo sorteo" permite vincular al crear.
  En el portal, "Acceder al módulo" pasa a un botón "Acceder" bajo una línea divisoria. Pruebas:
  integración nueva por ID, mock y e2e `sorteo-vinculados`; Playwright 34/34, `npm test` 191/191.
- 2026-11-26: sin commit. Robert cargó en el servidor 15.000 participantes y 2.000 premios sin
  problema. Hecho:
    - **Memoria:** `sorteo360-frontend-1` es un contenedor del compose de desarrollo (proyecto
      `sorteo360`), no de producción (`sorteo360-prod`). Se agregaron límites también en
      `docker-compose.yml` (events 2 GB, convocatorias 768 MB, notifications 512 MB, frontend
      256 MB, postgres 1,5 GB, keycloak 1 GB).
    - **Panel de usuarios** (Administración → Usuarios, rol nuevo `users:manage`): listar, crear con
      contraseña temporal y rol, activar/desactivar y contraseña temporal nueva, por la Admin API de
      Keycloak y solo dentro de la cuenta (`account_id`). Nadie da un rol mayor que el suyo.
    - **Borrar eventos y sorteos** (rol nuevo `events:delete`): `DELETE /v1/events/{id}` hace
      soft-delete del evento y con él su sorteo, en cualquier estado. Un borrador se sigue borrando
      solo, sin el evento.
    - **Seguridad:** pendiente 3 (un reenvío ya no devuelve el QR), pendiente 1 mitigado
      (`account_admin` sin convocatorias ni check-in), consola de Keycloak cerrada en Caddy salvo
      `KEYCLOAK_ADMIN_ALLOWED_IPS`, cabeceras en el dominio de autenticación, cliente `sorteo360-app`
      sin localhost en producción y con PKCE S256. En el servidor se aplica con
      `bash scripts/keycloak-endurecer.sh` (probado contra un Keycloak 26.6 desechable, dos veces).
    - Pruebas: events integración 768/768 y unitarias 747/747; convocatorias unitarias 542/542 y las
      de registro público 38/38; frontend `npm test` 191/191, Playwright 34/34 + 2 nuevas.
      **Convocatorias integración tiene 8 fallos** fuera de lo tocado (prefijo `REF-`, OPT/CRM,
      rate limiting, lista de políticas): no se revisaron.
- 2026-11-26 (después): rendimiento y mejoras, sin commit.
    - **Giro:** la lista congelada se guarda en memoria y se valida en cada giro contra la base
      (cuántas filas y el `xmin` más alto de `raffle_attendee`), así que nunca se gira sobre una copia
      vieja. Los nombres de operador de las respuestas tienen caché (10 min; 30 s si Keycloak no
      sabe); el acta sigue leyendo en vivo. Escala en la laptop: **cada giro p50 157 ms, p95 296 ms**
      (antes 570 / 916). El resto de las cifras salió peor que en A3 (importar 29,7 s, padrón 2,6 s,
      check-in p50 105 ms, lectura 2,2 s) con el stack de desarrollo corriendo al lado: repetir en el
      servidor. El acta no llegó a medirse en esta corrida.
    - **B5.5:** la ruleta y los nombres pasando siguen el modo de nombre de los campos visibles
      (`eligible` trae `firstName`/`lastName`). El historial no muestra nombres: no aplica.
    - **Pasar no ganadores:** casilla, marcada por omisión, para dejar fuera a los excluidos a mano.
    - **Mock:** los sorteos vinculados cruzan también por ID de empleado, como el servicio.
    - **D2.1:** aviso de "Histórico (PGTI)" en los tres `BUILD-ORDER.md`. Lint del frontend limpio.
    - Pruebas: raffles integración 437/437, unitarias 747/747; frontend 194/194, Playwright 36/36.
    - **No hecho:** B6/B7 (uso del plan y "Mi plan"), que solo hacen falta si se abre el registro.

- 2026-12-01: se anotó lo pendiente para después del sorteo de Banreservas (bloques E1–E3, arriba de todo). Hechos desde el 2026-11-28 y ya en `development`: verde menta por omisión y login de Keycloak con el logo nuevo (`62ee04c3`); reiniciar sorteo, marco dorado, adornos y nombres en dos líneas (`cbb352a8`).
- 2026-12-09: endurecimiento del backend, sin commit ni despliegue. Límite anónimo por superficie
  (`PublicRateLimits`): antes cinco superficies compartían 10/min por IP y el portal del proveedor
  gastaba una por foto. Ahora, lecturas/escrituras por minuto: cuentas y demo 10/10, portal 600/60,
  inscripción a sesiones 300/30, sorteo rápido 30/10; IPv6 por /64; el 429 trae `RATE_LIMITED` y
  `Retry-After`. El portal rechaza un ID sin letras ni números. Corregidas 3 pruebas viejas (ruta
  `reset` de la rifa y dos de límite en convocatorias). Con Docker: events 869 unitarias y 795/795
  de integración; T4.1 de `tareas-2026-12-08.md` (suite completa contra Postgres) queda hecho.
- 2026-12-09 (después): inscripción pública a sesiones: quien no está en la lista ya no se agrega al
  padrón si la sesión está llena o choca de horario (870 unitarias). **Por decidir (Robert):** una
  inscripción pública exitosa sigue agregando a un desconocido al padrón, o sea a la tómbola (sin
  check-in obligatorio) y a la lista de la puerta, aunque el evento no tenga `walk_ins`.
- 2026-12-09 (decidido por Robert, opción 1): el formulario público de sesiones respeta la lista
  cerrada: un desconocido solo se agrega si el evento tiene `walk_ins` ("Registro en la puerta").
  Aplicado en el servicio y en el mock. events 873 unitarias y 797/797 de integración. **Al
  desplegar:** activar `walk_ins` en los eventos con inscripción abierta al público.


---

## Tareas del 2026-12-08 (tareas-2026-12-08.md)

### Tareas pendientes al 2026-12-08 (para la próxima sesión)

Bloques para tomar de a uno. Cada uno dice qué hay que hacer, dónde, cómo se sabe que quedó y de qué
depende. Leer antes `CLAUDE.md` (raíz), `frontend/CLAUDE.md` y `events-service/CLAUDE.md`: las
reglas de esos archivos mandan.


#### Estado al empezar

El último commit es `a81969c8` (en `development`, ya en GitHub; Robert todavía no lo desplegó).
Después de ese commit hay **trabajo a medio hacer, sin commit** (bloque T1).

---

#### T1. Terminar el registro en la puerta de quien no está en la lista (a medias)

**Pedido de Robert:** "potenciar el check-in contra registro autorizado para asistentes y
proveedores". Se eligió: lista cerrada por omisión (solo entran los autorizados) y, si el evento
lo activa, la puerta puede registrar a alguien nuevo con nombre e ID.

**Ya hecho (sin commit, compila, pruebas unitarias en verde):**
- Backend: módulo `walk_ins` en `EventModule` (`Core/Events/EventType.cs`). A diferencia del resto,
  un evento sin lista de módulos NO lo tiene.
- `DoorService.WalkInAsync` (`Core/Doors/Doors.cs`): exige `walk_ins`, si el ID ya está solo
  registra la entrada, si no lo agrega con `ImportAsync(source: "door")` y registra la entrada.
  Error nuevo `DOOR_WALK_INS_CLOSED` (409). `IDoorRepository.ModulesOfAsync` en `DoorRepository`.
- Ruta `POST /v1/events/{eventId}/door/walk-in` (`check-in:write`), `DoorWalkInRequest`.
  `DoorStaffAccessTests` ya la incluye. Dos pruebas nuevas en `DoorServiceTests`.
- Frontend: tipos (`EventoModulo` con `'walk_ins'`, `DoorWalkInRequest`, código
  `DOOR_WALK_INS_CLOSED`), etiqueta en `labels.ts`, `doorWalkIn` en `client.ts` y `http.ts`, y en el
  mock (`doorWalkIn` y la importación separada en `importarPadron` sin control de rol).
- **No se verificó** `npx tsc -b` después de los últimos cambios del frontend: correrlo primero.

**Falta:**
1. `frontend/src/features/sorteo/tiposDeEvento.ts`: agregar `walk_ins` a `MODULOS` ("Registro en
   la puerta": la puerta puede agregar a quien no está en la lista; sin esto, la lista es cerrada).
   `usaModulo` debe tratar `walk_ins` como apagado cuando `modules` es nulo.
2. `CrearEventoAsistente.tsx`: mostrar el `walk_ins` solo debajo de "Control de entrada".
   `ResumenEvento.tsx` (`ModulosEvento`): la lista por omisión de un evento viejo no debe incluir
   `walk_ins`.
3. `PuertaPage.tsx`:
   - Con `not_found` en una puerta que no es de proveedores: si el evento tiene `walk_ins`, botón
     "Registrar en la puerta" con un formulario corto (nombre, ID prellenado con lo leído si parece
     un ID, correo opcional) que llama a `api.doorWalkIn` y muestra el resultado como cualquier
     entrada. Sin `walk_ins`: texto claro "No autorizado: no está en la lista del evento".
   - Textos: `entered` → "Autorizado: entró"; `not_found` → "No autorizado".
   - Arriba, el conteo "Entraron X de Y" con `api.doorSummary` (refresco cada 15 s; la puerta
     tiene permiso).
   - Los módulos salen de `evento.modules` (ya se lee el evento con `useEvento`). Si la puerta es
     de un sorteo hijo, el servicio decide igual: mostrar su error si responde 409.
4. Prueba Playwright en `e2e/sorteo-eventos.spec.ts` o una nueva: evento con lista cerrada
   rechaza; con `walk_ins` registra a alguien nuevo y después aparece en Participantes.
5. Documentar en `events-service/CLAUDE.md` (sección "Doors, connectors and vendors").

**Nota:** el registro en la puerta no pasa por el tope del plan (`EnforceParticipantPlanLimitAsync`
vive en el endpoint de importación). Decidir si se aplica también acá.

**Listo cuando:** build, lint, `npm test`, unitarias del backend, las de rutas y Playwright en verde.

---

#### T2. Sorteo creado dentro de un evento: vinculado por omisión

**Pedido:** "si el sorteo se crea dentro de un evento, por defecto está vinculado a ese evento".

Hoy, al crear desde la ficha del evento, el sorteo nace hijo del evento (`parentEventId`) y
vinculado a sus hermanos (`LinkedEventId = padre`). Pero el modal deja cambiar el evento a
"Ninguno (sorteo suelto)" y muestra el selector de "Crear nuevo / Vincular a evento existente".

**Hacer** (`frontend/src/features/sorteo/components/NuevoSorteoModal.tsx`):
- Con `eventoPadreId` (abierto desde la ficha), mostrar el evento como texto fijo, sin selector, y
  esconder el selector "Crear nuevo evento y sorteo / Vincular a evento existente".
- Desde `/sorteo/sorteos` (sin evento) se mantiene como está.
- Actualizar `e2e/sorteo-eventos.spec.ts`, que hoy comprueba el selector `Evento`.

---

#### T3. Varios sorteos en un evento: ¿la misma persona puede ganar en más de uno?

**Pedido:** "si un evento tiene varios sorteos, por ejemplo uno en el salón A y otro en el salón B,
definir si la misma persona puede ganar en ambos".

La regla ya existe por sorteo: un hijo con `linkedEventId = padre` no repite ganadores con sus
hermanos; con `linkedEventId = null` sí puede repetir. Se ve en Configuración del sorteo
(`SorteosVinculadosCard`, casilla "Un premio por persona en todo el evento").

**Hacer:**
1. En la pestaña Sorteos de la ficha del evento (`EventoSorteoDetailPage.tsx`), una decisión del
   evento: "Quien gana en un sorteo no participa en los demás (recomendado)" o "Puede ganar en más
   de un sorteo". Mostrar el estado actual (todos vinculados, ninguno o mezclado) y al elegir,
   aplicar a todos los sorteos del evento con `api.updateRaffle(eventId, toUpdateRaffleRequest(sorteo, { linkedEventId }))`
   (`padre` o `null`). Solo se cambia en sorteos en borrador; avisar cuáles no se pudieron.
2. En `NuevoSorteoModal`, con evento padre y si el evento ya tiene sorteos, mostrar la misma
   pregunta con la opción actual del evento por omisión.
3. Revisar en el mock (`linkedWinnerKeys`) y en el servicio que la regla cruzada funcione cuando
   unos sorteos están vinculados y otros no, y dejar una prueba.
4. Prueba Playwright: dos sorteos, permitir repetir, y que el ganador del primero siga en la tómbola
   del segundo.

---

#### T4. Verificar con base de datos y desplegar (necesita Docker y a Robert)

1. Encender Docker y correr `dotnet test events-service/Sorteo360.Events.slnx` completo. Hay 11
   migraciones desde el 2026-12-07 que nunca corrieron contra Postgres (`AddEventParent` …
   `AddEventSetupAndRaffleKind`). Corregir lo que falle.
2. Escribir pruebas de integración para conectores, proveedores (portal anónimo, fotos y
   documentos con `FindVendorFileAsync`), solicitudes de demo y registro en la puerta.
3. Robert: respaldo de la base en Contabo y desplegar (`docs/deploy-sorteo360.md`). Confirmar
   `CONNECTORS_SECRET_KEY` en `.env.prod`.

---

#### T5. Correos en producción (decisión de Robert + trabajo)

En Contabo solo corren frontend, events-service, Keycloak y Postgres. Sin `notification-service`
no salen: el enlace del portal del proveedor, la activación de cuentas ni el aviso al ganador (la
app no se cae: avisa y el enlace se copia a mano).

1. Robert elige proveedor SMTP y remitente (SPF, DKIM, DMARC).
2. Levantar `notification-service` en Contabo (`docker-compose.contabo.yml`) con su base.
3. Aviso por correo al equipo cuando llega una solicitud de demo (hoy solo se guarda en
   `demo_request`): un notificador como `VendorPortalNotifier` con la dirección en configuración.

---

#### T6. Endurecer producción (bloque E1 de `plans/bloques-pendientes.md`)

- E1.1 Confirmar que no quedan contenedores del stack de desarrollo en Contabo (contraseñas
  `localdev`).
- E1.2 Revisar si `events.branding_setting` tiene el azul viejo `#0d3b7d`.
- E1.4 Guardar las claves de Data Protection de events-service en un volumen (hoy se regeneran en
  cada despliegue).
- E1.5 Bajar la caché del tema de Keycloak (30 días). Confirmar que el favicon nuevo
  (`infra/keycloak-themes/sorteo360/login/resources/img/favicon.ico`) sale en el login.
- Seguridad: `docs/security-audit-2026-11.md` marca como corregidos los pendientes 3 y 6 y el 1
  como mitigado, pero S1.5 en `bloques-pendientes.md` sigue abierto. Verificar y cerrarlo.
- Portal del proveedor: cada foto reemplazada deja su archivo; poner tope de espacio por
  proveedor.

---

#### T7. Diseño (después de T1 a T3)


1. Rediseño visual de `SesionesCard`, `PuertasCard` y `ProveedoresCard` (hoy solo cambió el orden
   y las pestañas de la ficha del evento).
2. Pase de diseño del landing (`features/landing/LandingPage.tsx`) con `design-taste-frontend`.
3. E3.1: escala de radios y colores en variables (46 colores y 23 radios sueltos).
4. E3.2: cargar con `lazy` los modales de `SorteoDetailPage` y `CampanasPage`.

---

#### T8. Lo que queda del módulo viejo de PGTI

Ya se aprovecharon los estados del evento (iniciar, cerrar, cancelar) en Resumen.

1. Portada del evento: el servicio ya guarda imágenes (`uploadEventoImage`, `EventoImage`);
   mostrarla en la lista de `/eventos` y en la ficha, con subir y quitar.
2. Calendario de eventos (se borró `features/eventos/CalendarioPage.tsx`; está en git antes de
   `a81969c8`): decidir con Robert si vuelve como vista de `/eventos`.
3. Limpieza: componentes sin uso en `frontend/src/features/eventos/`, el módulo `events` de
   `auth/roles.ts` con permisos de cotizaciones, y en el backend cotizaciones, CRM y "service
   suppliers". Preguntar a Robert antes de borrar del backend.

---

#### T9. Deuda para el próximo cliente (bloque E2)

- E2.1 Guardar los ajustes del tablero en el servidor (hoy en el `localStorage` de la laptop).
- E2.2 Logo de la libreta configurable (hoy fijo en Banreservas, `LOGO_LIBRETA` en `tablero.ts`).
- E2.3 Decidir si el reinicio del sorteo queda en la bitácora.
- E2.4 Pasar los logos por omisión del servidor a `Sorteo360-logos/` y quitar la traducción.

---

#### T10. Producto (P2)

- B6 Uso del plan ("18 de 25 participantes") y avisos de tope.
- B7 "Mi plan" y aprobación de planes por `platform-admin`.
- D2.2 Actualizar las imágenes base del `frontend/Dockerfile`.

---

#### Decisiones que esperan a Robert

1. Revisar los 14 tipos de evento y 6 tipos de sorteo propuestos
   (`features/sorteo/tiposDeEvento.ts`, `tiposDeSorteo.ts`; para un tipo nuevo también la clave en
   `EventType` o `RaffleKind` del servicio).
2. Proveedor SMTP y remitente (T5).
3. Si `convocatorias-service` corre en Contabo.
4. Si el registro en la puerta respeta el tope del plan (T1).
5. Usuarios demo con `account_id` (D3.2).
6. Datos legales (`legalDatos.ts`) y abogado.
7. Dominio propio: los pasos están en la conversación del 2026-12-08 (DNS, sitios de aaPanel,
   `APP_DOMAIN`/`AUTH_DOMAIN`, reconstruir y `bash scripts/keycloak-endurecer.sh`).
8. Qué hacer con `frontend/public/linea grafica br/`.

#### Orden sugerido

T1 → T2 → T3 (cortos y ya empezados) → T4 → T5 → T6 → T7 → T8 → T9 → T10.


---

## Plataforma para cualquier evento (checkin-puertas-presencia.md)

### Plan: Sorteo360 para cualquier evento (después de Banreservas)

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


#### Lo que ya existe (punto de partida)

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

#### Orden propuesto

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

#### Bloque 0: diseño de la pantalla, guardado en el sorteo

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

#### Bloque 1: nombre de la ronda


**Tareas:**

- `tablero.ts`: agregar `rondaNombre` a `GrupoPremios` (desde `ronda.name`) y a `EstadoTablero`.
- `TableroConsola`: el `<option>` del grupo muestra el nombre.
- `TableroGanadores`, en los tres lugares:
  - la pastilla "RONDA 01", que crece con `useCabe`;
  - "Ronda No. 1";
  - "Ronda 1:" de la libreta.
- `SorteoEjecucionPage` y su proyector: el mismo criterio.

**Prueba:** unitaria de `agruparPremios`.

#### Bloque 2: presencia hasta 5 minutos

- **Dónde vive el tiempo:** `Raffle.PresenceSeconds` (15–300, por defecto 60), con su migración,
  DTO, `types.ts`, el mock y el formulario donde se activa "Confirmar presencia en sala". Así deja
  de vivir en `localStorage`.
- **Tiempos que se ofrecen:** 0:30, 1:00, 1:30, 2:00, 3:00, 4:00 y 5:00.
- **Validación:** un 400 con `errors` en el backend y la misma regla en el mock.

#### Bloque 3: ganadores sin confirmar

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

#### Bloque 4: puertas con nombre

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

#### Bloque 5: la puerta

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

#### Bloque 6: conectores con sistemas del cliente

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


**Pruebas:**

- Integración contra un servidor falso: mapeo, autenticación, timeout y SSRF.
- Ejemplos listos en la documentación de la API (Scalar).


#### Bloque 7: landing público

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

#### Bloque 8: clientes, eventos y sorteos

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

#### Bloque 9: control remoto y pantalla del premio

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


**Pruebas:**

- Unitarias del token: caducidad, alcance y revocación.
- Concurrencia de dos sorteos al mismo tiempo.
- Playwright con tres páginas: el móvil sortea, la pantalla del premio cambia y la de ganadores
  muestra al ganador.

#### Bloque 10: seis formatos nuevos de pantalla

Se suman a ruleta, nombres pasando, tablero clásico y libreta, y cada sorteo elige uno de los 10
en su paso "Pantalla". Todos son diseños propios y todos
cumplen lo mismo:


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

#### Bloque 11: registro y acceso de proveedores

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

#### Preguntas que quedan

Ninguna que frene el inicio. Se decidirá al construir:

- el `idDisplay` y el `detailField` por defecto (propuesto: los últimos 4 y el departamento);
- si "Sorteo de niños" y casos parecidos necesitan un padrón propio dentro de un evento, o basta
  con el segmento.


---

## Exclusión en lote (exclusion-en-lote.md)

### Plan: exclusión en lote de un sorteo (ganadores de otro sorteo o archivo importado)

Estado: **hecho (2026-11-25), sin commit** · Redactado el 2026-11-24 · Rama de trabajo: `feat/exclusion-en-lote`
(sale de `development`).

#### Qué se quiere

En el sorteo B, antes de arrancarlo, el operador saca del bombo a un grupo de personas en una sola
acción. Hay dos fuentes:

1. **Ganadores de otro sorteo**: elige el sorteo A (otro evento de la misma cuenta) y todos los
   ganadores **vivos** de A quedan excluidos en B. Un ganador anulado no se llevó nada y no cuenta.
2. **Archivo importado**: un Excel/CSV/TXT con emails o códigos de empleado.

Cada persona excluida se puede volver a meter una por una con el "quitar exclusión" que ya existe.
Regla de negocio: **quien ganó en un sorteo de la fiesta no gana en otro.**


#### Lo que ya existe (no reconstruirlo)

- **Exclusión manual de a uno**: `AttendeeOverride` (`events-service/Sorteo360.Events.Core/Raffles/AttendeeOverride.cs`),
  decisión `excluded`, identidad = **email normalizado**. Endpoints `POST/DELETE
  /v1/events/{eventId}/raffle/attendees/overrides` (`RaffleEndpoints.cs:142-160`). Servicio
  `RaffleService.SetOverrideAsync` / `RemoveOverrideAsync` (`RaffleService.cs:1085-1118`).
- Las decisiones solo se escriben con el sorteo en **borrador** (`LoadDraftForWriteAsync`; si no,
  `409 RAFFLE_NOT_DRAFT`). Al arrancar, el bombo se congela.
- `SetOverrideAsync` exige que la persona esté en la lista de la puerta del evento
  (`FindAtTheDoorAsync`). La versión en lote **no falla** por eso: la salta y la informa.
- El bombo ya respeta las exclusiones: `Qualification.Classify` → motivo `manually_excluded`.
- El padrón del evento es `raffle_participant`, con índices únicos por `(event_id, email_normalized)`
  y `(event_id, employee_code)`, así que un código de empleado se traduce a email dentro del evento.
- El frontend ya lee archivos de participantes: `frontend/src/features/sorteo/participantFile.ts`
  (+ `participantFile.test.ts`), usado por `CargarParticipantesModal.tsx`.
- La tabla `ParticipantesTable.tsx` ya muestra `manually_excluded` y el quitar de a uno.

---

#### Pasos

Orden: **0** primero (cambia la identidad de la que dependen todos). Después **1 → 2 → 3** y
**4 → 5**, y **6** al final. Con el contrato fijo, 4–5 pueden correr en paralelo con 1–3.

##### Paso 0 — Quitar los correos inventados (`@sorteo.local`)

**Agente:** backend .NET + frontend (pueden ser dos agentes, en este orden). **Depende de:** nada.
Es el paso más delicado: el email es hoy la identidad del asistente en unos 43 archivos del backend
(`grep -rl EmailNormalized events-service --include=*.cs`). Inventariar esos archivos **antes** de
tocar nada.

Backend:

1. **Migración EF** (la única autoridad del esquema):
   - `raffle_participant.email_normalized` pasa a admitir null.
   - Columna nueva `identity_key` (NOT NULL) en `raffle_participant`, `raffle_attendee` y
     `raffle_attendee_override`. Los índices únicos `(event_id, email_normalized)` y
     `(raffle_id, email_normalized)` pasan a ser sobre `identity_key`. El índice por
     `employee_code` se queda.
   - Datos existentes: las filas con correo `@sorteo.local` pasan a `email_normalized = NULL`, y su
     `identity_key` es `id:{employee_code}`. Las filas viejas sin código (las del correo al azar)
     reciben `legacy:{id de la fila}`: es el único caso en que se conserva una clave sin email ni
     ID, solo para no perder datos ya cargados. Las demás filas: `identity_key = email_normalized`.
2. **Dominio:** `RaffleParticipant`, `Attendee`, `RaffleAttendee` y `AttendeeOverride` llevan
   `IdentityKey` y un `Email` opcional. Borrar `SyntheticEmailDomain` e `IsSyntheticEmail`, y el
   generador de `RaffleParticipantRepository.cs:~405-420`. Una sola función
   `PersonIdentity.KeyFor(email, employeeCode)` arma la clave: no repetir la regla.
3. **Import y webhook de participantes:** una fila sin email ni ID se rechaza con su número de fila
   y el motivo `missing_email_and_id` en el resultado del import. No falla el lote entero.
4. Cambiar los usos de `EmailNormalized` **como identidad** por `IdentityKey`: el bombo
   (`Qualification`, `EligiblePool`), los overrides, el check-in, el congelado al arrancar y el
   acta. Los usos **como dirección** (el aviso al ganador en `RaffleWinnerNotifier`, el gafete en
   `RaffleBadgeRenderer`) leen `Email` y, si es null, no envían ni imprimen: el aviso queda en
   estado `skipped_no_email`.
5. La fuente de convocatorias (`ConvocatoriasAttendanceSource`) siempre trae email: su
   `identity_key` es el email. No se toca su contrato.
6. **API:** los DTO de participantes y asistentes devuelven `email: string | null`. El override de
   a uno (`POST/DELETE …/attendees/overrides`) acepta `identityKey` además de `email`, porque
   alguien sin correo también se tiene que poder excluir e incluir a mano.

Frontend:

7. `src/api/types.ts`: `email` pasa a `string | null` y aparece `identityKey`. Quitar del mock
   (`mockClient.ts:~3655-3675`, `seed.ts:~2509`) toda generación de `@sorteo.local`, y en
   `raffleView.ts:~132` el helper que los ocultaba pasa a mostrar "Sin correo" cuando es null.
8. La carga del padrón (`participantFile.ts`, `CargarParticipantesModal.tsx`) muestra en la vista
   previa las filas que se van a rechazar por no tener ni email ni ID.

**Decisión abierta para Robert:** la opción "generar código" del import (`participantFile.ts:~246`)
le pone un ID automático a quien no trae ninguno. No es un correo, pero también es un dato
inventado, y no sirve para reconocer a la persona en otro evento. Hasta que Robert decida, se
mantiene.

**Listo cuando:**
- `grep -rn "sorteo.local" events-service frontend/src` no encuentra nada fuera de la migración.
- La suite completa del backend y `npm run build && npm run lint && npm test && npm run test:e2e`
  pasan.
- Prueba nueva: un padrón con una persona solo con ID, otra solo con email y una sin nada → se
  cargan 2 y se rechaza 1. La persona solo con ID entra al bombo, puede ganar y en el acta sale sin
  correo.
- La migración se probó sobre una copia de una base con datos `@sorteo.local`.

##### Paso 1 — Backend Core: el caso de uso

**Agente:** backend .NET. **Depende de:** nada.

1. `Core/DTOs/BulkExcludeAttendeesDto.cs`: `EventId`, `SourceEventId?`, `Identifiers`
   (`IReadOnlyList<string>?`), `Note?`, `DecidedById`.
2. `Core/Raffles/BulkExcludeOutcome.cs`: record con `Excluded`, `AlreadyExcluded`, `NotInRoster`,
   `Invalid` y `Unidentifiable`.
3. `IRaffleService.BulkExcludeAsync(dto, ct)` → `Result<BulkExcludeOutcome, BaseError>`, y su
   implementación en `RaffleService`:
   - Validar las fuentes y el tope (errores 400 del contrato).
   - `LoadDraftForWriteAsync(dto.EventId)`, igual que `SetOverrideAsync`.
   - **Fuente sorteo:** cargar el sorteo del evento fuente con el filtro de cuenta y tomar sus
     sorteos de premio **vivos** (`PrizeDraw.IsLive`). De cada ganador sacar su **email** y su **ID**,
     cruzando la `identity_key` del asistente ganador con el padrón (`raffle_participant`) del
     evento **fuente**, en una sola consulta. El ganador que no
     tenga ninguno de los dos va a `Unidentifiable`, con su nombre. Un sorteo fuente sin ganadores
     da `excluded = 0`, no es error.
   - **Fuente identificadores:** clasificar cada valor como email o ID (regla de "Identidad").
   - **Resolver en el destino**, con la misma función para las dos fuentes: buscar cada
     email o ID en el padrón del evento **destino** (`IRaffleParticipantRepository`, una sola
     consulta por lote con `email_normalized IN (…) OR lower(employee_code) IN (…)`, nunca N+1) y
     quedarse con la `identity_key` de cada participante encontrado.
     Lo que no aparece va a `NotInRoster` (o a `Invalid` si era un ID con formato imposible).
   - Leer **una vez** la lista de la puerta del destino (la misma fuente que `FindAtTheDoorAsync`,
     respetando `RequiresCheckIn`): el que está en el padrón pero no en la puerta también va a
     `NotInRoster`.
   - Leer los overrides existentes del sorteo y separar entre `AlreadyExcluded` y por escribir.
4. Repositorio: `UpsertOverridesAsync(raffleId, IReadOnlyList<AttendeeOverride>, ct)` en una sola
   transacción, junto a `UpsertOverrideAsync`, que ya existe.
5. Errores nuevos con sus `code`, junto a los demás del sorteo (buscar dónde vive `RAFFLE_NOT_DRAFT`).

**Listo cuando:** compila, y las pruebas unitarias de la clasificación (presentes, no presentes,
inválidos, ya excluidos, dedupe y mayúsculas) pasan en `Sorteo360.Events.Tests.Unit`.

##### Paso 2 — Backend Web: el endpoint

**Agente:** backend .NET. **Depende de:** paso 1.

1. `Web/RaffleEndpoints/BulkExcludeAttendeesRequest.cs` y `BulkExcludeAttendeesResponse.cs` (camelCase, como el contrato).
2. Registrar `group.MapPost("attendees/overrides/bulk-exclude", BulkExcludeAttendees)` en
   `RaffleEndpoints.cs`, al lado de `SetAttendeeOverride`: misma política, `WithName`,
   `WithSummary` en `RaffleEndpointsDescriptions` y los `Produces` del contrato.
3. `DecidedById` sale de `ICurrentUser`, igual que en `SetAttendeeOverride` (`RaffleEndpoints.cs:~410`).
4. Agregar el request a Bruno: `events-service/requests/bruno/Raffles/Bulk Exclude Attendees.bru`.

**Listo cuando:** el endpoint aparece en `/openapi/v1.json` con el contrato exacto.

##### Paso 3 — Backend: pruebas de integración

**Agente:** backend .NET. **Depende de:** paso 2.

En `Sorteo360.Events.Tests.Integration/RaffleEndpoints/`, con las factories existentes
(`RaffleAttendanceApiDbFactory`, ver `events-service/docs/raffles.md`):

1. A completo con 2 ganadores vivos y 1 anulado; B en borrador con los 3 en la puerta → el
   bulk-exclude desde A excluye exactamente a los 2 vivos, y `GET …/raffle/eligible` de B ya no los trae.
2. Repetir la llamada → `excluded = 0`, `alreadyExcluded = 2` (es idempotente).
3. Un ganador de A que no está en la puerta de B → aparece en `notInRoster`, y no hay error.
4. Identificadores mezclados (email en mayúsculas, código de empleado, basura) → conteos correctos.
5. B arrancado → `409 RAFFLE_NOT_DRAFT`, y no se escribió nada.
6. Fuente de otra cuenta → `404`. Las dos fuentes o ninguna → `400` con su code. 5001 ids → `400`.
7. Un `included` previo pasa a `excluded` y se cuenta en `excluded`.
8. **Sin email, con ID:** una persona con el ID `E-55` y sin correo en A y en B (cada evento le da
   su correo interno) gana en A → el bulk-exclude desde A la excluye en B por el ID.
9. **Sin email ni ID:** un ganador de A con una fila vieja `legacy:` → sale en `unidentifiable` con
   su nombre y no se excluye a nadie por error en B.
10. **Importar IDs:** un archivo con `E-55` (sin email) excluye a esa persona en B.

**Listo cuando:** `dotnet test events-service/Sorteo360.Events.Tests.Integration --filter BulkExclude`
pasa y la suite completa del sorteo sigue en verde. Verificación de plataforma: `scripts/check.sh`.

##### Paso 4 — Frontend: contrato, cliente HTTP y mock

**Agente:** frontend. **Depende de:** el contrato (no del backend terminado).

1. `src/api/types.ts`: `BulkExcludeAttendeesRequest` y `BulkExcludeAttendeesResponse`, con los nombres exactos del contrato.
2. `src/api/client.ts`: `bulkExcludeAttendees(eventId, body)`, junto a `setAttendeeOverride` (línea ~273).
3. `src/api/http.ts`: la implementación (`POST …/attendees/overrides/bulk-exclude`).
4. `src/api/mock/mockClient.ts`: la misma regla que el backend. Solo en borrador; si no,
   `RAFFLE_NOT_DRAFT`. Excluye a los ganadores vivos de la fuente reconociéndolos por **email
   o ID** (ver "Identidad"), devuelve los cinco grupos y usa los mismos codes.
5. `src/lib/labels.ts`: textos en español de los codes nuevos.
6. Hook `useBulkExcludeAttendees(eventId)` en `src/features/sorteo/hooks.ts`, que invalida el
   sorteo, la lista de asistentes y el bombo.

**Listo cuando:** `npm run build && npm run lint && npm test`, con una prueba unitaria del mock
(los cinco grupos, una persona sin correo excluida por ID y `RAFFLE_NOT_DRAFT`).

##### Paso 5 — Frontend: la pantalla

**Agente:** frontend. **Depende de:** paso 4.

1. Componente nuevo `src/features/sorteo/components/ExcluirEnLoteModal.tsx`, con dos pestañas:
   - **"Ganadores de otro sorteo"**: un selector con los sorteos de `useRaffleList()` menos el
     actual, mostrando el nombre, la fecha y cuántos ganadores tiene. Confirmar con `ConfirmDialog`.
   - **"Importar archivo"**: reusar `participantFile.ts` para leer Excel/CSV/TXT. De cada fila se
     envía el email si tiene y, si no, el ID (las mismas columnas `id`/`codigo`/`cedula` que ya
     reconoce el padrón). Una fila sin ninguno de los dos se descarta y se cuenta en la vista previa.
     Se acepta también un TXT con un valor por línea. Mostrar una vista previa (cantidad y primeras
     filas) antes de enviar.
   - Campo opcional de nota.
2. Resultado: `toast` con "12 excluidos · 2 ya estaban". Si hay `notInRoster`, `invalid` o
   `unidentifiable`, una lista desplegable dentro del modal para que el operador vea a quién no
   encontró. Los `unidentifiable` llevan el aviso "sin email ni ID: exclúyelos a mano en la tabla".
   Quien no tiene correo se muestra con su nombre y su ID.
3. Botón **"Excluir en lote"** en la sección de participantes de `SorteoDetailPage.tsx`:
   - visible solo con el sorteo en borrador y el permiso de las exclusiones de a uno
     (`useCan(ROLES.…)`, el mismo que usa `ParticipantesTable`);
   - fuera de borrador, deshabilitado con un `title` que explique que el bombo ya está congelado.
4. Las reglas de `frontend/CLAUDE.md`: `type="button"`, nada de hex, nada de `alert`/`confirm`, todo en español.
5. Prueba e2e en modo mock (`npm run test:e2e`): desde el sorteo A completo, excluir sus ganadores
   en B y ver que aparecen como "Excluido manualmente".

**Listo cuando:** build, lint, unitarias y el e2e nuevo pasan.

##### Paso 6 — Documentación

**Agente:** cualquiera. **Depende de:** pasos 2 y 5.

1. `docs/specs/raffles/01-qualification.md` §4.2: agregar la exclusión en lote, sus dos fuentes y
   la regla "solo en borrador; los que no están en la puerta se informan, no fallan".
2. `events-service/docs/raffles.md`: un bullet sobre `BulkExcludeAsync` (una lectura de la puerta,
   una transacción, la fuente filtrada por cuenta).
3. `GLOSSARY.md`: el término "exclusión en lote".
4. `plans/bloques-pendientes.md`: registrar el bloque como hecho, con fecha.

##### Verificación final (quien integra)

```bash
scripts/check.sh                       # backend y compose
cd frontend && npm run build && npm run lint && npm test && npm run test:e2e
```

Prueba manual en el stack local (`docker compose up -d`):

1. Sorteo A: correr 3 premios y anular 1.
2. Sorteo B: "Excluir en lote" → "Ganadores de otro sorteo" → A. Tienen que quedar excluidos los 2 vivos.
3. Arrancar B y comprobar que esos 2 no salen.
4. Importar un CSV con un código de empleado y un email que no existe → el resumen lo informa.

---

#### Después (no es parte de este plan)

**Varios sorteos por evento** (Evento → N sorteos → N rondas → N premios × cantidad), con exclusión
automática entre los sorteos de la fiesta y un solo padrón y check-in. Exige quitar el índice único de
`raffle.event_id`, pasar las rutas a `/v1/events/{eventId}/raffles/{raffleId}/…`, bloquear la fila
del evento al sortear (`EventRowLock`) y llevar el acta y el proyector a nivel de sorteo. Va en su
propio plan cuando se decida. La exclusión en lote sigue sirviendo ahí para listas externas.


---

## Cuentas, planes y escala (agente-a-cuentas-planes-escala.md)

### Agente A: cuentas, planes y escala (25.000 participantes, 10.000 premios)

Encargo de Robert del 2026-11-19, para el Agente A (backend).

- **Lógica de fondo:** `plans/sorteo360.md` §9 (cuentas y planes) y §10 (campos visibles). Si una
  regla de este documento choca con aquellas, manda este documento, que es más nuevo.
- **Frontend:** el Agente B ya hizo su parte en modo mock y llama a los contratos de §3 tal como
  están escritos aquí.
- **Sin commit ni push** salvo que Robert lo pida explícitamente.

#### 0. Hallazgos de la revisión de código (2026-11-19): primero esto

La revisión (`/code-review` contra `origin/development`) encontró 10 defectos en el backend. Van
**antes** que cualquier tarea de §4, en este orden. Cada uno se cierra con su test de regresión
(que falle antes del arreglo y pase después) y una línea en el Handoff de `plans/sorteo360.md`.

##### Bloquean la entrega del miércoles (Banreservas)

- [x] **R1. La regla "un premio por empresa" usa el campo equivocado en el sorteo real.**
  `events-service/.../Raffles/RosterAttendanceSource.cs:41` arma `Attendee.Company` como *Company
  antes que Department*, pero el DTO del padrón (`ResolveExclusionReason`) usa *Department antes
  que Company*. En Banreservas todos tienen Company = "Banreservas": con la regla encendida, tras el
  primer ganador `EligiblePool` saca a todos y el sorteo se agota, mientras la pantalla los muestra
  calificados.
  **Arreglo:** una sola función que diga cuál es la "empresa" del participante para la regla
  (Department si viene, si no Company), usada por los dos caminos.
  **Test:** 10 participantes con la misma Company y Departments distintos, regla encendida: se
  sortean 10 premios sin `RAFFLE_POOL_EXHAUSTED`, y el DTO coincide con la tómbola.

- [x] **R2. "Participar sin estar presente" no tiene efecto (A35).**
  `RaffleParticipantWebhookEndpoints.cs:549`: `requireCheckIn` se calcula y no se usa;
  `Rules.RequireCheckIn` de `UpdateRaffleRequest` se acepta y no se mapea; `RaffleRulesResponse`
  nunca se construye.
  **Arreglo:** el contrato es el de §4 A35: un `requiresCheckIn` **en el nivel superior** del PATCH y
  de `RaffleResponse` (el frontend ya lo manda así), guardado y aplicado al congelar la tómbola y
  al calcular `not_checked_in`. Quitar el `Rules` anidado que nadie usa.
  **Test:** con `requiresCheckIn=false`, un participante sin check-in queda calificado y entra a la
  tómbola al iniciar; con `true`, no.

- [x] **R3. Sin configuración de Keycloak, cualquiera entra como administrador total.**
  `shared/.../Auth/KeycloakAuthenticationExtensions.cs:50` registra un handler "LocalDev" que
  autentica toda petición, incluso anónima, con `central_admin`, `platform:staff` y todos los
  permisos; `docker-compose.yml` arranca en `Development` por omisión.
  **Arreglo:** volver a fallar al arrancar si falta `Keycloak__Authority`, salvo que se pida el modo
  local de forma explícita (`Auth__Mode=LocalDev`) **y** el entorno sea `Development`; nunca en
  `Production`. El handler local no autentica peticiones sin cabecera.
  **Test:** arranque sin authority ni flag → excepción; flag en Production → excepción; petición
  anónima a un endpoint protegido en modo local → 401.

##### Aislamiento entre cuentas (antes de abrir el registro a otras empresas)

- [x] **R4. El padrón no verifica que el evento sea de la cuenta.**
  `RaffleParticipantWebhookEndpoints.cs:138`: lista, QR, `badges.pdf`, auditoría, check-in, check-in
  masivo y borrar no comprueban la cuenta, y `RaffleParticipants` no tiene filtro global (solo
  `Events`).
  **Arreglo:** filtro global por cuenta también en `RaffleParticipants` y en todo lo que cuelga del
  evento (premios, sorteos, entregas, actas), o resolver primero el evento por el repositorio
  filtrado y responder 404 si no es de la cuenta.
  **Test:** un usuario de la cuenta B pide cada una de esas rutas con un evento de A → 404, sin
  cambios en la base.

- [x] **R5. El webhook de participantes está atado a Banreservas y su clave sirve para todos.**
  `RaffleParticipantRepository.cs:61`: el webhook es anónimo, `CurrentAccountId` cae en la cuenta
  por omisión y el filtro de `Events` esconde los eventos de otras cuentas (siempre
  `EVENT_NOT_FOUND`); el check-in por webhook no pasa por ese filtro y sí cruza cuentas; la clave
  global `RaffleWebhooks:ApiKey` / `Webhooks:Secret` autentica para cualquier evento.
  **Arreglo:** clave de webhook **por evento** (o por cuenta), de la que sale la cuenta; importar y
  check-in resuelven la cuenta desde la clave, no desde el usuario. La clave global queda solo como
  compatibilidad para Banreservas o se elimina.
  **Test:** la clave de A no importa ni hace check-in en un evento de B; el webhook de una cuenta
  nueva funciona en su propio evento.

- [x] **R6. Un token sin `account_id` se convierte en Banreservas.**
  `Web/Auth/CurrentAccountAccessor.cs:25`: claim ausente, vacío o mal formado → cuenta por omisión
  en plan Avanzado.
  **Arreglo:** fallar cerrado con 403 (`ACCOUNT_NOT_ACTIVE`, o un código nuevo
  `ACCOUNT_CLAIM_MISSING` que se suma a `frontend/src/lib/labels.ts`). Los usuarios existentes de
  Banreservas reciben el atributo `account_id` (realm o consola) antes del despliegue; documentarlo
  en `docs/deploy-sorteo360.md`.
  **Test:** token sin el claim → 403; con un GUID inexistente → 403.

- [x] **R7. La marca es una sola fila para todas las cuentas.**
  `Infrastructure/Database/BrandingRepository.cs:41` y el acta (`RaffleRepository.cs:1023`) leen la
  marca "global".
  **Arreglo:** `account_id` en la marca (lo que ya pedía A24), lectura y escritura filtradas por
  cuenta; el acta toma el nombre de la organización de la cuenta del evento. Migración: la fila
  actual pasa a Banreservas.
  **Test:** B cambia su marca; la de A y su acta no cambian.

##### Registro y planes

- [x] **R8. La activación puede dejar una cuenta imposible de activar.**
  `Core/Accounts/AccountOnboardingService.cs:174`: crea el usuario en Keycloak antes de la
  transacción y sin compensación; `CompleteActivationAsync` no bloquea la fila; el aprovisionador
  inventa un `Guid.NewGuid()` si falta `Location` y se traga los errores al asignar roles.
  **Arreglo:**
  - bloquear la activación (`SELECT … FOR UPDATE`, o estado `Activating` con concurrencia
    optimista) para que un doble clic no corra dos veces;
  - si Keycloak responde "ya existe" con el correo de esta activación, reutilizar ese usuario en
    vez de 409;
  - si algo falla después de crear el usuario, borrarlo o dejar la activación reintentable;
  - sin `Location`, buscar el usuario por correo; nunca inventar un id;
  - si falla la asignación del rol, la activación falla.
  **Test:** doble activación simultánea → una cuenta activa y un usuario; fallo simulado de la base
  tras crear el usuario → el reintento termina bien; fallo al asignar el rol → la activación falla.

- [x] **R9. El tope mensual del plan se puede pasar con dos pedidos a la vez.**
  `Web/RaffleEndpoints/RaffleEndpoints.cs:248`: `EnsureCanCreateRaffleAsync` y
  `RecordRaffleCreatedAsync` van separados y sin bloqueo; el contador se lee y se escribe (pierde
  incrementos); la carrera del primer día del mes choca con la clave primaria; el resultado de
  `Record` se ignora.
  **Arreglo:** chequear y contar en la misma transacción que crea el sorteo, con
  `INSERT … ON CONFLICT (account_id, month) DO UPDATE SET raffles_created = raffles_created + 1
  WHERE raffles_created < @tope RETURNING raffles_created`; sin fila devuelta →
  `PLAN_MONTHLY_RAFFLE_LIMIT` y no se crea el sorteo. Igual para los demás topes que cuentan
  (sorteos activos, usuarios).
  **Test:** cuenta Gratis en 0/1, dos creaciones en paralelo → una entra, la otra 409, contador en 1.

##### Menor

- [x] **R10. Reincorporar a un anulado ignora el estado del evento.**
  `Core/Raffles/RaffleService.cs:1077`: `ReinstateAttendeeAsync` lee el estado del evento y no lo
  valida.
  **Arreglo:** el mismo chequeo que `SetDisplayFieldsAsync` (`EVENT_NOT_EDITABLE` si está cancelado
  o cerrado).
  **Test:** evento cancelado con sorteo en curso → reincorporar devuelve el error y no cambia la
  tómbola.

- [x] **R11. Archivo vacío `0.26.0` en la raíz del repo**, residuo de una redirección de shell.
  Borrarlo.

##### Auditoría de seguridad enfocada (2026-11-19)

Alcance: alta y activación de cuentas, Keycloak, archivos, rutas anónimas y frontend anónimo.
Bien: el token de activación es aleatorio de 32 bytes y se guarda solo su SHA-256; la contraseña
va directo a Keycloak y no aparece en logs; el realm no permite autorregistro y exige TLS fuera de
la red local; el frontend no inserta HTML sin escapar en ningún lado; `/files/{id}/content` manda
`nosniff`.

- [x] **S1. El alta de cuentas no tiene límite: sirve para bombardear con correos a cualquiera
  (media).** `Core/Accounts/AccountOnboardingService.cs:39-90`: `SignupAsync` es anónima, crea una
  activación pendiente nueva y manda el correo **cada vez**; el límite de 1 por minuto y 5 por día
  solo existe en `ResendActivationAsync`. Cualquiera puede llenar el buzón de un tercero con
  correos de Sorteo360, inflar la tabla de activaciones y quemar la reputación del remitente.
  **Arreglo:** si ya hay una activación pendiente para ese correo, `SignupAsync` la reutiliza y
  aplica los mismos contadores que el reenvío (sin error visible: responde 200 y no manda nada si
  se pasó del límite); además, `AddRateLimiter` por IP en `/v1/accounts/*` (por ejemplo 10 por
  minuto y 50 por hora).
  **Test:** 10 altas seguidas con el mismo correo → 1 correo enviado y 1 activación pendiente;
  la IP número 11 en un minuto → 429.

- [x] **S2. El reenvío revela si un correo tiene un alta pendiente (baja).**
  `AccountOnboardingService.cs:110-116`: un correo con alta pendiente dentro del minuto responde
  `ResendRateLimited` (429) y uno sin alta responde 200, así que se puede saber quién se registró.
  **Arreglo:** responder siempre 200 y no reenviar en silencio cuando aplica el límite.
  **Test:** reenvío a un correo pendiente dentro del minuto y a uno inexistente → misma respuesta.

- [x] **S3. Contraseñas sin política ni bloqueo, y el cliente público acepta usuario y contraseña
  directo (media).** `infra/keycloak/sorteo360-realm.json:364`: `sorteo360-app` tiene
  `directAccessGrantsEnabled: true`, y el realm no define `passwordPolicy` ni
  `bruteForceProtected`. Cualquiera con acceso a `AUTH_DOMAIN` puede probar contraseñas contra el
  endpoint de token sin pasar por la pantalla y sin bloqueo; además, la activación acepta
  cualquier contraseña porque Keycloak no tiene política que rechazar (`PASSWORD_POLICY_REJECTED`
  nunca ocurre, aunque el frontend pida 10 caracteres con letras y números).
  **Arreglo:** en el realm (y en la consola del Keycloak ya importado, ADR-0016):
  `directAccessGrantsEnabled: false` en `sorteo360-app` (el frontend usa el flujo estándar con
  PKCE); `passwordPolicy: "length(10) and digits(1) and notUsername and notEmail"`;
  `bruteForceProtected: true` con espera progresiva. Mover las pruebas locales que usen la
  contraseña directa a un cliente aparte, solo de desarrollo.
  **Test:** `roles-parity.sh` sigue en verde; activar con `abc` → 400 en `password`.

- [x] **S4. Los archivos se leen sin mirar la cuenta (media, depende de conocer el id).**
  `Web/FileEndpoints/FileEndpoints.cs:56-72`: `GET /v1/files/{id}` y `/content` solo exigen estar
  autenticado. Entre los archivos están las **firmas de los ganadores** al recibir su premio, las
  **actas notariales** (con cédulas del notario y testigos) y las imágenes. Los ids son GUID
  aleatorios, que es el único freno: un id filtrado (en un PDF, un log o un enlace compartido) le
  abre el archivo a cualquier usuario de cualquier cuenta. `GET /v1/files/missing` además lista
  archivos de todas las cuentas.
  **Arreglo:** guardar `account_id` en el archivo (o resolverlo por su dueño: evento, premio,
  entrega, acta) y filtrar en `GetByIdAsync`, `OpenContentAsync` y `ListMissingAsync`; 404 si no es
  de la cuenta. Va con R4.
  **Test:** un usuario de la cuenta B pide el contenido de una firma de A → 404.

- [x] **S5. La marca pública anónima es siempre la de Banreservas (FYI, va con R7).**
  `BrandingEndpoints.cs:41` es anónima; con la marca por cuenta, la ruta pública tiene que
  resolver la cuenta por el evento (portal de registro, escáner) y no devolver la de Banreservas
  por omisión.

Sin hallazgos nuevos en el frontend: las rutas anónimas (`/`, `/crear-cuenta`, `/activar`,
`/terminos`, `/privacidad`) no muestran datos de nadie, el `mailto:` codifica el asunto, las URLs
de imágenes van solo a `<img src>` y el token de activación no se guarda en el navegador.

##### Repaso de la lógica del servicio de sorteos (QA y arquitectura, 2026-11-19)

Lo que está bien y no se toca: el azar sale de `RandomNumberGenerator.GetInt32` sobre el bombo
ordenado por id (reproducible para el acta); cada sorteo corre bajo el bloqueo del sorteo y relee
todo adentro; el código de canje es aleatorio criptográfico con reintento ante colisión; la firma
del webhook compara en tiempo constante y tiene ventana de 5 minutos. Lo que falla con la escala de
Banreservas:

- [x] **R12. El bombo se calcula en O(asistentes × sorteos) en cada giro (P0).**
  `Core/Raffles/EligiblePool.cs` llama a `RaffleAttendee.IsVoidedAndNotReinstated(raffleDraws)` por
  cada asistente, y ese método recorre **todos** los sorteos. Con 25.000 asistentes y miles de
  sorteos son cientos de millones de vueltas por giro, **dentro del bloqueo del sorteo**: hacia el
  final de la fiesta cada giro tardaría segundos y los lotes de 10 del tablero, decenas. Lo mismo
  `IsCurrentlyReinstated` donde se arme el DTO de asistentes.
  **Arreglo:** en `EligiblePool.For`, una pasada previa por los sorteos que arme
  `Dictionary<Guid, DateTimeOffset>` con la última anulación por asistente, y que cada asistente se
  consulte ahí (O(asistentes + sorteos)). Mismo cambio en el armado del DTO de asistentes.
  **Test:** unitario de rendimiento: 25.000 asistentes y 10.000 sorteos (500 anulados) → `For` en
  menos de 200 ms; y los tests de reglas de `EligiblePool` siguen en verde.

- [x] **R13. Cada giro relee los 25.000 asistentes y todos los sorteos (P1).**
  `RaffleRepository.DrawAsync` (líneas 774-775) carga todo bajo el bloqueo y, después,
  `LoadPrizeWithDrawsAsync` vuelve a leer. Con R12 resuelto es aceptable (~100 ms); el paso
  siguiente es el sorteo por lote de A33 (una sola lectura para hasta 10 premios).
  **Test:** el de escala de A31: cada giro < 300 ms con 25.000 / 10.000.

- [x] **R14. `GET …/prizes/{id}/eligible` devuelve el bombo entero (P1).**
  La ruleta del frontend usa como máximo 36 nombres y el total; hoy cada giro de la consola clásica
  baja 25.000 nombres (~1,5 MB).
  **Arreglo:** `?limit=` opcional (máximo 100) que devuelve `count` completo y una muestra de
  `participants` elegida al azar entre los elegibles (que no revele al ganador, porque todavía no
  existe). El frontend pasa `limit=36` cuando esté.

- [x] **R15. La relectura del sorteo completo después de cada cambio (P1).**
  `GET …/raffle` con 10.000 premios y sus sorteos pesa varios MB, y el frontend la relee tras cada
  giro, anulación o entrega. El frontend ya relee **una vez por lote** en el tablero (Agente B,
  `useDrawPrizes`). Del lado del servicio: compresión de respuesta (A31) y `ETag` con
  `If-None-Match` sobre la versión del sorteo para responder 304 cuando no cambió.

##### Lo que la revisión no cubrió (revisar al cerrar R1–R10)

`PlanExpirationWorker`, `PlanRequestService`, las migraciones nuevas y los cambios de convocatorias y
notificaciones más allá del renombrado. Pasar `/code-review` de nuevo sobre esos archivos antes de
pedir el despliegue a staging.

#### 1. Orden de trabajo

| Prioridad | Tareas | Por qué |
| --- | --- | --- |
| **P0, antes del miércoles (Banreservas)** | A30 importación de premios en bloque · A31 escala 25.000 / 10.000 · A32 Eventos y Convocatorias visibles para el administrador · A33 tablero de ganadores · A34 foto del premio · A35 participar sin estar presente | Banreservas usa un padrón y una lista de premios grandes; el frontend ya llama a `prizes/import` |
| P1, producto | A24 cuentas · A25 registro y activación · A26 topes · A27 `GET /v1/account` | Lo que pide el landing |
| P2 | A28 solicitudes de plan · A29 campos visibles | Dependen de P1 |

P1 y P2 no pueden romper la entrega: Banreservas queda como una cuenta **Avanzado** sin topes, y
con la migración de A24 todo lo existente pasa a esa cuenta.



#### 4. Tareas

##### A30. Premios en bloque (P0)

- El contrato es §3.2.
- **Inserción:** en una sola pasada (`AddRange` y un solo `SaveChanges`, o `COPY` si 10.000 tarda
  más de 2 s). Los `position` y `number` se calculan en memoria.
- **Tests de integración:**
  - 10.000 premios en 3 rondas nuevas;
  - un error a mitad del lote no deja nada guardado;
  - un `roundNumber` borrado va a la primera ronda;
  - con el sorteo iniciado, se rechaza.

##### A31. Escala: 25.000 participantes y 10.000 premios (P0)

Objetivo, medido con PostgreSQL real (Testcontainers):

| Operación | Tope |
| --- | --- |
| Importar 25.000 participantes en una petición (JSON de unos 6 a 8 MB) | < 10 s |
| Listar el padrón (`GET .../raffle/participants`) | < 1,5 s |
| Leer el sorteo con 10.000 premios (`GET .../raffle`) | < 1,5 s |
| Cada giro (draw) | < 300 ms |
| Check-in por QR o boleto | < 100 ms |
| Acta en PDF con 10.000 premios | < 30 s, sin agotar memoria |

**Qué revisar y arreglar:**

1. **Tamaño de la petición.**
   - `MaxRequestBodySize` sale de `UploadLimits` (`DomainServicesConfiguration.cs:160-167`), y
     esos son los límites de archivos.
   - La importación JSON de 25.000 filas necesita su propio límite, al menos 16 MB, aplicado solo
     a esa ruta (`RequestSizeLimit`). Si no, Kestrel corta con un 413 sin `code`.
2. **Importación de participantes** (`RaffleParticipantRepository.cs`).
   - Ya genera los boletos contra un `HashSet` en memoria (línea 87), bien.
   - La búsqueda de duplicados por correo, código o QR tiene que ir por diccionarios, nunca por
     `FirstOrDefault` dentro del `foreach` (eso es O(n²)). Verificarlo.
   - Usar un solo `SaveChanges` por lote y `AutoDetectChangesEnabled = false` durante el lote.
   - Si no alcanza el tope de 10 s, usar `COPY` (Npgsql `BeginBinaryImport`) a una tabla temporal y
     hacer el `MERGE` en SQL.
3. **Índices** en `raffle_participant`:
   - `(event_id, lower(email))`
   - `(event_id, lower(employee_code))`
   - `(event_id, qr_code)`
   - ya existe `ux_raffle_participant_event_ticket_number`
   - en `prize`: `(round_id, position)`
   - en `prize_draw`: `(prize_id)` y `(event_id, attendee_id)`

   El check-in (líneas 325-345) hoy carga candidatos y filtra en memoria; con los índices tiene
   que ser una sola consulta por igualdad.
4. **El giro no carga la tómbola entera.**
   - Elegir al ganador con `ORDER BY random() LIMIT 1`, o con un índice aleatorio sobre un
     `COUNT`, entre los elegibles. La elegibilidad (llegó, no ganó todavía, no excluido) se
     resuelve en SQL.
   - Hay que mantener la reproducibilidad del acta: si hoy se guarda una semilla o el tamaño del
     pool, se sigue guardando.
   - La regla "un premio por persona/empresa" va con un `NOT EXISTS` contra `prize_draw`.
5. **`GET .../raffle` con 10.000 premios.**
   - No usar `Include` en cascada que multiplique filas (rondas × premios × draws); usar
     `AsSplitQuery()` y `AsNoTracking()`.
   - La respuesta pesa varios MB: activar la compresión de respuesta (Brotli/Gzip) para
     `application/json` en events-service, o en Caddy si ya comprime.
6. **Listado del padrón:** proyección directa a DTO con `AsNoTracking`, sin cargar entidades.
   - Acepta `?page=&pageSize=&search=&filter=`, con 25.000 completos como máximo si no viene
     `pageSize`.
   - Mantener la lista completa como respuesta por omisión: el frontend la usa en el modo sin
     internet y ya pagina al dibujar (200 filas por tanda).
7. **Acta en PDF:**
   - Generarla por streaming (sin el documento entero en memoria) y paginada.
   - Con más de 2.000 ganadores, el detalle va en tabla compacta.
   - Probar con 10.000 premios.
8. **Webhook/API de participantes:** el mismo camino en bloque que la importación, y como máximo
   5.000 filas por petición, con un 413 que lleve `code`.
9. **Pruebas de carga:** un test de integración marcado `[Trait("Category","Scale")]` que siembra
   25.000 participantes y 10.000 premios y comprueba los tiempos de la tabla.
   - No corre en el CI normal.
   - Documentar cómo se corre en `events-service/CLAUDE.md`.

##### A32. Eventos y Convocatorias visibles para el administrador (P0)

- Robert decidió que el administrador **ve** Eventos y Convocatorias.
- En el servicio no hay siembra que los apague (`feature_switch` empieza vacío, y vacío quiere
  decir encendido); el mock ya se cambió igual.
- **Verificar:**
  - que no haya filas `events` o `convocatorias` con `enabled=false` en la base de producción ni
    en `infra/`;
  - que el rol compuesto del administrador (`central_admin` hoy, administrador de cuenta con A24)
    tenga los permisos de los dos módulos.
- Si `docs/roles.md` o el realm dicen lo contrario, alinearlos y correr `scripts/roles-parity.sh`.

##### A33. Tablero de ganadores (P0, Banreservas)

El formato de la fiesta de Banreservas: un grupo de premios iguales ("83 premios de 10,000") se
sortea por lotes de hasta 10 y se muestra como lista de número + nombre + área. El frontend ya lo
tiene (`features/sorteo/tablero.ts`, `components/TableroGanadores.tsx`, `TableroConsola.tsx`) y
hoy sortea cada premio del lote con `drawPrize`, uno tras otro.

1. **`PrizeDrawSummary` suma `winnerTicketNumber`, `winnerEmployeeCode` y `winnerDepartment`**
   (del participante del padrón que corresponde al asistente ganador). Sin ellos el tablero muestra
   guiones en el número. Lo mismo en `EligibleParticipantResponse` si es barato.
2. **`visualStyle: 'winner_board'`**: sumarlo al enum y a `ck_raffle_visual_style` (migración).
   Hoy el frontend guarda "tablero" en el navegador y manda `sequential_names` (shortcut marcado
   en `tablero.ts`).
3. **Ajustes del tablero en el sorteo**: `boardTitle`, `boardSubtitle`, `boardIdentifier`
   (`employee_code` | `ticket`), `boardBatchSize` (1-10, **máximo 10 por pantalla**, decisión de
   Robert). Hoy viven en `localStorage` (`sorteo360.tablero.{eventId}`).
4. **Sorteo por lote**: `POST /v1/events/{id}/raffle/prizes/draw-batch { prizeIds: [≤10] }`,
   todo en una transacción, con las mismas reglas que `drawPrize` aplicadas premio a premio (un
   ganador por persona/empresa dentro del lote también). Responde los premios sorteados en orden.
   Si el bombo se agota a mitad, sortea los que pudo y devuelve `RAFFLE_POOL_EXHAUSTED` con
   `extensions.drawn`. El frontend cambia a este endpoint cuando exista.

##### A34. Foto del premio (P0)

- `PrizeResponse.imageUrl` (nulo sin foto).
- `POST /v1/events/{id}/raffle/prizes/image` multipart: `file` + `prizeIds` (repetido). Una sola
  imagen guardada, ligada a todos esos premios (los iguales del grupo). JPG, PNG o WebP, máximo
  5 MB; reducirla a 1280 px de lado mayor al guardar **conservando la transparencia** (las fotos de
  producto llegan como PNG recortado: guardar PNG/WebP, nunca convertir a JPEG). Responde `{ imageUrl }`.
- `POST /v1/events/{id}/raffle/prizes/image/remove { prizeIds }`.
- Se puede cambiar con el sorteo en borrador o en curso (no altera nada del sorteo).
- La URL la sirve events-service con caché larga (el id del archivo cambia si cambia la foto).
- El acta no la incluye.

##### A35. Participar sin estar presente (P0)

- `RaffleResponse.requiresCheckIn` y el mismo campo en `UpdateRaffleRequest` (por omisión `true`,
  migración con `true` para lo existente). El frontend ya lo manda en el PATCH.
- Con `false`, la tómbola al iniciar es **todo el padrón activo** (sin los dados de baja ni los
  excluidos a mano), haya o no check-in. Solo editable en borrador.
- El acta lo dice: "Participaron todos los colaboradores del padrón" vs. "Participaron los
  presentes".
- **Sorteo sin evento = sin puerta** (Robert, 2026-11-19): el sorteo que se crea solo (sin vincular
  a un evento existente) nace con `requiresCheckIn=false`; el frontend ya lo pide al crearlo. En
  ese sorteo el padrón entra por archivo, API o webhook y **todos quedan presentes**: la
  importación, el alta manual, la API y el webhook marcan `checkedIn=true` sin importar lo que
  mande el cliente, y no hay escáner ni check-in que exponer. El frontend esconde escáner,
  check-in y el filtro "Sin check-in" cuando `requiresCheckIn` es `false`.

##### A24. Cuentas (P1)

- Tabla `account`: `id`, `name`, `plan`, `status` (`PendingActivation` | `Active` | `Suspended`),
  `paid_until`, `billing_period` y `created_at`.
- Agregar `account_id` en `event` y en la marca.
- Filtro global de EF Core por el claim `account_id`. Un id de otra cuenta responde **404**.
- Migración: todo lo existente pasa a la cuenta "Banreservas" en `advanced`.
- Contador mensual de sorteos creados (`account_monthly_usage`: `account_id`, `month` y
  `raffles_created`), que se suma al crear un sorteo y nunca se resta.
- El realm suma el mapper del atributo `account_id` al token y el rol compuesto **administrador de
  cuenta**, que trae todos los permisos de la plataforma: Sorteo, Eventos, Convocatorias, marca,
  usuarios y plan.

##### A25. Registro y activación (P1)

- Contratos: §3.1.
- Correo por notification-service, con la plantilla "Activa tu cuenta Sorteo360".
- Límite de frecuencia por IP y por correo.
- Tests:
  - el signup no revela si el correo existe;
  - un token vencido devuelve 410;
  - una contraseña rechazada no quema el token;
  - el segundo uso del token devuelve 410.

##### A26. Topes del plan (P1)

- Topes en los cuatro caminos de participantes, en sorteos (por mes en Gratis, activos en los de
  pago), rondas, premios (`createPrizes` y `prizes/import`) y usuarios. Códigos en §3.3.
- **Una importación que se pasa se rechaza entera** y dice cuántos caben.
- Bajar de plan no borra nada.
- Un sorteo ya iniciado no se corta.

##### A27. `GET /v1/account` (P1)

```json
{
  "plan": "free",
  "status": "Active",
  "billingPeriod": null,
  "paidUntil": null,
  "limits": {
    "participantsPerRaffle": 25,
    "raffles": { "max": 1, "per": "month" },
    "roundsPerRaffle": 1,
    "prizesPerRaffle": 10,
    "users": 1
  },
  "usage": { "rafflesThisMonth": 1, "activeRaffles": 1, "users": 1 },
  "resetsAt": "2026-12-01T04:00:00Z",
  "features": { "projector": false, "api": false, "branding": false },
  "pendingRequest": null
}
```

- `null` en un tope quiere decir sin límite.
- **El proyector no pasa por el servidor** (`BroadcastChannel`), así que el bloqueo vive en el
  frontend y se guía por `features.projector`.

##### A28. Solicitudes de plan y pago por transferencia (P2)

- `PlanRequest`: `plan`, `billingPeriod`, `amount` (anual = mensual × 10), `transferReference?`,
  `status` (`Pending` | `Approved` | `Rejected` | `Cancelled`), quién y cuándo, y el motivo si se
  rechaza. Una sola pendiente por cuenta.
- Endpoints:
  - `POST /v1/account/plan-requests` y `DELETE /v1/account/plan-requests/{id}` (cancelar), con el
    rol de administrador de cuenta;
  - `GET /v1/admin/plan-requests?status=Pending` y
    `POST /v1/admin/plan-requests/{id}/approve|reject`, con el rol `platform-admin`, que va fuera
    de las cuentas.
- Aprobar fija el plan y `paid_until` (+1 mes o +12 meses) en la misma transacción.
- Un trabajo diario:
  - avisa 7 días antes de que venza `paid_until`;
  - al vencer, baja la cuenta a `free`.
- Correos: al cliente cuando la solicitud se abre, se aprueba o se rechaza; al superadministrador
  cuando entra una nueva.
- Los datos bancarios se guardan en configuración de la plataforma (variables de entorno), nunca
  en el código.

##### A29. Campos visibles del participante (P2)

- Contrato en `plans/sorteo360.md` §10.
- El participante suma `firstName`, `lastName` y `location`; el sorteo suma
  `displayFields {name, identifier, detail}`.
- `PUT /v1/events/{id}/raffle/display-fields`, solo con el sorteo en borrador.
- El acta y el certificado ignoran esta elección: siempre llevan el nombre completo, el boleto y
  el ID.


---

## Entrega de Banreservas y tareas A/B (sorteo360.md)

#### 1. Punto de partida

| Pieza de PGTI360                                                  | Qué aporta                                                                                                                                      | Destino                      |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Motor del sorteo (`events-service/.../Raffles`)                   | Bombo congelado, rondas, premios, sorteo con `RandomNumberGenerator`, anulación, entrega con firma, código de retiro, acta en PDF, certificados | **Se conserva entero**       |
| Lector de hojas (`convocatorias-service/.../Uploads`)             | Excel/CSV con límites y protección contra zip bombs                                                                                             | Se reutiliza para el padrón  |
| QR (`QrImageRenderer`), escáner PWA                               | Gafete y lectura con cámara                                                                                                                     | Se conservan                 |
| Chasis `shared/Sorteo360.Platform`                            | Errores con `code`, auth, archivos, health, Serilog                                                                                             | Se integra al proyecto nuevo |
| Eventos                                                           | Fecha, lugar, información                                                                                                                       | Solo lo básico, oculto       |
| Convocatorias                                                     | Campañas, portal de registro                                                                                                                    | Oculto; hoy depende del CRM  |
| CRM, proveedores, cotizaciones, pagos, viáticos, FirmaGOB, Ferias | Gestión del ministerio                                                                                                                          | **Fuera**                    |

#### 2. Opciones de arquitectura

|                                                | A. Microservicios recortados | **B. Monolito modular (recomendada)** | C. Solo frontend |
| ---------------------------------------------- | ---------------------------- | ------------------------------------- | ---------------- |
| Esfuerzo                                       | Alto                         | Medio                                 | Bajo             |
| API y webhook                                  | Sí                           | Sí                                    | No               |
| Varias pantallas (puerta, operador, proyector) | Sí                           | Sí                                    | No               |
| Operación                                      | 4 contenedores + Keycloak    | 1 API + Postgres + SPA                | Hosting estático |

Recomendación: **B** después de la entrega del miércoles (ver §7).

#### 5. Migración al repo nuevo

Historial nuevo (`git init`); renombrar `Sorteo360.*` → `Sorteo360.*` en la misma pasada;
migraciones desde cero; portar los tests del sorteo primero; CI mínimo. Confirmar con el
ministerio que se puede reutilizar el código.

#### 6. Respuestas (Robert, 2026-11-18)

- **Entrega: miércoles 25-nov.** Jueves 26: primer sorteo grabado. Fiesta sin fecha.
- Alojamiento: servidor de Robert por ahora. Padrón: no se sabe cómo llega (archivo, API y webhook).
- Tamaño desconocido; probable ofrecerlo a otros clientes. Login: usuarios nuevos creados por Robert.

#### 7. Entrega del miércoles

Se entrega sobre el árbol actual. Dos caminos:

- **Red de seguridad (Agente B):** la SPA de punta a punta en modo `mock` con usuarios locales
  (`VITE_API_MODE=mock`, `VITE_AUTH_MODE=local`).
- **Camino real (Agente A):** backend con el padrón persistido, sin CRM; SPA en modo `http`.

#### 8. Reparto en dos agentes

|              | Agente A: backend                                                                                                                                                 | Agente B: frontend (esta sesión)                         |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Carpetas     | `events-service/`, `convocatorias-service/`, `notification-service/`, `shared/`, `infra/`, `docker-compose*.yml`, `.env.example`, `docs/`, `scripts/`, `.github/` | `frontend/`                                              |
| Verificación | build + Tests.Unit en contenedor `mcr.microsoft.com/dotnet/sdk:10.0`                                                                                              | `npm run build && npm run lint && npm test` (Node 20/22) |

Prioridad miércoles: A0 → A5.

- [x] A0. Compilar en contenedor SDK. Revisar `RaffleParticipantWebhookEndpoints.cs` (ya persistente
      en Postgres; arreglados constructores primarios en `EventsDocumentTransformer` y
      `KeycloakAuthenticationExtensions`).
- [x] A1. Padrón persistido en Postgres (`events.raffle_participant`, `RaffleParticipant`, EF,
      migración `20261118170732_AddRaffleParticipantRosterAndSponsorName`) detrás de §8.1.
- [x] A2. Upsert por `employeeCode`/`email`; `replaceExisting` transaccional en
      `RaffleParticipantRepository.ImportAsync`.
- [x] A3. Webhook con clave por evento/global en tiempo constante (`RaffleWebhookSignature`) + HMAC-SHA256
      (`t=<epoch>,v1=<hex>`, tolerancia 5 min); `AnonymousRoutesTests` y `OpenApiDocumentTests` verdes.
- [x] A4. QR PNG (`GET participants/{code}/qr`) y gafetes PDF (`GET participants/badges.pdf`) con
      `RaffleBadgeRenderer`.
- [x] A5. `RosterAttendanceSource : IAttendanceSource` sobre el padrón; reglas sin CRM obligatorio ni `.do`
      ni exclusión de `WalkIn`; patrocinador en texto (`sponsorName` en premios/logo/acta); tests unitarios.
- [x] A6. Fuera CRM del backend (events y convocatorias); quitar `Services__Crm__BaseUrl`.
- [x] A7. Fuera proveedores, cotizaciones, aprobadores, FirmaGOB, evaluaciones, relevo de tokens.
- [x] A8. Branding en el servidor.
- [x] A9. Realm con roles simples y sin usuarios del ministerio; quitar `CRM_SERVICE_CLIENT_SECRET`.
- [x] A10. Despliegue en el servidor de Robert (HTTPS, backup).

Tareas nuevas (2026-11-18, pedidas por Robert; el frontend ya va por delante en todas):

- [x] A11. **Tipos de evento genéricos.** `EventType` pasa a `Corporate`, `Christmas`, `Wedding`,
      `Birthday`, `Concert`, `Graduation`, `Conference`, `Other` (antes `Roadshow`, `Feria`,
      `Tradeshow`, `Webinar`, `RuedaDePrensa`). Migración que traduce las filas existentes
      (`Roadshow`/`Feria`/`Tradeshow` → `Corporate`, `Webinar` → `Conference`, `RuedaDePrensa` →
      `Other`) y validadores. El frontend ya manda los valores nuevos (`frontend/src/api/types.ts`).
- [x] A12. **Fuera MiTur / PGTI de todo el backend y la infraestructura.** Namespaces C#
      `Sorteo360.*` → `Sorteo360.*` (1,353 archivos `.cs` incluyendo `ModelSnapshot` y
      migraciones), textos de correos/PDF/acta ("Ministerio de Turismo", "MITUR"), dominios
      `mitur.gob.do`, prefijo de referencias `MITUR-` → `REF-`, red `sorteo360-net`, imágenes
      `${REGISTRY:-sorteo360}`, `POSTGRES_USER=sorteo360`, comentarios con tickets `PGTI-*` en
      compose/`.env`, tema de login `sorteo360.css` y raíz (`CLAUDE.md`, `README.md`,
      `GLOSSARY*.md`, `events-service/CLAUDE.md`). _(Los nombres de carpeta/archivo `.csproj`/`.slnx`
      conservan el prefijo en disco para no romper rutas de Dockerfiles/CI)._
- [x] A13. **Realm `sorteo360` y cliente `sorteo360-app`.** El frontend ya los usa por omisión
      (`frontend/src/lib/config.ts`, `.env.*`); hoy el realm se llama `pgti360` y en modo `http` el
      login falla hasta renombrarlo. Renombrar también `pgti360-realm.json`, el tema de login
      `pgti360` y las variables `Keycloak__Authority` en ambos compose. Va junto con A9.
- [x] A14. **Interruptores de funciones fuera del CRM.** Vivían en crm-service (ADR-0039), que ya
      no existe: `GET/PUT /v1/feature-switches` en events-service, más una lectura **anónima**
      `GET /v1/public/feature-switches` (o equivalente) que el portal público usa para saber si
      `convocatorias` está encendido. Sin ella el portal público queda oculto en modo `http` (el
      frontend falla cerrado). Agregar la ruta a nginx/Vite es de B.
- [x] A15. **Fuera notificaciones y tareas del CRM.** Quitar `/v1/tasks`, los avisos de tareas y la
      bandeja; el frontend ya no tiene campana ni módulo de tareas. notification-service se queda
      solo para el correo al ganador y las invitaciones.
- [x] A16. **Acta y correo al ganador con el nombre del cliente.** El acta en PDF
      (`MigraDocNotarialRecordRenderer`) y la plantilla del correo al ganador deben tomar la
      empresa u organizador del evento (branding por evento, o el global de A8), no un texto fijo.
- [x] A17. **Sorteo sin tómbola.** `ball_tombola` sigue en el contrato pero el frontend ya no lo
      ofrece; un sorteo guardado con él se muestra como ruleta. Migración que lo pasa a `roulette`
      y validador que deje de aceptarlo.
- [x] A18. **Crear sorteo sin evento visible.** Si el módulo de eventos está apagado, el frontend
      ya no deja vincular un sorteo a un evento existente: crea el evento mínimo en el mismo paso.
      Hoy ese alta exige `optOfficeId` (CRM): debe dejar de exigirlo (va con A6).
- [x] A19. **Reactivar a un anulado** (pedido de Robert, 2026-11-18). Si pasan los 60 s sin
      confirmar la presencia, el frontend anula solo el sorteo con `code: 'absent'` (ruta de
      anulación existente); el bombo ya deja fuera a todo anulado en los premios siguientes
      (spec raffles/02 §1). Implementado:
      `POST /v1/events/{eventId}/raffle/attendees/{attendeeId}/reinstate` (`raffles:write`, solo
      `in_progress`, `409 RAFFLE_ATTENDEE_NOT_VOIDED` si no tiene anulaciones) devolviendo
      `RaffleResponse` con `reinstatedAttendeeIds: string[]`; el bombo excluye anulados salvo
      reactivados (una nueva anulación vuelve a excluir); el acta PDF lista las reactivaciones.
- [x] A20. **Número de boleto.** `RaffleParticipantItem.ticketNumber`: seis dígitos al azar con
      guion (`482-917`), con generador criptográfico (`TicketNumberGenerator`), único por sorteo
      (índice único `ux_raffle_participant_event_ticket_number`), asignado al crear el participante
      (archivo, API o webhook) y a los existentes en migración `20261119130955_AddRaffleParticipantTicketNumber`.
      Se imprime en los gafetes PDF (`Boleto #482-917`).
- [x] A21. **Quién lo hizo, para la bitácora.** `PrizeDrawSummary.drawnByName`,
      `PrizeDrawVoidSummary.voidedByName` y `PrizeHandoverSummary.redeemedByName` resueltos vía
      `IRaffleOperatorDirectory` (degradación limpia a `null` si Keycloak no responde) en todas las
      respuestas de `RaffleEndpoints` y `PrizeDrawEndpoints`.
- [x] A22. **Sin internet en el salón.** Añadidos `docker-compose.salon.yml` e
      `infra/caddy/Caddyfile.salon` (`tls internal`, sin SMTP externo) y guía completa de
      instalación previa, operación sin internet en laptop/mini-PC y respaldos Postgres antes/después
      en `docs/deploy-sorteo360.md` §5.
- [x] A23. **Fuera OPT del backend.** El frontend ya no manda `optOfficeId`/`optContactId` ni lee
      `opt`/`optContact`. Quitado de `events-service` `IOptDirectory`, `OptLookup`, `OptErrors`,
      `OptRefResponse`, `CachedOptDirectory`, `CrmOptClient`, el filtro `OptOfficeId` y las columnas
      `opt_office_id`/`opt_contact_id` (migración `20261119153205_DropEventOptColumns`); y de
      `convocatorias-service` toda la carpeta `SupplierIntake/`, los endpoints/validadores/tests de
      carga de proveedores, las consultas de OPT/empresas en `Crm/`, el rol `supplier-intake:manage`
      (realm, `docs/roles.md` y políticas) y sus tablas (migración `20261119155557_DropSupplierIntakeTables`).

##### 8.3 Agente B: frontend

Prioridad miércoles: B0 → B5.

- [x] B0. Build, lint y tests en verde (2026-11-18: 297 tests, 0 errores de lint).
- [x] B1. Padrón en el sorteo. La carga lee Excel/CSV/TXT con `features/sorteo/participantFile.ts`
      (puro, con tests): Nombre + Apellido, alias en español, CSV con comillas y BOM, filas sin
      nombre, correos inválidos y códigos repetidos informados por fila con descarga CSV. Tabla,
      check-in, exclusión y modal API/webhook ya existían. Probado en el navegador (modo mock).
- [x] B2. Check-in: el escáner del sorteo usa `participants/check-in`; sin red, la lectura queda en
      una cola local (`features/sorteo/colaCheckin.ts`, con tests) y se manda sola al volver la red.
      Gafetes con QR y número de boleto.
- [ ] B3. Reglas del sorteo y patrocinador en texto (cuando A defina el contrato).
- [x] B4. Pantalla de proyector `/proyector/:eventId`, sin controles, alimentada por la consola con
      `BroadcastChannel` (misma laptop, sin red).
- [x] B5a. Lanzamiento en vivo en el modal de 3 pasos de Ferias (`components/ui/StepperModal.tsx`):
      formato, pantalla y presentación. Solo ruleta y nombres pasando; la tómbola se quitó de la
      animación (un sorteo guardado con ella gira como ruleta). e2e del sorteo actualizados.
- [ ] B5. Modo de entrega: usuarios locales de Robert, roles simples, recorrido completo probado
      (evento → Excel → check-in → sorteo → ganador → acta).
- [x] B6. Fuera CRM y OPT del frontend: 85 métodos de CRM/proveedores y los 4 de OPT de
      `ApiClient`, `http.ts` y el mock; `features/opt` borrado; `opt`/`optContact`/`optOfficeId`
      fuera de los tipos de evento y de todas las pantallas (filtros, columnas, formulario de
      evento, configuración); 118 declaraciones sin uso fuera de `types.ts`, `seed.ts` y
      `labels.ts`. Semilla del mock: 12 fiestas navideñas; la clave pasa a
      `sorteo360.mock.state.v2` (descarta lo guardado con eventos del sistema anterior).
- [x] B10. Fuera cotizaciones del frontend: 18 métodos de `ApiClient` (http y mock), hooks,
      `cotizacionEstado`, `montoFinal`, `guardarMontoFinal`, el candado de venue del formulario de
      evento, validadores de proveedores/banco sin uso y `lib/money.ts`. Cerrar un evento en el mock
      ya no exige cotizaciones.
- [x] B11. Importar premios desde Excel/CSV (`features/sorteo/premioFile.ts`, con tests;
      `ImportarPremiosModal`): vista previa de las primeras filas, cada columna se asigna a
      Ronda / Premio / Valor (RD$), detecta encabezados, crea las rondas que falten y agrupa filas
      seguidas iguales en un solo `quantity`.
- [x] B7. Marca: sin MITUR/PGTI/Ministerio/Roadshow en `frontend/` (pantallas, claves de
      `localStorage` `sorteo360.*`, dominios, comentarios, README, CLAUDE.md); tipos de evento
      genéricos; colores solo por tokens (`bg-card`, `bg-muted`, `text-foreground`, `bg-brand*`) y
      `getBrandPalette()`/`hexToRgb()` para canvas, confeti y PDF; se quitó el panel de
      estadísticas falsas del dashboard de eventos.
- [x] B8. Premios por ronda en Lista (tabla) o Cuadrícula; centro de la ruleta sin texto y ruleta
      estilizada; certificado sin "departamento" inventado; campana y módulo de tareas fuera;
      portal público solo con convocatorias encendido (falla cerrado); sin vincular a evento
      existente si eventos está apagado; adjuntar archivos con `FileDropzone` (explorador y
      arrastrar y soltar); entrada directa al módulo cuando solo hay uno; `toast` en vez de
      `alert()`; foco atrapado en los modales; `xlsx` 0.20.3 (CDN de SheetJS, sin las CVE de 0.18.5).
- [x] B9. El mock se carga con `import()` solo en modo `mock` (`iniciarApi()` en `main.tsx`).

obligaría a una llamada síncrona en cada importación para conocer el plan. Branding pasa de global
a por cuenta.

##### 9.7 Tareas

Agente A (backend):

- [x] A24. `Account` + catálogo de planes + `account_id` en evento y marca, filtro global por
      cuenta, migración (las filas existentes van a una cuenta "Banreservas" en Avanzado).
- [x] A25. Registro y activación (`signup`, `activate` con contraseña, `resend`) con Keycloak Admin
      API, correo por notification-service y límites de frecuencia; claim `account_id` y rol
      compuesto de administrador de cuenta (todos los permisos) en el realm.
- [x] A26. Topes del plan (§9.4) en participantes (los cuatro caminos), sorteos y usuarios, con
      tests de integración.
- [x] A27. `GET /v1/account` (plan, uso, topes, `resetsAt` y `features`: `projector`, `api`,
      `branding`) para que el frontend muestre "18 de 25" y "1 de 1 este mes".
- [x] A28. Solicitudes de plan (§9.5): `PlanRequest`, pedir/cancelar desde la cuenta, listar,
      aprobar y rechazar como `platform-admin`, vencimiento del período pagado y correos.
- [x] A29. Campos visibles del participante (§10): `displayFields` por sorteo y `firstName`,
      `lastName` y `location` en el participante (importación, alta, API y webhook).

Agente B (frontend), después de A24-A27:

- [x] B12. Landing: sección de planes con selector mensual/anual y botones al registro
      (`features/landing/PlanesSeccion.tsx`, catálogo en `features/cuenta/planes.ts`).
- [x] B13. `/crear-cuenta` (sin contraseña), `/activar/:token` (contraseña dos veces), reenviar
      activación, `/terminos` y `/privacidad` (rutas anónimas; mock completo, http contra
      `/v1/accounts/*`). Textos legales en borrador hasta completar `features/legal/legalDatos.ts`.
- [ ] B14. Uso del plan en la plataforma ("18 de 25 participantes", "1 de 1 sorteo este mes"),
      aviso antes de importar por encima del tope, mensajes de los `code` nuevos en `labels.ts` y
      ocultar el modo proyector (botón y ruta) cuando `features.projector` es `false`. El mock
      replica los mismos topes.
- [ ] B15. "Mi plan": pedir un plan, datos de transferencia y estado de la solicitud; pantalla del
      superadministrador para aprobar o rechazar.
- [ ] B16. Campos visibles del participante (§10): elegirlos en el sorteo y aplicarlos en la
      consola, el proyector, el ganador y el historial; Nombre, Apellido y Ubicación en el mapeo
      del padrón.

##### 9.8 Lo que Robert tiene que decidir

1. Precios de Básico, Pro y Avanzado (los topes, incluidas rondas y premios, son propuesta).
2. Datos bancarios para la transferencia.
3. Correo remitente y datos del titular para los textos legales (razón social, RNC, domicilio,
   correos), más la revisión de un abogado.

#### Handoff

- 2026-11-19, Agente A (cierre de **A33**, **A34**, **R13–R15**, **A31 parcial** y realm de producción):
    - **A33 (Tablero de ganadores)**: `PrizeDrawSummary` expone `winnerTicketNumber`, `winnerEmployeeCode` y `winnerDepartment` poblados desde `events.raffle_participant` en `RaffleRepository.ListDrawsAsync`; nuevo endpoint `POST /v1/events/{eventId}/raffle/prizes/draw-batch` (`DrawBatchPrizesRequest`, máx. 10 premios en una transacción y una sola lectura de asistentes/sorteos — cierra también **R13**; devuelve `409 RAFFLE_POOL_EXHAUSTED` con `extensions.drawn` si el bombo se agota a mitad).
    - **A34 (Foto del premio)**: `PrizeData.ImageStoredFileId` (`image_stored_file_id` + FK/índice en `PrizeConfiguration`), `PrizeResponse.imageUrl` (`/v1/files/{id}/content`), `POST /v1/events/{eventId}/raffle/prizes/image` (multipart `file` + `prizeIds`, máx. 5 MB, preserva PNG/WebP) y `POST /v1/events/{eventId}/raffle/prizes/image/remove` (permitidos en `draft` e `in_progress`).
    - **R14**: `GET .../prizes/{prizeId}/eligible?limit=` (máx. 100) devuelve `count` completo y muestra aleatoria criptográfica de `participants`.
    - **R15**: Compresión Brotli/Gzip (`AddResponseCompression` / `UseResponseCompression`) en `events-service/Program.cs` y `ETag`/`If-None-Match` (304 Not Modified) en `GET /v1/events/{eventId}/raffle`.
    - **A31 (Escala)**: `AutoDetectChangesEnabled = false` en `RaffleParticipantRepository.ImportAsync`, `RequestSizeLimit(20 MB)` en `participants/import`, tope de 5.000 filas con `413 WEBHOOK_BATCH_TOO_LARGE` en `webhooks/participants`.
    - **Realm producción (`pruebas-y-produccion.md` §1.1)**: `infra/keycloak/sorteo360-realm.json` suma `https://${APP_DOMAIN}/*` a `redirectUris`, `https://${APP_DOMAIN}` a `webOrigins` y `post.logout.redirect.uris`.
    - **Pendiente al levantar Docker Desktop**: generar migración EF Core para `prize.image_stored_file_id` (`dotnet ef migrations add AddPrizeImageStoredFileId`), compilar/correr `Events.Tests.Unit` y `Events.Tests.Integration` en contenedor `mcr.microsoft.com/dotnet/sdk:10.0`, y añadir el benchmark `[Trait("Category","Scale")]` (25.000 / 10.000).

- 2026-11-19, Agente A (cierre de hallazgos **R1–R12**, **S1–S5** y P0 **A30**, **A32**, **A35**):
    - **Bloqueantes de entrega (`R1`, `R2`/`A35`, `R3`)**:
        - `R1`: `RaffleParticipant.RuleGroup` (`Department` antes que `Company`) compartido entre `RosterAttendanceSource` y `RaffleParticipantWebhookEndpoints.ResolveExclusionReason`.
        - `R2`/`A35`: `requires_check_in` (default `true`) en `events.raffle`, `Raffle`, `UpdateRaffleRequest` (nivel superior, sin `Rules` anidado) y `RaffleResponse`; `RosterAttendanceSource` y `CachedAttendance` incluyen todo el padrón activo cuando es `false` y `ResolveExclusionReason` omite `not_checked_in`.
        - `R3`: `KeycloakAuthenticationExtensions` vuelve a fallar al arrancar sin `Keycloak__Authority`/`Audience`, permite `Auth__Mode=LocalDev` solo en `Development` y nunca autentica peticiones anónimas sin cabecera.
    - **Aislamiento entre cuentas (`R4`, `R5`, `R6`, `R7`, `S4`, `S5`)**:
        - `R4`: `RaffleParticipantRepository` valida pertenencia del evento a la cuenta actual (404 si no pertenece) en listado, importación, check-in, check-in masivo, borrado, QR, gafetes y auditoría.
        - `R5`: `events.event.webhook_secret` por evento (autogenerado al crear + backfill en migración); `VerifyAndReadWebhookBodyAsync` resuelve cuenta y clave desde el evento y valida la función `api` del plan.
        - `R6`: `CurrentAccountAccessor` ya no cae a Banreservas; `RequireAccountClaimMiddleware` + `DatabaseAccountAccessChecker` responden `403 ACCOUNT_NOT_ACTIVE` ante claim ausente/inválido o cuenta inexistente/inactiva; documentado en `docs/deploy-sorteo360.md` §6.
        - `R7`/`S5`: filtro global por `account_id` en `BrandingSettingData`, `BrandingRepository` y `RaffleRepository.ReadRecordEventAsync` por cuenta; `GET /v1/branding` anónimo devuelve valores neutros salvo `?eventId=`.
        - `S4`: `events.stored_file.account_id` con filtro global en `EventsDbContext` y estampado automático en `SaveChangesAsync` (404 entre cuentas).
    - **Registro, planes y rendimiento (`R8`, `R9`, `R10`, `R11`, `R12`, `S1`, `S2`, `S3`, `A30`, `A32`)**:
        - `R8`: `AccountOnboardingRepository.ActivateLockedAsync` bloquea `events.account_activation` con `SELECT ... FOR UPDATE`; `KeycloakAccountProvisioner` reutiliza usuario en `409` si coincide `account_id`, busca por correo si falta `Location` (sin `Guid.NewGuid()`) y falla la activación si falla la asignación del rol.
        - `R9`: `RaffleRepository.AddAsync` bloquea la cuenta y chequea/incrementa `account_monthly_usage` con `INSERT ... ON CONFLICT DO UPDATE ... WHERE raffles_created < @tope RETURNING` en la misma transacción.
        - `R10`: `ReinstateAttendeeAsync` rechaza eventos cerrados/cancelados (`EVENT_NOT_EDITABLE`). `R11`: borrado archivo vacío `0.26.0`.
        - `S1`/`S2`: `SignupAsync` reutiliza activación pendiente con los mismos límites en silencio + `AddRateLimiter` por IP (10/min) en `/v1/accounts/*`; `ResendActivationAsync` responde 200 en silencio al aplicar límite.
        - `S3`: `infra/keycloak/sorteo360-realm.json` con `directAccessGrantsEnabled: false` en `sorteo360-app`, `passwordPolicy` (`length(10) and digits(1) and notUsername and notEmail`) y `bruteForceProtected: true`; validación alineada en `AccountOnboardingService`.
        - `R12`: `EligiblePool.For` y `NotarialRecordContent.ReinstatementsOf` optimizados a O(asistentes + sorteos) (25.000 asistentes / 10.000 sorteos en < 200 ms).
        - `A30`: `POST /v1/events/{eventId}/raffle/prizes/import` (1–10.000 premios en una transacción, crea `Ronda N`, `PLAN_ROUND_LIMIT` y `PLAN_PRIZE_LIMIT`). `A32`: `account_admin` en `docs/roles.md` y paridad verificada.
    - **Migración EF Core**: `events-service/Sorteo360.Events.Infrastructure/Database/Migrations/20261120013500_AddSecurityIsolationAndRaffleSettings.cs`.
    - **Verificado en contenedor `mcr.microsoft.com/dotnet/sdk:10.0` + PostgreSQL 17 (Testcontainers) + Alpine**:
        - `dotnet build events-service/Sorteo360.Events.slnx --no-restore` → **0 errores**
        - `Events.Tests.Unit` (incluyendo `ReviewFindingsRegressionTests` y `AccountOnboardingServiceTests`) → **733/733**
        - `Events.Tests.Integration`: `AnonymousRoutesTests` **1/1**, `OpenApiDocumentTests` **15/15**, `AuthorizationTests` **31/31**, `ReviewAndSecurityRegressionTests` **7/7**, `Database` **48/48**
        - `scripts/roles-parity.sh` → **OK — 24 roles**; `scripts/roles-parity.test.sh` → **22/22**.
    - **Pendiente siguiente**: A33 (completar `winnerTicketNumber`/`winnerEmployeeCode`/`winnerDepartment` y `draw-batch`), A34 (foto del premio), A31 (escala 25.000/10.000 y benchmark `[Trait("Category","Scale")]`), R13–R15.

- 2026-11-19, Agente A (cierre §9.7: A24, A25, A26 y A27 — **todas las tareas A0–A29 completadas**):
    - **Cuentas, catálogo de planes y aislamiento (`A24`)**: `PlanCatalog` alineado con `frontend/src/features/cuenta/planes.ts` (`MaxParticipantsPerRaffle`, `MaxActiveRaffles`, `MaxMonthlyRaffles`, `MaxRoundsPerRaffle`, `MaxPrizesPerRaffle`, `MaxUsers`, `ProjectorEnabled`, `ApiEnabled`, `CustomBrandingEnabled` y reinicio mensual en `America/Santo_Domingo`); `ICurrentAccount`/`CurrentAccountAccessor` (claim `account_id` con respaldo `Banreservas` `00000000-0000-0000-0000-000000000001`); columna `account_id` en `events.event` y `events.branding_setting` + filtro global EF Core por cuenta en `EventsDbContext` (`EventData`) y estampado automático en `EventRepository.CreateAsync`.
    - **Registro y activación (`A25`)**: `POST /v1/accounts/signup`, `POST /v1/accounts/signup/resend` (1/min y 5/día, `429 ACTIVATION_RESEND_RATE_LIMITED`) y `POST /v1/accounts/activate` (`410 ACTIVATION_TOKEN_INVALID`, `400 errors.password` sin quemar token, `409 ACCOUNT_EMAIL_TAKEN`), rutas anónimas alineadas exactamente con `frontend/src/api/http.ts`. Token de 128 bits almacenado solo como hash SHA-256 en `events.account_activation` (24 h); `KeycloakAccountProvisioner` crea el usuario en Keycloak Admin API con contraseña directa (nunca guardada ni logueada), atributo `account_id` y rol compuesto `account_admin`; al activar con plan pago abre `PlanRequest` en `Pending`; `AccountOnboardingNotifier` envía el enlace `/activar/{token}`. Añadidos el rol compuesto `account_admin` y el protocol mapper `account_id` en `infra/keycloak/sorteo360-realm.json` y `docs/roles.md`.
    - **Topes del plan (`A26`)**: `IPlanLimitGuard`/`PlanLimitGuard` + tabla `events.account_monthly_usage` (cuenta sorteos creados en el mes incluso si se borran): `PLAN_PARTICIPANT_LIMIT` (409 con `extensions.limit`/`remaining`, rechazo completo del lote en importación y webhook), `PLAN_MONTHLY_RAFFLE_LIMIT` (409 con `extensions.resetsAt`), `PLAN_ACTIVE_RAFFLE_LIMIT` (409), y `PLAN_FEATURE_NOT_INCLUDED` (403 en `PUT /v1/branding` cuando `!CustomBrandingEnabled`).
    - **Resumen de cuenta (`A27`)**: `GET /v1/account` devolviendo plan, uso (`activeRaffles`, `monthlyRafflesCreated`, `users`), topes, `resetsAt` y `features: { projector, api, branding }`.
    - **Migración EF Core**: `events-service/Sorteo360.Events.Infrastructure/Database/Migrations/20261120000800_AddAccountTenancyAndOnboarding.cs`.
    - **Verificado en contenedor `mcr.microsoft.com/dotnet/sdk:10.0` + Testcontainers/PostgreSQL**:
        - `dotnet build events-service/Sorteo360.Events.slnx --no-restore` → **0 errores**
        - `Events.Tests.Unit` (incluyendo `AccountOnboardingServiceTests`) → **723/723**
        - `Events.Tests.Integration`: `AnonymousRoutesTests` **1/1**, `OpenApiDocumentTests` **15/15**, `AuthorizationTests` **31/31**, `Database` migraciones/constraints sobre PostgreSQL real **48/48**.

- 2026-11-19, Agente A (A28 y A29):
    - **Solicitudes de plan por transferencia (`A28`, §9.5)**:
        - Dominio `Sorteo360.Events.Core.Accounts`: `PlanCatalog` (`free`, `basic`, `pro`, `advanced`), `Account` (cuenta por defecto `Banreservas` en `advanced` sembrada en migración), `PlanRequest` (`Pending` → `Approved` | `Rejected` | `Cancelled`), `PlanRequestErrors` (`PLAN_REQUEST_PENDING`, `PLAN_REQUEST_INVALID_PLAN`, `PLAN_REQUEST_NOT_PENDING`, `PLAN_REQUEST_REJECTION_REASON_REQUIRED`, `PLAN_REQUEST_INVALID_PERIOD`) y `PlanRequestService`.
        - Persistencia e infra: tablas `events.account` y `events.plan_request` con índice único parcial `ux_plan_request_account_pending` (`status = 'Pending'`), transacción atómica al aprobar (actualiza `PlanRequest` y sube `Account.Plan` + período pagado juntos), `PlanRequestNotifier` (avisos al cliente, alerta al superadmin y aviso 7 días antes de vencer vía `INotificationClient`, no bloqueante si está offline) y `PlanExpirationWorker` (baja cuentas vencidas a `free` sin borrar datos).
        - Endpoints (`PlanRequestEndpoints.cs`): `GET|POST /v1/account/plan-requests`, `POST /v1/account/plan-requests/{id}/cancel`, y bajo rol `platform-admin` (añadido a `AuthorizationPolicies.cs`, `infra/keycloak/sorteo360-realm.json` y `docs/roles.md`): `GET /v1/admin/plan-requests?status=`, `POST /v1/admin/plan-requests/{id}/approve` (`{ paidPeriodStart?, paidPeriodEnd? }`, default 30 días) y `POST /v1/admin/plan-requests/{id}/reject` (`{ reason }`).
    - **Campos visibles del participante (`A29`, §10)**:
        - `RaffleDisplayFields` (`name`: `full_name` | `first_and_last` | `first_name`; `identifier`: `ticket_number` | `employee_code` | `none`; `detail`: `department` | `location` | `company` | `none`) persistido en `events.raffle` (`display_name_mode`, `display_identifier_mode`, `display_detail_mode`), expuesto en `RaffleResponse.displayFields` y editable solo en borrador vía `PUT /v1/events/{eventId}/raffle/display-fields` (`raffles:write`, `409 RAFFLE_NOT_IN_DRAFT` una vez iniciado).
        - Participante (`events.raffle_participant`, `RaffleParticipant`, `RaffleParticipantInput`, `RaffleParticipantDto`, importación y webhook): nuevos campos opcionales `firstName`, `lastName` y `location` (alias en webhook: `firstName`/`first_name`/`nombres`, `lastName`/`last_name`/`apellido`/`apellidos`, `location`/`ubicacion`/`sucursal`/`localidad`/`oficina`); si falta `fullName` y llegan `firstName`/`lastName`, arma `fullName = firstName + " " + lastName`.
    - **Migración EF Core**: `events-service/Sorteo360.Events.Infrastructure/Database/Migrations/20261119181749_AddDisplayFieldsAndPlanRequests.cs`.
    - **Verificado en contenedor `mcr.microsoft.com/dotnet/sdk:10.0` + Testcontainers/PostgreSQL**:
        - `dotnet build events-service/Sorteo360.Events.slnx --no-restore` → **0 errores**
        - `Events.Tests.Unit` (incluyendo `PlanRequestServiceTests` y `RaffleDisplayFieldsTests`) → **716/716**
        - `Events.Tests.Integration`: `AnonymousRoutesTests` **1/1**, `OpenApiDocumentTests` **15/15**, `AuthorizationTests` **31/31**, `Database` migraciones/constraints sobre PostgreSQL real **48/48**.

- 2026-11-19, Agente A (A23 + pruebas de integración con PostgreSQL/Testcontainers):
    - **Fuera OPT y carga de proveedores (`A23`)**:
        - `events-service`: eliminados `OptDirectory/` (`IOptDirectory`, `OptLookup`, `OptOfficeInfo`), `OptErrors`, `CachedOptDirectory`, `CrmOptClient`, `CrmOptResponses`, `ICrmOptClient`, `OptDirectorySettings`, `OptRefResponse`, los campos `OptOfficeId`/`OptContactId` en `Event`, `EventData`, DTOs, requests, validadores y endpoints, y los tests exclusivos de OPT (`OptLookupTests`, `OptDirectory*Tests`). Generada migración `events-service/Sorteo360.Events.Infrastructure/Database/Migrations/20261119153205_DropEventOptColumns.cs` (borra `ix_event_opt_office`, `opt_contact_id` y `opt_office_id`).
        - `convocatorias-service`: eliminados `Core/SupplierIntake/`, `Web/SupplierIntakeEndpoints/`, `PublicSupplierIntake*`, validadores y tests de `SupplierIntake`, `CrmOptOffice`, `CrmOptStaff`, `CrmNamedCompany`, `ICrmCompanyDirectory`, `CrmCompanyDirectory`, `CrmCompanyContracts`, `IServiceSupplierDirectory`, `ServiceSupplierDirectory`, métodos OPT/empresa de `ICrmContactsClient`/`CrmContactsClient`/`DisabledCrmContactsClient`/`ICrmContactDirectory`/`CrmContactDirectory`, y el rol `supplier-intake:manage` de `AuthorizationPolicies.cs`, `infra/keycloak/sorteo360-realm.json` y `docs/roles.md`. Generada migración `convocatorias-service/Sorteo360.Convocatorias.Infrastructure/Database/Migrations/20261119155557_DropSupplierIntakeTables.cs` (borra `convocatorias.supplier_intake_send` y `convocatorias.supplier_intake_link`).
    - **Verificado en contenedor `mcr.microsoft.com/dotnet/sdk:10.0` + Testcontainers/PostgreSQL (socket Docker montado con `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal`)**:
        - Build: `events-service/Sorteo360.Events.slnx` (**0 errores**), `convocatorias-service/Sorteo360.Convocatorias.slnx` (**0 errores**).
        - Unitarias: `Events.Tests.Unit` **702/702**, `Convocatorias.Tests.Unit` **540/540**.
        - Integración con PostgreSQL real (Testcontainers):
            - `Events.Tests.Integration`: corrida completa inicial **649/733**; tras actualizar `EventType.Corporate` en `FileEndpoints`, tipo histórico en `OneCityPerEventMigrationTests`/`RoadshowCityTimeZoneBackfillTests`, tabla `raffle_participant` en `RaffleConstraintTests` y `RosterAttendanceSource` en `AttendanceSourceRegistrationTests`, pasaron en verde `EventEndpointsTests` (**29/29**), `FileEndpoints` (**68/68**), `Database` migraciones y constraints (**48/48**), `AttendanceSourceRegistrationTests` (**1/1**), `PrizeHandoverEndpointsTests` (**36/36**), `PrizeDrawLookupEndpointsTests` (**13/13**) y `PrizeSponsorEndpointsTests` (**14/14**). Solo quedan 21 tests heredados en `RaffleEndpoints` que aún asertan reglas pre-A4 (`ConvocatoriasAttendanceSource`, exclusión de `walk_in`/`.do`/`contact_unresolved` y acta dorada previa a A4).
            - `Convocatorias.Tests.Integration`: `MigrationsTests` **25/25** (incluye `DropSupplierIntakeTables`).
        - Paridad de roles (Alpine): `scripts/roles-parity.sh` (**OK — 22 roles**), `scripts/roles-parity.test.sh` (**22 ok, 0 fallos**).

- 2026-11-19, Agente A (cierre §8.2: A20, A21 y A22):
    - **Número de boleto (`A20`)**: Añadido `TicketNumberGenerator` (`RandomNumberGenerator.GetInt32(0, 1_000_000)`, formato `000-000`, hasta 100 reintentos ante colisión), columna `ticket_number` (`varchar(7)`) + índice único `ux_raffle_participant_event_ticket_number` en `events.raffle_participant`, asignación automática al importar/crear participantes (y búsqueda por boleto en check-in), campo `ticketNumber` en `RaffleParticipantDto`, impresión `Boleto #000-000` en `RaffleBadgeRenderer`, y migración `events-service/Sorteo360.Events.Infrastructure/Database/Migrations/20261119130955_AddRaffleParticipantTicketNumber.cs` con backfill SQL único por evento para filas existentes.
    - **Operadores en bitácora (`A21`)**: Añadidos `DrawnByName` en `PrizeDrawSummary`, `VoidedByName` en `PrizeDrawVoidSummary` y `RedeemedByName` en `PrizeHandoverSummary`, resueltos en vivo vía `IRaffleOperatorDirectory` en `RaffleResponse.FromAsync` y `PrizeDrawEndpoints` (sin llamadas cuando no hay sorteos y degradando a `null` si Keycloak no contesta).
    - **Modo salón sin internet (`A22`)**: Creados `docker-compose.salon.yml` e `infra/caddy/Caddyfile.salon` (`tls internal`, sin SMTP externo) y ampliada la sección §5 de `docs/deploy-sorteo360.md` con el procedimiento previo (con internet), operación en red local del salón y respaldos Postgres pre/post evento.
    - **Verificado en contenedor `mcr.microsoft.com/dotnet/sdk:10.0`**:
        - `dotnet build events-service/Sorteo360.Events.slnx --no-restore` → **0 errores**
        - `Events.Tests.Unit` (`TicketNumberGeneratorTests`, `PrizeDrawSummaryOperatorNameTests`, `RaffleBadgeRendererTests`, `PrizeDrawShapeTests`, `TemplateSeedIsNotModelManagedTests`, `StoredFileReferencesTests`) → **25/25**
        - `Events.Tests.Integration` (`AnonymousRoutesTests`, `OpenApiDocumentTests`, `AuthorizationTests`) → **47/47**
    - **Estado de §8.2 (Agente A)**: Todas las tareas **A0 → A22** completadas y marcadas `[x]`. Solo queda fuera de contenedor sin socket Docker la corrida de tests de integración con Testcontainers/PostgreSQL.

- 2026-11-19, Agente A (ola 3: A19, A13+A9, A12, A7 y A10):
    - **Reactivar a un anulado (`A19`)**: Nuevo endpoint `POST /v1/events/{eventId}/raffle/attendees/{attendeeId}/reinstate` (`raffles:write`, solo `in_progress`, `409 RAFFLE_ATTENDEE_NOT_VOIDED` si no tiene anulaciones). Columnas `reinstated_at` / `reinstated_by_id` en `events.raffle_attendee`, `RaffleResponse.reinstatedAttendeeIds`, `EligiblePool.For` reincorpora reactivados (y una nueva anulación limpia la reactivación y vuelve a excluir), y el acta PDF (`NotarialRecordContent` + `MigraDocNotarialRecordRenderer`) lista las reactivaciones. Tests unitarios añadidos en `EligiblePoolTests`, `RaffleServiceTests`, `NotarialRecordContentTests` y `MigraDocNotarialRecordRendererTests`.
    - **Realm `sorteo360`, roles simples y tema de login (`A13`, `A9`)**: Añadido rol compuesto `proyector` (`raffles:draw`, `platform:staff`) y usuario `proyector@sorteo360.local` en `infra/keycloak/sorteo360-realm.json` y `docs/roles.md`; retirados los 5 roles de cotizaciones/proveedores; tema de login renombrado a `infra/keycloak-themes/sorteo360/login/resources/css/sorteo360.css` (`theme.properties` y `README.md` sin referencias a MiTur/PGTI).
    - **Retiro de proveedores, cotizaciones, FirmaGOB y relevo de tokens (`A7`)**: Eliminados endpoints, dominio, infraestructura, `TokenRelay`, `SignatureWorker`, validadores y tests obsoletos en `events-service/` y `shared/`; simplificados `EventService.CloseAsync` y `EventRepository.CancelAsync`/`CloseAsync`; actualizado `StoredFileReferences.cs`. Generada migración `events-service/Sorteo360.Events.Infrastructure/Database/Migrations/20261118211258_AddAttendeeReinstatementAndDropSupplierQuoteTables.cs` (borra las 14 tablas retiradas y agrega `reinstated_at`/`reinstated_by_id` a `events.raffle_attendee`, sin columnas `xmin` espurias).
    - **Limpieza MiTur/PGTI y namespaces (`A12`)**: Renombrados los namespaces C# `Sorteo360.*` → `Sorteo360.*` en 1,353 archivos `.cs` (incluidos `ModelSnapshot` y migraciones); limpiados dominios `mitur.gob.do`, plantillas heredadas, `docker-compose.yml` (`/var/lib/sorteo360/files` + `events-service/Dockerfile`), `docker-compose.override.yml`, `.env.example`, `infra/postgres-setup/roles.sh`, `CLAUDE.md`, `README.md`, `GLOSSARY.md`, `GLOSSARY-MAP.md`, `events-service/CLAUDE.md` y `shared/CLAUDE.md`; eliminados `events-service/docs/{quotes,signatures}.md` y colecciones Bruno de `Quotes`/`Signatures`.
    - **Despliegue de producción (`A10`)**: Creados `docker-compose.prod.yml` (perfiles mínimos, Keycloak en `start --import-realm`, sin puertos de desarrollo expuestos), `infra/caddy/Caddyfile` (HTTPS automático con Let's Encrypt y opción `tls internal` para salón offline), `.env.prod.example`, `scripts/backup-postgres.sh` y runbook `docs/deploy-sorteo360.md`.
    - **Verificado en contenedor**:
        - `dotnet build Sorteo360.Platform.slnx --no-restore` → **0 errores**
        - `Platform.Tests.Unit` → **169/169**
        - `Events.Tests.Unit` → **703/704** en pasada completa + `StoredFileReferencesTests` **1/1** tras ajustar `StoredFileReferences.cs` (**704/704**)
        - `Convocatorias.Tests.Unit` → **554/554**
        - `Notifications.Tests.Unit` → **217/217**
        - `Events.Tests.Integration` (`AnonymousRoutesTests`, `OpenApiDocumentTests`, `AuthorizationTests`) → **47/47**
        - `scripts/roles-parity.sh` (23 roles OK) y `scripts/roles-parity.test.sh` (**22 ok, 0 fallos**) en contenedor Alpine con `bash`, `jq` y `coreutils`.
    - **Pendiente**: `A20` (número de boleto), `A21` (nombres de operador en `PrizeDrawSummary`/`Void`/`Handover` para bitácora), `A22` (ensayo completo offline en laptop/mini-PC del salón) y tests de integración con Testcontainers/Postgres.

- 2026-11-18, Agente A (ola 2: A6, A8, A9, A11–A18 y §8.1):
    - **Desacoplamiento CRM & eventos sin oficina (`A6`, `A18`)**: Añadidos `DisabledCrmClient` (`events-service`) y `DisabledCrmContactsClient` (`convocatorias-service`) cuando falta `Services:Crm:BaseUrl`; retirado `Services__Crm__BaseUrl`, `CRM_SERVICE_CLIENT_SECRET`, `CRM_DB_PASSWORD` de `docker-compose.yml`/`.env.example`. `Event.OptOfficeId` admite `Guid.Empty`, `EventService.ValidateOptAsync` permite omitir `optOfficeId` cuando no viene `optContactId`, y `CreateEventRequestValidator`/`UpdateEventRequestValidator`/`EventEndpoints` ya permiten crear eventos mínimos sin oficina del CRM y con valores por defecto de ciudad/país (`Santo Domingo`, `República Dominicana`).
    - **Branding, organizador y sin tómbola (`A8`, `A16`, `A17`)**: `GET/PUT /v1/branding` (con lectura anónima) y `GET/PUT /v1/events/{eventId}/raffle/branding` en `events.branding_setting`. El acta PDF (`MigraDocNotarialRecordRenderer` + `NotarialRecordFacts` + `RaffleRepository`) y el correo al ganador (`PrizeWonTemplateSeed` `{{organizador}}` + `RaffleWinnerNotifier`) toman el nombre de empresa u organizador configurado (con respaldo `Sorteo360`). `ball_tombola` quedó fuera de `RaffleVisualStyle.All` y mapeado a `roulette` en lectura y migración.
    - **Interruptores de funciones y tareas (`A14`, `A15`)**: Movidos fuera del eliminado CRM a `events.feature_switch` vía `FeatureSwitchEndpoints` (`GET /v1/feature-switches` y `GET /v1/public/feature-switches` anónimos devolviendo array JSON, y `PUT /v1/feature-switches/{key}` bajo política `feature-switches:write`); sin endpoints `/v1/tasks` en `notification-service`.
    - **Tipos genéricos, prefijo `REF-`, infra y Realm `sorteo360` (`A9`, `A11`, `A12`, `A13`)**: `EventType` actualizado a `Corporate`, `Christmas`, `Wedding`, `Birthday`, `Concert`, `Graduation`, `Conference`, `Other` (con constantes legadas mapeadas y `ck_event_type`). Migración `events-service/Sorteo360.Events.Infrastructure/Database/Migrations/20261118191349_AddBrandingFeatureSwitchesAndGenericEventTypes.cs` (sin columnas `xmin` espurias, convierte `Roadshow`/`Feria`/`Tradeshow`→`Corporate`, `Webinar`→`Conference`, `ball_tombola`→`roulette` y `events.prize.won`→`{{organizador}}`). `RegistrationCodes` usa prefijo `REF-`; plantillas de `TemplateSeed.cs` actualizadas a `Sorteo360`; compose/.env usan `name: sorteo360`, `sorteo360-net`, `${REGISTRY:-sorteo360}` y `POSTGRES_USER=sorteo360`; realm renombrado en `infra/keycloak/sorteo360-realm.json` (`sorteo360`, `sorteo360-app`, roles limpios sin CRM ni `collaborator`), tema en `infra/keycloak-themes/sorteo360/` con `sorteo360-logo.svg`, y `docs/roles.md` sincronizado. _(Nota `A12`: el renombrado masivo de namespaces/ensamblados/carpetas `Sorteo360._`→`Sorteo360._` se mantiene para la pasada de repositorio nuevo de §5)._
    - **Auditoría y motivos de exclusión (§8.1)**: `RaffleParticipantDto` expone `exclusionReason` (`manually_excluded`, `not_checked_in`, `already_won`, `same_department`) y `GET /v1/events/{eventId}/raffle/audit` exporta `drumHash`, `drawChainHash` y bitácora.
    - **Verificado en contenedor `mcr.microsoft.com/dotnet/sdk:10.0`**: build completo de `Sorteo360.Platform.slnx` (0 errores), `Platform.Tests.Unit` (169/169), `Events.Tests.Unit` (1,384/1,384), `Notifications.Tests.Unit` (217/217), `Convocatorias.Tests.Unit` (554/554), `AnonymousRoutesTests` (2/2), `OpenApiDocumentTests` (15/15), `scripts/roles-parity.sh` (27 roles OK) y `scripts/roles-parity.test.sh` (22/22). Tests de integración con Testcontainers/Postgres siguen sin ejecutarse dentro del contenedor sin socket Docker montado.
    - **Pendiente**: `A7` (retiro completo opcional de proveedores/cotizaciones/FirmaGOB), `A10` (despliegue HTTPS/backup), `A19` (`POST .../attendees/{attendeeId}/reinstate` + reactivaciones en `RaffleResponse`/bombo/acta) y renombrado masivo de ensamblados `Sorteo360.*` → `Sorteo360.*`.

- 2026-11-18, Agente A (prioridad miércoles A0–A5): Completado A0→A5 sobre `events-service/` y `shared/`.
  Padrón `events.raffle_participant` persistido en Postgres (migración `20261118170732_AddRaffleParticipantRosterAndSponsorName.cs`,
  sin columnas `xmin` espurias) con upsert por `employeeCode`/`email`, `replaceExisting`, check-in
  individual/bulk, eliminación, QR PNG (`GET .../participants/{code}/qr`) y gafetes PDF (`GET .../participants/badges.pdf`).
  Webhooks protegidos por clave en tiempo constante (`RaffleWebhooks:Events:{eventId}:ApiKey` /
  `RaffleWebhooks:ApiKey` / `Webhooks:Secret`) y firma HMAC opcional (`X-Webhook-Signature` /
  `X-Callback-Signature` con `t=<epoch>,v1=<hex>`, ventana de 5 min). `RosterAttendanceSource` lee del
  padrón; `Qualification` y `EnsureCanIncludeAsync` permiten participantes sin CRM, `WalkIn` y `.do`;
  premios/logos/acta aceptan `sponsorName` libre (`PrizeSponsorResponse.CompanyId` pasa a `Guid?`).
  Verificado en contenedor `mcr.microsoft.com/dotnet/sdk:10.0`: build de `events-service/Sorteo360.Events.slnx`
  (0 errores), `Platform.Tests.Unit` (169/169), `Events.Tests.Unit` (1,360/1,360), `AnonymousRoutesTests`
  (2/2) y `OpenApiDocumentTests` (15/15). Tests de integración con Testcontainers/Postgres no ejecutados
  dentro del contenedor sin socket Docker montado. Queda pendiente: `A6`–`A10`.

- 2026-11-18, Agente B (sesión 2): B0 y B1 hechos; lanzamiento en 3 pasos sin tómbola.
  Recorrido probado en el navegador en modo mock: cargar Excel con filas malas → vista previa
  con errores → importar → iniciar → girar → ganador → recargar y el ganador sigue (el mock
  persiste en `localStorage`, clave `sorteo360.mock.state.v1`). build, lint (0 errores) y
  306 tests en verde. Aviso de "DO Travel Awards" oculto en pantalla. Pendiente: B2, B3, B5
  (usuarios), B6, B7. Riesgo: el paquete `xlsx@0.18.5` de npm tiene CVEs conocidas al leer
  archivos manipulados; aquí solo lee archivos que sube el propio operador. Actualizar a la
  0.20.x del CDN de SheetJS si se va a leer archivos de terceros.

- 2026-11-18, sesión 1 (antes de repartir): Fase 0 y limpieza. Fuera `crm-service/`,
  `.scratch/`, Dokploy, CONTRIBUTING, JULES_REPORT, `.githooks/`, docs/ADRs/scripts del
  ministerio; CRM fuera de compose, init.sh, roles.sh, `.env.example`, solución, CI y
  `check.sh`. Frontend sin crm, proveedores, viatico, reportes, carga de proveedores, casos de
  éxito, tareas (página), OPT (páginas), cotizaciones/pagos del evento, e2e de esas áreas,
  assets del ministerio, rutas nginx/Vite al CRM. Colores de marca personalizables.
- `Services__Crm__BaseUrl` y `CRM_SERVICE_CLIENT_SECRET` siguen en compose a propósito (A6, A9).
- `0.26.0` en la raíz: otro proceso lo tiene abierto, no se pudo borrar.
- Hay más de un actor editando el árbol: revisar `git status` antes de editar.


---

## Bloqueantes, ensayo y calendario de la entrega (pruebas-y-produccion.md)

---

#### 1. Lo que hoy impide salir a producción

Cada punto rompe el login, expone datos o falla delante de Banreservas. Sin todos resueltos no se
despliega.

| # | Bloqueante | Dónde | Quién | Arreglo |
| --- | --- | --- | --- | --- |
| 1 | El cliente `sorteo360-app` solo acepta `http://localhost:*`: el login en el dominio real falla | `infra/keycloak/sorteo360-realm.json:316-317` | A | Agregar `https://${APP_DOMAIN}/*` a `redirectUris`, `https://${APP_DOMAIN}` a `webOrigins` y `post.logout.redirect.uris`. En un Keycloak ya importado se hace desde la consola (ADR-0016) |
| 2 | Usuarios demo (`operador`, `supervisor`, `admin`, `puerta`, `proyector`) con contraseña `localdev` | El mismo realm, líneas 371-426 | R + A | Borrarlos en la consola justo después del primer arranque y crear los usuarios reales. Hacerlo antes de abrir el DNS |
| 3 | El registro de cuentas (`/v1/accounts/*`) no existe en el backend: "Crear cuenta" fallaría en producción | landing y `/crear-cuenta` | R decide, B ejecuta | **Recomendado para el miércoles:** apagar el registro con `SIGNUP_ENABLED=false` en `.env.prod` (**B17 hecho**: es el valor por omisión del build; con `CONTACT_EMAIL` los planes ofrecen escribir). El landing queda con "Entrar" y "Solicitar una demo" (enlace a correo o WhatsApp), y se enciende cuando A25 esté listo |
| 4 | Importar 10.000 premios se hace premio por premio | `prizes/import`, tarea A30 | A | Implementar A30. Mientras falte, se cae a una llamada por grupo: funciona, pero tarda varios minutos |
| 5 | Sin medir con 25.000 participantes y 10.000 premios | Tarea A31 | A | Correr las pruebas de escala de §3.3 y arreglar lo que no llegue a la meta |
| 6 | 21 pruebas de `RaffleEndpoints` siguen probando reglas anteriores a A4 | events-service | A | Actualizarlas. El CI tiene que quedar en verde |
| 7 | Las pruebas de pantalla (Playwright) prueban CRM y módulos que ya no existen | `frontend/e2e/interruptores-funciones.spec.ts` y otras | B | Reescribirlas para Sorteo360 (§3.1) |
| 8 | Los textos legales están en borrador | `frontend/src/features/legal/legalDatos.ts` | R | Completar razón social, RNC, domicilio y correos. Que lo revise un abogado |
| 9 | Falta el correo remitente y la autenticación del dominio | `.env.prod`: `NOTIFICATIONS_FROM_ADDRESS` y SMTP | R | Ver §4.1, punto 5 |

##### 3.4 Ensayo general (lunes 23 o martes 24)

Con el equipo real del evento:

- la laptop, el proyector o la pantalla, y el router;
- las tablets y celulares de la puerta;
- el padrón y los premios reales de Banreservas.

Se ensaya:

1. Recibir a 30 personas con gafete.
2. Cortar internet.
3. Seguir escaneando.
4. Volver la red.
5. Correr 2 rondas completas.
6. Entregar los premios.
7. Sacar el acta.

Se toma el tiempo de cada paso, y lo que falle se anota y se arregla antes del miércoles.

#### 6. Calendario hasta el miércoles

| Día | A (backend) | B (frontend) | R |
| --- | --- | --- | --- |
| **Jue 19** | A30, A32 y el realm de producción (§1, punto 1) | B17 (apagar el registro), B18 (pruebas de pantalla), B19 (datos de prueba) | Servidor, dominio y proveedor de correo (§4.1) |
| **Vie 20** | A31 (escala) y las 21 pruebas viejas | Guion §3.2 en el ambiente dev completo, junto con R | Datos legales, decisión salón o nube, pedir los datos a Banreservas |
| **Sáb 21 - dom 22** | Arreglos de lo que salga del guion | Arreglos | — |
| **Lun 23** | Staging con `docker-compose.prod.yml` y prueba de escala en ese servidor | Apoyo al ensayo | **Orden de despliegue a staging**, y ensayo general §3.4 |
| **Mar 24** | Producción (§4.4), respaldos y monitoreo | Prueba de humo | Carga de los datos reales de Banreservas |
| **Mié 25** | Guardia | Guardia | **Entrega** |

Si la fiesta es el mismo miércoles, el ensayo general (§3.4) se pasa al lunes 23 sin falta.

---

#### 7. Decisiones que necesita Robert

1. **Registro de cuentas el miércoles:** ¿se apaga (recomendado) o se espera a A25?
2. **Dónde corre el día de la fiesta:** nube o modo salón. Y la fecha, hora y lugar.
3. **Servidor y dominio:** proveedor, nombre del dominio y quién administra el DNS.
4. **Correo:** proveedor SMTP y remitente.
5. **Datos legales** del titular.
6. **Renombrar y mover la carpeta:** ¿después del miércoles (recomendado)?
7. **Quién de Banreservas** recibe la capacitación: operadores, puerta y administrador. Hace falta
   una sesión de 1 hora el lunes o el martes.


---

## Handoff del frontend (handoff-frontend-2026-11-19.md)

### Handoff del frontend (Agente B), 2026-11-19

Resumen para retomar en otra sesión. Nada de esto tiene commit: **no hacer commit ni push sin la
orden explícita de Robert**. La carpeta ya vive en `...\Pav - Banreservas\Sorteo360` y los
proyectos .NET se llaman `Sorteo360.*` (renombrado del 2026-11-20, por orden de Robert).

#### Cómo trabajar

- Node 22: `export PATH="/c/Users/Ro.Guzman/AppData/Roaming/nvm/v22.14.0:$PATH"`.
- Verificar: `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint` (0 errores, 3 avisos viejos),
  `npm test` (175 pruebas en verde), `npm run build`.
- Demo: `npx vite --port 5199 --strictPort` en `frontend/` (modo mock). Datos en `localStorage`
  bajo `sorteo360.mock.state.v3`. Si el navegador da "Cannot read properties of undefined", es el
  servidor de Vite desincronizado: reiniciarlo.
- Reglas del frontend: `frontend/CLAUDE.md`. Sistema visual: `frontend/DESIGN.md`.

#### Planes vivos

- `plans/sorteo360.md`: plan general (§9 cuentas y planes, §10 campos visibles).
- `plans/agente-a-cuentas-planes-escala.md`: **encargo del backend**. §0 con hallazgos R1–R15 y
  S1–S5 (revisión de código, seguridad, escala); §3 contratos que el frontend ya llama; tareas
  A24–A35. Prioridad P0 para el miércoles: R1–R3, R12, A30–A35.
- `plans/pruebas-y-produccion.md`: pruebas en dev, puesta en producción, día de la fiesta,
  calendario y decisiones pendientes de Robert.

#### Hecho en el frontend

**Producto y cuentas**
- Landing en `/` (`features/landing`): portada con el tablero real en una ventana de app (lote cada
  12 s, con pausa), franja de cifras del producto, rejilla de funciones con el tablero en modo
  premio principal, cómo funciona, planes (Básico, Pro, Avanzado; el Gratis no se publicita),
  preguntas frecuentes, términos y privacidad. Plataforma en `/app`.
- Registro `/crear-cuenta` (sin contraseña) y activación `/activar/:token` (una contraseña con
  "Mostrar"). Contra `/v1/accounts/*`. Apagados en producción por omisión
  (`SIGNUP_ENABLED=false` en `.env.prod`; con `CONTACT_EMAIL` los planes ofrecen escribir).
- Textos legales en `features/legal` (Ley 172-13), en borrador hasta completar
  `legalDatos.ts` (razón social, RNC, domicilio, correos).
- Catálogo de planes en `features/cuenta/planes.ts` (copia del servidor; precios `null` hasta que
  Robert los fije). Pago mensual o anual (anual = 10 meses).

**Sorteo**
- Importar premios desde Excel/CSV con columnas Ronda, Premio, Valor y **Cantidad** (una fila de 25
  son 25 unidades), mapeo de columnas con vista previa, tope de 10.000 unidades. Usa
  `POST …/raffle/prizes/import` y cae a `createPrizes` en tandas de 50 si el servidor no lo tiene.
- Premios iguales agrupados en una línea con su cantidad y avance (`PremiosAgrupados`), se abre
  para ver cada unidad.
- Foto del premio: modal con subir archivo (PNG transparente, JPG, WebP, 5 MB) o pegar enlace
  `https://`, también en "Agregar premio". Se aplica a los iguales de la ronda.
- **Tablero de ganadores** (formato al lanzar, guardado en el navegador hasta A33): grupos de
  premios iguales por lotes de hasta 10, números que giran (ID de empleado relleno a 7 cifras o
  boleto), nombre y área; grupo con foto = premio principal uno a uno (foto, contador grande,
  ganador). Franja con títulos y logo blanco, nombre del premio en Freight Sans (`font-premio`,
  falta el `.woff2` del cliente) y color configurable, guirnalda navideña opcional. En proyector y
  pantalla completa ocupa todo el ancho. Sortea el lote y relee el sorteo una sola vez
  (`useDrawPrizes`).
- Sorteo creado solo (sin evento) = **sin puerta** (`requiresCheckIn=false`): todos presentes, sin
  escáner ni check-in en la interfaz. Interruptor "Solo participan quienes llegaron" en
  Configuración.
- Escala: la tabla de participantes dibuja de a 200 y busca sin trabarse; el mock importa 25.000
  sin cuadráticos.
- Administración menos amontonada: pestañas con raya, panel lateral solo en Premios, participantes
  con filtros con conteo y acciones en "Más", filas de dos líneas, consola del tablero con ajustes
  plegados, tablas neutras por omisión (`DataTable`).
- El administrador ve todos los módulos (Eventos y Convocatorias encendidos por omisión); nombres
  nuevos de las tarjetas: Rifas en vivo, Agenda de eventos, Invitaciones, Marca y ajustes.
- Demo: "Fiesta de Navidad Corporativa 2026" con 50 presentes y 39 premios (30 bonos, 5 tablets).

#### Pendiente del frontend

- B18: reescribir las pruebas de Playwright (`frontend/e2e`), que siguen probando CRM y módulos
  quitados.
- B19: script de datos de prueba (padrón de 25.000, premios de 10.000) para el ensayo.
- Anular a un ganador ausente desde el tablero (hoy se hace en la pestaña Ganadores).
- Pantalla "Mi plan" y la del superadministrador para solicitudes de plan (B15).
- Campos visibles configurables del participante (B16) cuando el servidor tenga A29.
- Cambiar a `?limit=36` en la ruleta clásica cuando exista R14.
- Actualizar las imágenes base del Dockerfile del frontend (el editor marca vulnerabilidades).

#### Decisiones que faltan de Robert

Precios de Básico, Pro y Avanzado; datos bancarios para la transferencia; correo remitente; datos
legales del titular; servidor y dominio; si el registro se enciende el miércoles (recomendado: no);
salón con o sin internet; quién de Banreservas recibe la capacitación.


---

## Auditoría de seguridad: lo ya corregido y el detalle original (docs/security-audit-2026-11.md)

### Auditoría de seguridad — noviembre 2026 (run-1)

> **Run-2 (2026-11-26/27):** perfil `standard`, 24 agentes. La cobertura quedó cerrada: el crítico
> final no devolvió trabajo pendiente.
> - **Informe:** en `C:\Users\Ro.Guzman\security-audit-skill\sorteo360\run-2\` (`REPORT.md`,
>   `NEEDS-VALIDATION.md`, `QUALITY.md`).
> - **Arreglos:** F1, F2 y NV1 a NV6 están aplicados en el árbol de trabajo, sin commit.
> - **Sigue abierto:** la separación de cuentas dentro de convocatorias.

> **Actualización 2026-11-24:** los 4 confirmados y los pendientes 2, 4, 5 y 7 ya están corregidos
> (S1.3 y S1.4 en `plans/bloques-pendientes.md`). Siguen abiertos el 1, el 3 y el 6 (tarea S1.5).

Estado al 2026-11-23, para retomar en la próxima sesión. Es una revisión **parcial** (perfil `quick`): no afirma cobertura completa.

- **Informe completo y evidencias:** fuera del repo, en `C:\Users\Ro.Guzman\security-audit-skill\sorteo360\run-1\` (`REPORT.md` en español, `FINDINGS-DETAIL.md`, `NEEDS-VALIDATION.md`, `findings.json`, `coverage-ledger.json`, `agents/sandbox-runner/artifacts/`).
- **Código revisado:** el árbol de trabajo sobre el commit `6c77c011` (muchos cambios sin commitear).
- **Sin revisar:** `crm-service/` y lo que solo existe en HEAD.

#### Estado al 2026-12-10

Verificación sobre el árbol sin commit, **con otros agentes editándolo a la vez** (contactos y
endurecimiento). No es una auditoría nueva y no cubre lo escrito después de cada corrida.

##### Pruebas

| Corrida | Resultado |
|---|---|
| Backend, unitarias (plataforma, events, convocatorias, notifications) | 1.694 de 1.694 |
| Integración: convocatorias y notifications | 446 de 446 y 152 de 152 |
| Integración: events | 760 de 761. Falló `RaffleScaleTests` (25.000 participantes y 10.000 premios) |
| Frontend: `npm test`, tipos, build y lint | 221 de 221; sin errores; 1 aviso de lint |

- La prueba de escala **está sin diagnosticar**: no se guardó qué meta de tiempo incumplió y la máquina
  estaba cargada. Repetirla sola:
  `dotnet test events-service/Sorteo360.Events.Tests.Integration --filter Category=Scale`.
- Las pruebas de Playwright (`e2e/`) no se corrieron.

##### Dependencias

- **NuGet:** `dotnet list package --vulnerable --include-transitive` no encontró ninguna.
- **npm:** 30 avisos (3 críticos, 11 altos, 16 moderados). No se aplicó ningún arreglo.
  - **Dependencias de producción, altos:** `react-router` (redirección abierta) y `dompurify` (XSS)
    se arreglan con `npm audit fix`. `brace-expansion` también.
  - **`exceljs` → `unzipper`, `glob`, `uuid`:** el único arreglo que ofrece npm es
    `--force`, que baja `exceljs` a 1.7.0 (cambio incompatible). No usarlo sin revisar.
  - **Los 3 críticos** (`vitest`, `tinypool`, `cross-spawn`) son de desarrollo. `vitest` y
    `tinypool` piden pasar a `vitest` 5 (cambio mayor).
- Antes de `npm audit fix`, cerrar los demás agentes y el Vitest del editor.

##### Endurecimiento que ya está resuelto en el código

Comprobado hoy leyendo el código; los demás puntos de la lista no se revisaron.

- El secreto de webhook que propone la UI es aleatorio (`ConexionApiWebhookModal.tsx`).
- El header `Authorization` del modal de webhooks no se guarda ni se lee de `localStorage`.
- La lectura anónima de feature-switches devuelve solo clave y estado.

#### Estado al 2026-11-25

- **Confirmados 1–4:** corregidos el 2026-11-24 (S1.3).
- **Pendientes 2, 4, 5 y 7:** corregidos el 2026-11-24 con el filtro de cuenta (S1.4).
- **Pendiente 1 (convocatorias sin cuentas):** mitigado. `account_admin` ya no trae roles de
  convocatorias ni de check-in (realm JSON y `scripts/keycloak-endurecer.sh`), y el registro
  anónimo está cerrado en el backend (S1.1). Separar cuentas dentro de convocatorias sigue sin hacer.
- **Pendiente 3 (QR de otra persona):** corregido. Un reenvío responde 200 con
  `alreadyRegistered: true` y sin referencia ni QR; la entrada le llega a su dueña por correo.
- **Pendiente 6 (iframe):** corregido. Caddy y nginx mandan `X-Frame-Options: DENY` y
  `frame-ancestors 'none'`.
- **Endurecimiento:** cabeceras de seguridad en Caddy (también en el dominio de autenticación) y
  nginx; consola de Keycloak cerrada al público; el cliente `sorteo360-app` sin `localhost` en
  producción y con PKCE S256 obligatorio; `.env.prod` en `.gitignore`.
- **Sigue abierto:** el 200 frente al 201 revela si un correo está inscrito; las imágenes sin fijar
  por digest; los demás puntos de "Endurecimiento" de abajo.

#### Resultado

De 12 candidatos: **4 confirmados, 7 pendientes de validación y 1 descartado.**

##### Confirmados (con prueba en sandbox y verificador independiente)

| Severidad | Hallazgo | Dónde | Corrección |
|---|---|---|---|
| Media | El nombre y la empresa del registro anónimo se insertan como HTML sin escapar en el email de activación. `PlanRequestNotifier` repite el mismo patrón en el correo al administrador | `events-service/Sorteo360.Events.Infrastructure/Notifications/AccountOnboardingNotifier.cs:48-52`, `PlanRequestNotifier.cs:65` | Pasar los valores como placeholders en `SharedData`, igual que `RaffleWinnerNotifier` |
| Media | events-service cuenta un salto de proxy y en prod hay dos (Caddy → nginx), así que el límite de alta de cuentas (10/min) queda global. Solo afecta a usuarios legítimos con `SIGNUP_ENABLED=true` | `events-service/Sorteo360.Events.Web/Program.cs:41` | `AddProxyHeaders(proxyHopCount: 2)` y un test |
| Media | Un xlsx de 1,6 KB con una hoja que llega hasta la columna XFD ocupa el parser más de 20 s por subida | `convocatorias-service/Sorteo360.Convocatorias.Infrastructure/Uploads/SpreadsheetParser.cs:67-74` | Rechazar hojas con más de unas 50 columnas antes de MiniExcel, usar `IgnoreEmptyRows = true` y aplicar `MaxDataRows` dentro del bucle |
| Baja | Repetir la clave `email` en el JSON salta el límite por correo del registro público: el limitador lee la primera y el binder la última | `convocatorias-service/Sorteo360.Convocatorias.Web/RateLimiting/PublicRateLimitPartitions.cs:152` | `AllowDuplicateProperties = false` en `ConfigureHttpJsonOptions` |

##### Pendientes de validación (necesitan Postgres; el test exacto de cada uno está en `NEEDS-VALIDATION.md`)

1. **convocatorias-service no tiene tenants, solo comprueba roles.** Un `account_admin` (que el registro anónimo concede) puede listar, exportar `participants.csv`, lanzar campañas y registrar entradas de cualquier tenant.
2. **`prizes/draw-batch` y `prizes/image[/remove]` no comprueban de qué cuenta es el evento.** Permiten sortear y cambiar fotos en la rifa de otro tenant. Causa: `RaffleService.cs:1161`, `:1000` y `:1066` usan `LoadAsync` sin `GetEventStatusAsync`.
3. **Una inscripción pública repetida devuelve el QR de acceso de otra persona** a quien conozca su email. Es un fallo de diseño: la spec 06 §4.1 lo pide.
4. **`GET prize-draws/by-code/{code}` busca el código en todos los tenants.** Causa: `RaffleRepository.cs:1113`.
5. **`DELETE events/{id}/images/{imageId}` permite borrar imágenes de eventos de otro tenant.** Causa: `EventImageRepository.cs:96`.
6. **El SPA se puede meter en un iframe**: no hay X-Frame-Options ni frame-ancestors en Caddy ni en nginx.
7. **Otro tenant puede ocupar primero la clave de branding de un evento** y dejar al dueño con 409.

Los pendientes 2, 4, 5 y 7 tienen la misma causa: las tablas hijas no tienen filtro de cuenta en EF. Un filtro que pase por el evento, o un `account_id` desnormalizado, los cierra todos.

##### Descartado

**"Keycloak de producción importa usuarios de demo con `localdev`."** Keycloak 26.6 aborta el import (`invalidPasswordMinLengthMessage`) porque la política `length(10)` del realm rechaza `localdev`. Termina con código 1 sin crear usuarios. Para operaciones esto implica dos cosas:
- **Volumen nuevo:** un despliegue con este realm no arranca Keycloak.
- **Producción ya en marcha:** su realm no salió de este archivo tal como está hoy. Hay que revisar en la consola qué usuarios tiene.

#### Próximos pasos, en orden

1. ~~**Cerrar `/v1/accounts/signup` y `/activate` en el backend.**~~ Hecho el 2026-11-24 (`Accounts__SignupEnabled`, 404 apagado, `SignupGateTests`). `SIGNUP_ENABLED=false` solo oculta las páginas del SPA, y esas rutas son la puerta para el pendiente 1 y para el confirmado del xlsx. La otra opción es quitar los roles de convocatorias del compuesto `account_admin`.
2. ~~**Actualizar `System.Security.Cryptography.Pkcs 10.0.0`.**~~ Hecho el 2026-11-24: fijado a 10.0.15 en `Directory.Packages.props` (GHSA-846f-f764-76mx y GHSA-2fmv-rv2c-59x7).
3. ~~**Corregir los cuatro confirmados.**~~ Hecho el 2026-11-24, cada uno con su prueba: los correos de activación y de plan pasan los valores en `SharedData` (`OnboardingAndPlanNotifierEscapingTests`); `proxyHopCount: 2` (`ProxyHeadersTests`); xlsx de más de 50 columnas da `400 UPLOAD_TOO_MANY_COLUMNS` antes de MiniExcel (`SpreadsheetParserTests`); JSON con clave repetida da 400 en convocatorias (`PublicRateLimitingTests`).
4. **Pendientes 2, 4, 5 y 7: hechos el 2026-11-24** (`EventChildTenantIsolationTests`). El filtro pasa por el evento: `draw-batch` y la foto de premios leen el evento primero, `by-code` hace join con `Events`, `EventImageData` tiene filtro por `Events.Any`, y el branding de evento da 404 si el evento no es de la cuenta. No se puso filtro global en `Raffles`: los webhooks anónimos leen la rifa sin cuenta. **Siguen abiertos el 1 (convocatorias sin tenants), el 3 (QR de otra persona) y el 6 (iframe).**
5. **Revisar en la consola de Keycloak de producción los usuarios del realm `sorteo360`.**
6. **Lanzar una auditoría `standard`** sobre las seis áreas que no se revisaron:
   - subida y entrega de archivos en events, y los PDFs (acta notarial y credenciales);
   - límites de importación masiva y del PDF de credenciales;
   - solicitudes de plan y la excepción de platform-admin en `/v1/admin`;
   - workers en segundo plano sin usuario en la petición (`RaffleWinnerNotificationWorker`, `PlanExpirationWorker`, `CampaignHandoffWorker`, el drain de notificaciones);
   - llamadas de convocatorias a events con la cuenta de servicio, que podrían llevar datos de eventos de otro tenant a un correo de campaña;
   - alcance del historial de notification-service (`HistoryScope.ForCaller`).

#### Endurecimiento (no son hallazgos)

**Despliegue y borde**
- La consola de Keycloak (`/admin` y `/realms/master`) es pública en AUTH_DOMAIN.
- `.gitignore` no cubre `.env.prod`.
- Ni Caddy ni nginx envían cabeceras de seguridad (CSP, HSTS, Referrer-Policy, nosniff).
- Las imágenes `caddy:2-alpine` y `keycloak:26.6` no están fijadas por digest.
- El realm de prod mantiene el redirect `http://localhost:*` y no exige PKCE.
- El ADR-0016 está desactualizado: dice que prod no monta el realm.
- `docker-compose.salon.yml` define `NOTIFICATIONS_TRANSPORT`, pero el servicio no la lee.

**Webhooks de rifas**
- El chequeo de plan y de existencia del evento va antes que el de la clave.
- La ruta por evento no tiene HMAC ni ventana anti-replay.
- La respuesta de importación devuelve el roster completo con datos personales.
- Queda un fallback muerto a una clave global.
- ~~La UI propone un `whsec_<eventId>` predecible.~~ Resuelto (ver 2026-12-10).

**events**
- `proyector` lee datos personales (es intencional).
- `DrawBatchAsync` responde 404 después del commit.
- ~~Los feature-switches anónimos exponen `ChangedById` y `ChangedByName`.~~ Resuelto (ver 2026-12-10).
- La validación del email de registro es solo `Contains('@')`.

**convocatorias**
- El 200 frente al 201 del registro público revela si un email está inscrito.
- Las rutas internas no tienen rate limit.
- El check-in de `event_staff` no está limitado por evento.

**notification-service**
- No se valida la URL de List-Unsubscribe.
- El asunto solo elimina CR/LF.

**Frontend**
- ~~El modal de webhooks guarda un header Authorization en localStorage y el logout no lo borra.~~ Resuelto (ver 2026-12-10).
- `http.ts` no codifica los segmentos de ruta.
- El branding en localStorage se comparte entre cuentas.

#### Cómo retomar

- **Repetir las pruebas confirmadas.** El arnés está compilado en `...\run-1\agents\sandbox-runner\scratch\src\harness`, sobre una copia del código del 2026-11-23. Si el código cambió, primero hay que volver a copiar los proyectos. Para correrlo, sin red:

  ```bash
  SC="C:/Users/Ro.Guzman/security-audit-skill/sorteo360/run-1/agents/sandbox-runner/scratch"
  MSYS_NO_PATHCONV=1 docker run --rm --network none --memory 3g --cpus 4 --pids-limit 1024 \
    -v "$SC/src:/src" -w /src/harness -e HOME=/src/.home -e DOTNET_CLI_HOME=/src/.home \
    -e NUGET_PACKAGES=/src/.nuget mcr.microsoft.com/dotnet/sdk:10.0 \
    dotnet bin/Release/net10.0/Harness.dll all
  ```

  Después de corregir, los confirmados deben dar:
  - **5 (email):** el HTML sale escapado (`&lt;a`).
  - **6 (proxies):** con la configuración nueva, la IP del cliente.
  - **7 (`email` duplicado):** el cuerpo se rechaza.
  - **8 (xlsx):** el rechazo llega en menos de 1 s.
- **Próxima auditoría.** Lanzar `/security-audit` con perfil `standard` en `...\security-audit-skill\sorteo360\run-2`. La corrida leerá el ledger y los hallazgos de run-1 como corrida previa.
- **Validadores en Windows.** Los validadores del skill no leen archivos en Windows porque Node no tiene `O_NOFOLLOW`. Usa el envoltorio guardado junto a la evidencia, que llama a `validateDocument` sin cambios: `node ...\run-1\validate-windows.cjs findings|ledger <archivo.json>`.
- **Disco.** Las imágenes `mcr.microsoft.com/dotnet/sdk:10.0` y `quay.io/keycloak/keycloak:26.6` siguen descargadas, y la caché de NuGet está en el scratch. Se pueden borrar cuando ya no hagan falta.


## S2, API de puntos y facturas (2026-12-11)

Hecha en tres partes: claves de API por cuenta con firma obligatoria (ADR-0038); regla de conversión por
evento y `POST /entries` idempotente por `reference`, tras el interruptor `api.entries`; lote, anulación
total, protección del padrón e historial en la consola. Decidido por Robert (2026-12-10): sobrante por
factura, anulación solo total, se aceptan facturas mientras algún sorteo del evento esté en borrador,
planes Pro y Avanzado, tope por persona sobre el total de boletos. Contrato en
`events-service/docs/raffles.md`.

## 2026-12-11 — Ruleta de premios instantáneos en stand (S14)

- Implementado módulo completo `PrizeWheels` en `events-service` (tablas `prize_wheel`, `prize_wheel_segment`, `prize_wheel_player`, `prize_wheel_spin`, migración `AddPrizeWheels`, algoritmo de tanda con `RandomNumberGenerator`, bloqueo `SELECT ... FOR UPDATE`, idempotencia por `request_id`, interruptor `sorteo.prize-wheel` apagado al nacer, plan Pro/Avanzado, rutas autenticadas, SSE sobre `RaffleScreenHub` y registro público con `PublicRateLimits.PrizeWheel`).
- Implementado frontend completo en `frontend/src/features/ruleta-stand/`: contratos (`types.ts`, `client.ts`, `http.ts`, `prizeWheelMock.ts`), configuración con vista previa, stand (`RuletaAnimacion` ampliada a ~680 px con color por categoría y manejador único de toque/clic/teclado), control móvil del personal, registro público anónimo con turno QR, seguimiento, entrega de premios y descarga CSV.
- Documentado en `events-service/docs/prize-wheels.md`.
