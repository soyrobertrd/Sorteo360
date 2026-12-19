# Plan de ejecución: funciones tomadas de Swapcard, Eventtia, Eventee y ClearEvent

Fecha: 2026-12-18. Origen: `docs/analisis-swapcard-eventtia.md` (páginas públicas) y las pantallas
vistas con la cuenta de prueba de ClearEvent (menú del evento) y de Eventee (dashboard).
No se vieron las secciones internas de Eventee (Content, Engagement, People, Settings) ni las de
ClearEvent salvo el dashboard; lo que sigue de ellas sale de sus páginas públicas.

Reglas del plan: no se copia código, textos ni diseño de terceros; solo se toma la idea de la
función. Cada fase termina con pruebas y se sale tras `docs/specs` + migración EF cuando toque datos.
Tras cada cambio importante, hacer commit.
Tamaños: S ≤ 2 días, M ≤ 1 semana, L > 1 semana.

## Fase 0: verificar lo que ya existe (S)

Antes de construir, confirmar en el código qué cubre hoy Sorteo360 (el análisis lo infiere de las
notas, no del código):

- [x] `event_door`: ¿restricción por tipo de asistente, ventana horaria y salida?
- [x] Cola sin red del check-in: contrato, hora real del escaneo, duplicados.
- [x] Búsqueda manual en puerta y su rastro en el registro de check-ins.
- [x] Gafetes: qué datos y qué formato imprimen hoy.
- [x] Convocatorias: tipos de formulario, estados del solicitante, recordatorios.

Salida: tabla «ya está / parcial / falta» verificada en el código el 2026-12-18 (ver ajustes aplicados en Fases 1–4):

