# Sorteo360: lo pendiente

## Estado al 2026-12-20

Solo lo abierto. Reglas y contratos: `reglas.md`. Historial: `tareas-completadas.md`. Al terminar
una tarea, moverla a `tareas-completadas.md`.

### Producción (Contabo)

- [ ] Desplegar `events-service` y `frontend`, con respaldo de la base antes
      (`docs/deploy-sorteo360.md`). En `.env.prod`: `QUICK_RAFFLE_IP_HASH_KEY` y
      `CONNECTORS_SECRET_KEY` (`openssl rand -base64 32`; si ya tiene valor, no cambiarla).
- [ ] Activar `walk_ins` en los eventos con inscripción abierta al público.
- [ ] Levantar `convocatorias-service` y `notification-service`:
      `COMPOSE_PROFILES=events,convocatorias,notifications,frontend`, variables `SMTP_*` y
      `NOTIFICATIONS_FROM_ADDRESS`. Detalle en `tareas-completadas.md`, E1.3.
- [ ] Confirmar que no quedan contenedores del stack de desarrollo (`sorteo360-*` sin `-prod`,
      contraseñas `localdev`).
- [ ] Revisar en la consola de Keycloak los usuarios del realm `sorteo360`.

### Código

- [ ] E2E `sorteo-sesiones.spec.ts` (inscripción pública sin choques) falla desde antes del 2026-12-18: el módulo `walk_ins` que marca la prueba no queda guardado en el mock (el evento termina con los módulos de su tipo) y el formulario responde "No encontramos a esa persona". Falta encontrar quién lo pierde.
- [ ] Plan de los hallazgos de seguridad y calidad (`plans/plan-hallazgos-seguridad.md`): abiertos el paso 1 (usuarios demo), el 2 (CSP a bloqueo) y el 11 (partir `mockClient.ts`); ver CI del job `integration`.

- [ ] Seguridad: lo abierto de `docs/security-audit-2026-11.md` (npm audit, prueba de escala).
- [ ] Seguridad (corrida 5, `docs/security-audit-run5-2026-12-20.md`): pasar el CSP de reporte a
      bloqueo tras mirar la consola en el despliegue real; cambiar o deshabilitar los usuarios demo
      del realm en producción; clave de webhook por evento sin firma ni anti-repetición; prueba de
      `no-store` (pide Docker/Postgres); `exceljs` deja 5 avisos moderados (glob dentro de
      archiver; solo exporta en el navegador, donde no se usa).
- [ ] Rediseño: Campañas/Invitados/Check-in siguen como tablas (decisión: sus columnas de cifras y
      las pruebas e2e dependen de las filas). Móvil y oscuro revisados el 2026-12-20.
- [ ] Calidad: partir `api/mock/mockClient.ts` (6.500 líneas). Los 2 ciclos de importación que
      marcó ruflo son solo de tipos (sin efecto en ejecución).
- [ ] Guion manual C3 (gafetes con celular, cola sin red, sorteo en dos pantallas, acta y correo).
      Era para Banreservas: decidir si se corre para el próximo evento o se descarta.

### Decisiones de Robert

Decididas el 2026-12-20: lo que va al proyector se modera siempre antes (ya no hay muro abierto);
sin planes ni precios por ahora, todo sigue por solicitud; SMTP, remitente y códigos de dominio
quedan para cuando salga con el dominio oficial.

1. Proveedor SMTP y remitente (SPF, DKIM, DMARC), con el dominio oficial.
2. Datos legales (`frontend/src/features/legal/legalDatos.ts`, siguen con `[...]`) y abogado.
3. Tipos de evento y de sorteo propuestos (`tiposDeEvento.ts`, `tiposDeSorteo.ts`).
4. Precios de los planes y datos bancarios (por ahora todo por solicitud).
5. Nombre del repo nuevo (el remote sigue en `mitur-git/pgti360`).
6. Hosting: seguir en Contabo o probar Railway/Fly (`docs/deploy-paas-railway-fly.md`, sin ejecutar).

### S1, sorteo ponderado (2026-12-10, sin commit ni despliegue)

- [ ] Hacer un sorteo ponderado en la app (con el stack levantado) antes de desplegar.
- [ ] Al desplegar: encender «Sorteo ponderado por boletos» en Admin → Interruptores (nace apagado).
- [ ] Mapear los boletos en los conectores (`roster_url`, consulta externa), si un cliente lo pide.
- [ ] Prueba de escala (laptop, 2026-12-10, sola): solo pasan las puertas. Importar 30 s, padrón
      2,75 s, check-in p95 185 ms, cada giro p50 372 ms / p95 2,8 s, iniciar 29 s, acta 38 s. El giro
      salió peor que el 2026-11-26 (157 / 296 ms): comparar contra HEAD sin S1 o medir en el servidor.

### S2, API de puntos y facturas (hecha en la rama `feat/boletos-y-claves-api`, sin despliegue)

- [ ] Probar en la app con el stack levantado: crear una clave, guardar la regla y mandar facturas.
- [ ] Al desplegar: comprobar que ningún evento tenga `webhook_secret` vacío
      (`docs/deploy-sorteo360.md` §8.2) y encender «Sorteo ponderado» y «API de facturas y puntos».