| Capacidad | Estado | Qué ya está en el código | Qué falta / brecha |
| --- | --- | --- | --- |
| `event_door` — tipo de asistente | **parcial** | `events.event_door.audience` (`EventDoorData.cs`, `EventDoorConfiguration.cs` con `ck_event_door_audience IN ('all','participants','vendors')`, `DoorAudience` en `Doors.cs`). `DoorService.CheckInAsync` bloquea participantes en puertas `vendors` (`409 DOOR_VENDORS_ONLY`); `VendorService.AccessAsync` bloquea proveedores en puertas `participants` (`VendorAccessResult.DeniedDoor`). `PuertasCard.tsx` permite elegir `audience` en puertas generales (`!d.sessionId`) y `PuertaPage.tsx` enruta según `puerta?.audience`. | Solo 3 valores fijos (`all`/`participants`/`vendors`); falta soporte a tipos de participante configurables (VIP, prensa, etc.) y selector de audiencia en puertas de sesión. |
| `event_door` — ventana horaria | **falta** | Solo existe ventana horaria para proveedores en `VendorService` (`denied_window`). | `EventDoorData` / `event_door` no tiene columnas de horario (`opens_at`/`closes_at`) ni validación en `DoorService.CheckInAsync` ni UI en `PuertasCard.tsx`. |
| `event_door` — salida (check-out) y aforo | **falta** | `events.check_in` (`CheckInData`, `CheckInConfiguration.cs`) registra `at` y `undone_at` (`POST .../door/check-in/{checkInId}/undo`); `VendorDirection` tiene `in`/`out` solo para proveedores. `DoorErrors.CapacityReached` (`DOOR_CAPACITY_REACHED`) valida límite de participantes del plan (`IPlanLimitGuard`). | Sin `checked_out_at` ni `direction` en `events.check_in`; sin columna `capacity` ni control de aforo físico por puerta en `event_door`. |
| Búsqueda manual en puerta y rastro en `check_in` | **ya está** | `DoorEndpoints.cs`: `GET /v1/events/{eventId}/door/people` (`DoorRepository.SearchAsync` sobre `raffle_participant.search_text` con `PersonText.Fold` y `EmployeeCodeNormalized`) y `POST /v1/events/{eventId}/door/check-in` (`DoorCheckInRequest`). `events.check_in` persiste `method` (`CheckInMethod`: `'qr'`, `'barcode'`, `'typed_id'`, `'name'`, `'manual'`), `checked_in_by_id`, `checked_in_by_name`, `door_id`, `session_id`, `at`, `undone_at`. UI en `PuertaPage.tsx` (y `scanner/DoorListSheet.tsx` para convocatorias). | `raffle_participant` no desnormaliza `method` y `SummaryAsync` no desglosa por `method` (opcional para tablero). |
| Cola sin red del check-in | **parcial** | `frontend/src/features/sorteo/colaCheckin.ts` (`localStorage`, usado en `ParticipantesTable.tsx` y limpiado en `AuthProvider.tsx`) guarda `leidoEn`, deduplica por `codigo` con `idempotencyKey` (UUID) y reintenta transitorios (`NETWORK_ERROR_STATUS`, 408, 429, >=500) hasta `MAX_INTENTOS_CHECKIN = 5` vía `POST /v1/events/{eventId}/raffle/participants/check-in` (`http.ts`). En `convocatorias-service`, `CheckInRepository.StampAsync` hace `UPDATE ... WHERE checked_in_at IS NULL`. | No hay cola offline en `PuertaPage.tsx` (`doorCheckIn`), `PwaScannerPage.tsx` (`useCheckIn`) ni `CheckinPage.tsx`. `vaciarCola` no envía `leidoEn`; backend estampa `clock.GetUtcNow()` e ignora `Idempotency-Key` en `participants/check-in`. Sin `batch-checkin`, sin `doorId`/`action`/`actionAt`, sin resolución por hora real ni check-out offline. |
| Gafetes (badges) | **parcial** | Backend (`events-service`): `IRaffleBadgeRenderer` / `RaffleBadgeRenderer.cs` + `GET /v1/events/{eventId}/raffle/participants/badges.pdf` (`RaffleParticipantWebhookEndpoints.cs`, `MaxBadgesPerPdf = 2000`) genera PDF Letter con MigraDoc (2 cols) y QR PNG real (`Net.Codecrete.QrCodeGenerator`) más `GET .../participants/{code}/qr`. `CheckinPage.tsx` (PDF `[100,150]` mm) y `CredencialesProveedorPage.tsx` / `CredencialesProveedor.tsx` (HTML print) usan `qrcode` real. | `BadgesGeneratorModal.tsx` (usado en `CheckinPage`, `InvitadosEventoDetailPage`, `ParticipantesTable`) genera PDF A4 con jsPDF pero con **QR simulado** y correo simulado con `setTimeout`, y no consume el PDF del backend. Falta plantilla configurable por tipo de asistente conectada al padrón real. |
| Convocatorias — formularios y tipo de participante | **falta** | `PublicFormBuilderModal.tsx` (`FormularioConvocatoriaConfig`, `CampoPersonalizado`) existe solo como UI/mock local; `PARTICIPANT_TYPES` solo en `mockParticipants.ts`. | `RegisterRequest` (`PublicRegistrationContracts.cs`) solo acepta 7 campos fijos (`FirstName`, `LastName`, `Email`, `Phone`, `Company`, `JobTitle`, `Country`) + `EventId` y `Token`; `PublicFormStandalonePage.tsx` y `RegistroInvitacionPage.tsx` solo envían esos 7 campos. Sin entidad de formulario ni reglas condicionales. |
| Convocatorias — enlace único y estados del solicitante | **parcial** | Enlace único **ya está** para eventos privados (`RegistrationService.cs`: `singleUseInvitation`, `IsInvitationSpentAsync`, `CampaignRecipient.RegistrationTokenHash` SHA-256). | Aprobación y estados `aceptó / rechazó / sin respuesta` **faltan**: `Registration.cs` documenta que no hay columna de estado; `Participant.cs` solo expone `Origin`, `SendStatus`, `Registered`, `DeliveryStatus`, `CheckedInAt`. Estados RSVP solo existen en `mockParticipants.ts`. |
| Convocatorias / `notification-service` — recordatorios | **falta** | `TemplateKey.cs` tiene `save_the_date`, `registration_invite`, `registration_confirmation`, `event_cancelled`, `direct_message`. | `SendNotificationRequest.cs` y `NotificationBatch.cs` no tienen programación (`ScheduledAt`/`SendAt`); `NotificationDrainWorker.cs` drena cada 5s de forma inmediata. Sin plantilla ni scheduler de recordatorios. |
| `AccountId` y roles de puerta en convocatorias | **ya está** (sin caducidad) | `CurrentAccountAccessor.cs` (`account_id` / `X-Account-Id`) y `ConvocatoriasDbContext.cs` (`HasQueryFilter` fail-closed en `CampaignData`, `CampaignRecipientData`, `CampaignExclusionData`, `CampaignUploadBatchData`, `CampaignUploadRowData`, `RegistrationData`, `RegistrationWindowData`, `ContactData`). `AuthorizationPolicies.cs` define `CheckInWrite` (`check-in:write`), `CheckInRead` (`check-in:read`), `CheckInServiceRead` (`check-in:service-read`). | Falta caducidad por evento en credenciales/roles de puerta (Fase 1.4). |