### S4, sorteo por facturas (2026-12-12, sin commit ni despliegue)

Mockups aprobados en `s4-mockups/`. API hecha en `events-service` (`docs/raffles.md`, "Invoice portal").

- [ ] Probar S4 en la app con el stack levantado (frontend hecho; solo probado en modo mock).
- [ ] Al desplegar: encender «Sorteo ponderado» y «Sorteo por facturas» (nace apagado).
- [ ] Decidir: lectura del NCF desde la foto (hoy se escribe a mano); NCF único por evento aunque dos
      comercios pueden repetirlo (faltaría el RNC); plan (hoy Pro y Avanzado); plazo de borrado de
      cédulas y fotos (Ley 172-13).

### S5, QR en pantalla y registro al instante (2026-12-13, sin commit ni despliegue)

- [ ] Probar con el stack levantado y un celular. El QR sale en el proyector con `walk_ins`, sin
      exigir check-in, con premios por sortear y con la pantalla en espera.
- [ ] Decidir: el formulario admite 30 envíos por minuto por IP; en un salón con un solo Wi-Fi se
      queda corto (`PublicRateLimits.EventRegistration`).
- [ ] `sorteo-sesiones.spec.ts` falla a ratos: la casilla «Registro en la puerta» a veces no guarda.

### Después

- [ ] Roadmap de modalidades 2027 (`roadmap-sorteos-2027.md`, desde el 8 de enero).

### Avisos

- El `.env` local desapareció el 2026-11-28 y se rehízo desde `.env.example`; no se averiguó qué lo
  borró (¿OneDrive?).

### S6, puntualidad / early bird (2026-12-14, sin commit ni despliegue)

- Regla por sorteo, solo en borrador: hora de corte y "solo puntuales" o "boletos dobles". Trae la
  migración `AddRaffleEarlyBird`.
- El interruptor `sorteo.early-bird` nace apagado y, como los demás que nacen apagados, se enciende
  por la API (`PUT /v1/feature-switches/sorteo.early-bird`).
- Falta probar con el stack real. La vista previa del borrador puede tardar 30 s en reflejar el cambio.

### Revisión del trabajo de S7–S16 (2026-12-15, sin commit)

Corregido en esta revisión: 9 errores de tipos del frontend (`ics.ts` perdió `downloadIcs` y
`diaSiguiente`, imports que faltaban, `source: 'youtube'`, respuesta del mock), la prueba de
`RaffleVisualStyle` y los tres fallos de la lista de espera y el calendario de sesiones (abajo).
Pasan: frontend `tsc`, `lint` y 235 pruebas; backend compila y 854 unitarias. **No se corrieron** las
de integración ni Playwright (Docker apagado).

- [ ] **Las dinámicas guardan su estado en memoria del proceso** (`static ConcurrentDictionary`):
      álbum, pozo, PIN, reglas de multiplicador, boletos del talonario, cantador del bingo, pasaporte,
      trivia en vivo, encuesta, pick'em, geocerca, canastas, ranking de ventas, certificados de
      verificación, enlaces del angelito y la lista de espera de sesiones. Al reiniciar el contenedor
      se pierden (PIN sin canje, angelito sin enlace, pozo en cero) y con dos réplicas cada una ve lo
      suyo. Antes de ofrecerlas a un cliente hay que pasarlas a tablas (migración) y a la cuenta.
- [ ] Esas rutas no miran interruptor ni plan: ninguna usa `IFeatureSwitchRepository`, aunque el
      roadmap dice que nacen apagadas.
- [ ] Lista de espera de sesiones: nadie avisa a quien sube ni lo inscribe, y el motivo de cancelación
      no se guarda. Hoy solo cuenta posiciones.
- [ ] Las rutas públicas de las dinámicas (`album/claim`, `promo-pins/redeem`, `passport/scan`,
      `survey-entry`, `pickem/predict`, `geofence/check-in`, `baskets/allocate`) escriben en el padrón con
      `bypassAccountFilter` y un correo sin verificar; revisar cada una contra abuso (30 por minuto por IP).
- [ ] Las rutas autenticadas de esas dinámicas ahora pasan por `OwnedEventFilter` (404 si el evento no es
      de la cuenta). Falta una prueba de integración con dos cuentas.

### Pantallas personalizables por empresa (2026-12-15, sin commit)

- **Hecho:** plantilla de pantallas por cuenta (`events.account_screen_template`, migración `AddAccountScreenTemplate`; `GET/PUT v1/account/screen-template`, y `v1/platform/accounts/{id}/screen-template` para la plataforma). Un sorteo nuevo arranca con una copia de la plantilla (no queda enlazada). Módulos y textos por pantalla (proyector, pantalla del premio) en `features/sorteo/diseno.ts` (`PANTALLAS`); Configuración → Marca edita la plantilla; cada sorteo tiene "Módulos de las pantallas" con "Usar el diseño de la empresa".
- **Pantalla a la medida:** registro `features/sorteo/pantallasEmpresa/registro.ts` (ejemplo `minimalista`). Solo la plataforma asigna la clave (Clientes → "Pantalla a la medida"); el sorteo solo la activa/desactiva (`usarPantallaPropia`). Pantalla nueva = componente + línea en el registro.
- **Pruebas de integración:** las 3 que fallaban (OpenAPI summary/401 y rutas anónimas) eran de las rutas de S7–S16: se les puso summary, 401 y 200 y se actualizó la lista de rutas públicas. `dotnet test ...Tests.Integration --filter "Category!=Scale"` queda por reconfirmar completo.
- **Pendiente:** la pantalla del premio a la medida (`Premio`) y el tablero a la medida no tienen ejemplo; no hay prueba Playwright de este flujo; las dinámicas S7–S16 siguen en memoria y sin interruptor/plan.

### Soporte desde su cuenta, landing y robustez de dinámicas (2026-12-15, sin commit)

- **Soporte desde la cuenta de la plataforma:** en el sorteo, "Módulos de las pantallas" ofrece a `platform-admin` "Diseño de un cliente": copia al sorteo la plantilla del cliente y, si la tiene, su pantalla a la medida (`displaySettings.pantallaPropia`, que manda sobre la de la cuenta). No toca la cuenta del cliente.
- **Landing:** nuevas funciones (diseño a la medida, dinámicas, boletos por factura/puntos, certificado verificable), sección "Sorteo gratis" y dos preguntas frecuentes.
- **Dinámicas persistidas** (`events.modality_state`, migración `AddModalityState`, `PersistentModality<T,TState>`): jackpot, PIN promocionales, talonario, amigo secreto e interruptores por cuenta sobreviven al reinicio. Pozo y PIN guardan solo lo necesario (PIN solo como hash).
- **Interruptor `sorteo.dinamicas`** (encendido por omisión; manda el de la cuenta, luego el global): apaga las rutas autenticadas de bingo, canastas, pasaporte, trivia, encuesta, pronósticos, geocerca, álbum, jackpot, PIN, multiplicador, talonario y amigo secreto con `403 FEATURE_DISABLED`. Los overrides por cuenta ya no son código muerto.
- **Bug:** `GET /v1/accounts/me/feature-switches` era inalcanzable (el catch-all `accounts/{**path}` lo tapaba y daba 405); ahora es `GET /v1/account/feature-switches`.
- **Todas las dinámicas persisten ya** (2026-12-15): además de las cuatro anteriores, álbum, multiplicador, geocerca y certificados usan `PersistentModality`; bingo, canastas, ventas, pasaporte, perks, trivia en vivo, encuesta y pronósticos usan `ModalityMap` + `ModalityPersistenceFilter`.
- **Rondas 1–4 de auditoría y mejoras (2026-12-15):**
  - Enrutamiento `/v1/public/*` y `Permissions-Policy: geolocation=(self)` corregidos en `nginx.conf` y `vite.config.ts`.
  - `ModalityPersistenceFilter` usa `IServiceScopeFactory`, serialización por evento y no persiste ante 4xx/5xx; orden de filtros (`OwnedEventFilter` → `DinamicasSwitchFilter` → `ModalityPersistenceFilter`) corregido en todas las dinámicas (incluido Bingo).
  - `SessionWaitlistQueue` y `LoyaltyLedger` persisten ya en `events.modality_state` vía `PersistentModality`.
  - `AddTicketsAsync` atómico bajo bloqueo de padrón y `CountByEventIdAsync` en SQL para el límite del plan en webhooks/registro público.
  - Contrato `AccountId` propagado de `events-service` a `convocatorias-service` con verificación de pertenencia en `RegistrationWindowEndpoints`, `CampaignEndpoints` y `CancellationNoticeEndpoints`, y atribución directa en registros públicos sin token.
  - UI de administración: modal de interruptores por cuenta en `ClientesPage`, editor de pregunta NPS en `DinamicasAvanzadasPanel`, y `/app` separado en espacios y variedades de sorteos.
  - `SendQueue.SettleSql` protegido contra sobrescritura de estados terminales de webhooks SendGrid.
  - `scripts/backup-postgres.sh` respalda también volúmenes `events-files` y `events-dataprotection`.
  - Pendientes reales de código: auto-inscripción/correo al subir en lista de espera de sesiones, pruebas de integración/E2E con Docker y decisiones de negocio/despliegue.

### Campañas de fidelidad sin evento (2026-12-17, solo especificación)

Spec en `docs/specs/loyalty/00-campaigns.md`: `campaign_id` real, puntos con vencimiento (12 meses por
omisión), canje por boletos, premios instantáneos y pago en caja, bono por BIN/producto/método de pago.

- [ ] Construir en el orden de la spec (dominio y migración → API → canjes → `campaign_id` en el motor → consola).

### Funciones de la competencia (2026-12-18, solo plan)

Plan por fases en `plans/plan-funciones-competencia.md` (check-in y puerta, registro, gafetes, campaña
de fidelidad, integraciones). Empieza con la Fase 0: verificar en el código qué ya existe.

- [x] Fase 0: tabla «ya está / parcial / falta» (verificada en `plans/plan-funciones-competencia.md`).