## Fase 1: check-in y puerta (M)

Prioridad más alta, es donde Sorteo360 compite en el día del evento. Spec detallada:
`docs/specs/checkin-puerta-fase1.md`.

1. **Contrato offline por lotes** (`batch-checkin` con `attendeeId`, `doorId`, `action`, `actionAt`):
   idempotente, resuelve conflictos por hora real. Extender la cola local hoy limitada a
   `colaCheckin.ts` (modal de Sorteo, que guarda `leidoEn` pero no lo envía) hacia `PuertaPage.tsx`,
   `PwaScannerPage.tsx` y `CheckinPage.tsx`, respetando `Idempotency-Key` en backend. Pruebas de
   integración con reloj simulado.
2. **Salida (check-out)** y aforo por puerta: agregar `checked_out_at` / `direction` en
   `events.check_in` y `capacity` física por puerta en `event_door` (hoy `DoorErrors.CapacityReached`
   solo valida límite del plan).
3. **Reglas de puerta**: ampliar `events.event_door.audience` (hoy fijo en `all`/`participants`/`vendors`
   y sin selector en puertas de sesión) a tipos de asistente configurables y agregar ventana horaria
   (`opens_at`/`closes_at`) en `event_door` y `DoorService.CheckInAsync`; el escaneo fuera de regla
   responde con código de error de máquina (regla de plataforma).
4. **Rol de puerta con caducidad**: credenciales que vencen al cerrar el evento sobre las políticas
   existentes (`check-in:write` / `check-in:read` en `AuthorizationPolicies.cs`). Depende de devolver
   a `account_admin` la asignación de puestos de operación y puerta en convocatorias (`AccountId` con
   `HasQueryFilter` ya está cubierto en `ConvocatoriasDbContext.cs`).
5. **Tablero de llegadas**: por hora, por puerta y por anfitrión (solo lectura, desde `events.check_in`,
   desglosando opcionalmente `CheckInMethod` hoy no expuesto en `SummaryAsync`).

## Fase 2: registro e invitaciones (M)

1. **Formularios por tipo de participante** con preguntas condicionales (convocatorias): persistir el
   esquema hoy simulado en `PublicFormBuilderModal.tsx` y reemplazar los 7 campos fijos de
   `RegisterRequest` (`PublicRegistrationContracts.cs`).
2. **Aprobación del solicitante, estados RSVP y recordatorios**: el enlace único en eventos privados
   ya existe (`RegistrationService.cs`); falta agregar estado en `Registration.cs` (aceptó / rechazó /
   sin respuesta / aprobación) y programación (`ScheduledAt`/`SendAt`) en `notification-service` +
   plantilla de recordatorio en `TemplateKey.cs`.
3. **Cupo por sesión** y reserva de franja.
4. **Inscripción en grupo** (un líder, varios participantes).
5. **Quiosco de registro en sitio**: modo de pantalla completa con solo el formulario de walk-in,
   sin acceso al resto del panel (rol y ruta propios).

## Fase 3: gafetes y operación (M)

Estado 2026-12-19: el PDF de gafetes ya lleva un QR real (`d5764dea`) y se quitó el botón de
envío de pases por correo, que solo simulaba el éxito. Siguen sin hacer: plantilla por tipo de
asistente (el listado del sorteo no expone `participantType`), pase por correo real (plantilla con QR
en `notification-service`), turnos de personal y enlace de equipo.

1. **Generador de gafetes desde el padrón**: conectar el frontend (`BadgesGeneratorModal.tsx`, hoy con
   QR y envío simulados) al generador real del backend (`RaffleBadgeRenderer.cs` /
   `GET .../raffle/participants/badges.pdf`, MigraDoc Letter con QR PNG real) y añadir plantilla
   configurable por tipo de asistente.
2. **Turnos de personal y voluntarios**: puesto, lugar, horario y lista de tareas; vistas para el
   puesto de puerta.
3. **Enlace de equipo** para compartir la puerta (acceso por enlace con vencimiento).

## Fase 4: campaña de fidelidad y gamificación (L)

Sigue `docs/specs/loyalty/00-campaigns.md` (decisiones 2026-12-17: `campaign_id` real, vencimiento
a 12 meses, canje por boletos, premios instantáneos y caja, bono por BIN).

1. Pasos 1–3 de la spec: dominio, API de transacciones, canjes.
2. **Puntos por interacción de evento** (idea de Eventee): el organizador define qué acciones dan
   puntos (asistir, entrar a una sesión, responder encuesta o trivia) y cuántos; se acreditan en el
   mismo libro de la campaña.
3. Paso 4 de la spec: `campaign_id` en el motor de sorteo. Es el tramo grande.
4. **Panel de campaña**: saldo, movimientos, vencimientos próximos.

## Fase 5: integraciones y datos (S–M)

1. **Alcances (scopes) en las llaves de cuenta**: `attendees:*`, `checkpoints:*`, `webhooks:*`
   (ADR-0038).
2. **Webhooks**: eventos `attendee_created`, `check_in`, `check_out`, idempotentes y filtrables por
   evento. Revisar lo que ya envían `events-service` para no duplicar.
3. **Enlace mágico / QR del evento** para que el asistente entre directo a su pase.

## Módulo adicional: mensajes entre compañeros en la fiesta (S–M)

Pedido directo del usuario. Spec detallada: `docs/specs/mensajes-companeros.md`.

1. **Propósito**: las personas de la fiesta pueden dejar un mensaje o dedicatoria a otro compañero
   del padrón del evento.
2. **Privacidad y moderación**: soporta mensajes públicos (muro/proyector) y privados (solo visibles
   en el pase del destinatario), con modo moderado por defecto antes de proyectarse.
3. **Persistencia**: tabla propia `events.peer_message` (evita contención de escritura frente a un
   JSON único en `events.modality_state`) + configuración por evento e interruptor de cuenta/global
   (`evento.peer-messages` en `events.feature_switch`, apagado por omisión).
4. **Anti-abuso y UI**: límite de mensajes por remitente y enfriamiento entre envíos; UI en el pase
   del asistente (enviar y buzón recibido), bandeja de moderación en consola y vista en el proyector.

## Lo que se descarta por ahora

Venta de boletos y pagos, venta de stands y planos, presupuesto, networking con «swipe», muro social
genérico (se mantiene fuera; solo entra el módulo específico de mensajes dirigidos entre compañeros
en la fiesta), tareas de planificación del evento, servidor MCP propio, billetera móvil y kioscos de
autoservicio con pago. Se reabren si un cliente los pide.

## Orden y dependencias

```
Fase 0 → Fase 1 → Fase 2 ─┐
                 └ Fase 3 ┤→ Fase 5
Fase 4 (independiente, la más grande; empezar su pasos 1–2 en paralelo con la Fase 1)
```

## Riesgos

- El motor de sorteo asume `EventId` en ~160 archivos (Fase 4, paso 3): reservar tiempo y
  correr la suite de integración completa; dejar el interruptor de cuenta apagado hasta el piloto.
- Hay 178 entradas sin commit en el árbol (`154 M`, `24 ??`, ver `git status`): partir de una rama limpia por fase.
- Pendiente de decisión de Robert: ver preguntas abiertas en la spec de campañas.
