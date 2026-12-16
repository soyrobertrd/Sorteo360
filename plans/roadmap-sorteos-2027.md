# Roadmap de sorteos y API empresarial — Sorteo360 (2027)

Actualizado el 2026-12-14 contra el código del árbol de trabajo. Plan base:
**1 lanzamiento por semana desde el 8 de enero** (16 semanas), y propuestas para mayo–diciembre.

Estados: **Hecho** · **Parcial** (hay base, falta producto) · **Pendiente** (de cero).
Esfuerzo (estimado, una persona): **S** ≤ 2 días · **M** 1 semana · **L** más de 1 semana.

---

## 1. Lo que ya existe y dónde aplica

| Área | Qué hay hoy | Sirve para |
|---|---|---|
| Tipos de sorteo | Entre asistentes, toda la lista, premio mayor, rondas, por sesión, rápido | Base de todas las semanas |
| Reglas del bombo | Un premio por persona y por empresa, exclusiones (también masivas), rondas por departamento/ubicación/empresa, premios grupales, 0–3 suplentes, confirmación de presencia, elegibilidad por puerta o sesión | S6, S7, S13 |
| Proyector | Ruleta, nombres pasando y tablero de ganadores; control remoto, pantalla de premio, sorteo en lote | S5, S7, S8 |
| Cierre y entrega | Acta notarial PDF con firmantes, código de canje, entrega con firma, correo al ganador | Todas |
| Padrón | Carga por archivo, captura, enlace (JSON/CSV con sincronización), consulta externa en la puerta, número de boleto único de 6 dígitos, gafetes PDF con QR | S1, S2, S14, S16 |
| Integración | Webhooks de participantes y check-in (clave + HMAC opcional, tope 1 MB), bloqueados a planes Pro y Avanzado | S2 |
| Puerta | Escáner PWA, varias puertas, entrada sin invitación, cola sin conexión | S5, S6, S14 |
| Eventos | Asistente con tipos de evento, sesiones con inscripción, proveedores con portal y acceso | S6, S13 |
| Portal público | Inscripción a eventos, páginas SEO `/sorteos/...`, sorteo gratis sin cuenta (30 personas, 20 premios, 1 cada 24 h por IP) | S3, S4, S5, S12 |
| Herramientas gratis | Amigo secreto, equipos, turnos y reparto de temas (en el navegador) | S3, S15 |
| Convocatorias | Campañas de correo, registro por invitación, referidos por enlace (origen `referred`), baja | S12, S15 |
| Negocio | Alta de cuentas, 4 planes con límites, solicitud de plan, demos, marca por cuenta y evento, interruptores de función | Paquetes |

## 2. Antes del 8 de enero (bloquea el calendario)

1. Desplegar a producción lo pendiente (`bloques-pendientes.md`).
2. ~~Proveedor SMTP y remitente~~ — **Listo en compose/plantillas** (`docker-compose.yml`, `docker-compose.prod.yml`, `.env.prod.example`); solo falta pegar credenciales en `.env.prod`.
3. Datos legales y abogado: bases del sorteo, Ley 172-13, y qué permisos exigen en RD las
   promociones con compra (S4, S14) y las rifas pagadas (S16).
4. ~~Separar cuentas en convocatorias antes de vender referidos o angelito a terceros~~ — **Hecho** (`AddAccountIdToConvocatorias`, filtros globales en `ConvocatoriasDbContext` y roles devueltos a `account_admin` en realm JSON y `docs/roles.md`).
5. ~~Claves de API por cuenta (ver §3)~~ — **Hecho (sin desplegar)**.

---

## 3. API empresarial (fidelidad, puntos y facturas)

```mermaid
flowchart LR
    ERP["ERP / POS / E-commerce / App banco"] -->|"POST /v1/events/{id}/entries<br/>API Key + HMAC + Idempotency-Key"| API["events-service"]
    API --> RULES["Motor de reglas<br/>(1 boleto cada RD$1,000)"]
    RULES --> DB["PostgreSQL<br/>(ledger de boletos + factura única)"]
    DB --> RAFFLE["Bombo ponderado<br/>(sorteo + acta PDF)"]
```

| Contrato | Hoy | Falta |
|---|---|---|
| Autenticación | Una clave global de instalación, o por evento, **en variables de entorno** | Claves por cuenta creadas desde la consola, con rotación y alcances. **La clave global permite escribir en eventos de cualquier cuenta con plan Pro o Avanzado** |
| Firma | HMAC con ventana de 5 min, si hay secreto configurado | Secreto por cuenta; anti-replay |
| Reintentos | El alta es por identidad (correo o ID) | `Idempotency-Key` obligatorio |
| Comprobantes | Nada | Índice único `(event_id, external_reference)`: NCF, factura o transacción |
| Conversión | Nada | `floor(monto / unidad)`, puntos, tope por persona y por factura |
| Anulaciones | Nada | Devolución o nota de crédito que reste boletos antes de iniciar el sorteo |
| Respuesta | La importación devuelve el padrón completo con datos personales | Devolver solo lo enviado y los boletos asignados |
| Aviso de vuelta | Nada | Webhook saliente opcional para imprimir boletos en el recibo |

---

## 4. Calendario enero–abril 2027

### Fase 1 — Boletos, API y viralidad (enero)

| Sem. | Fecha | Funcionalidad | Estado | Se apoya en | Falta | Esf. |
|---|---|---|---|---|---|---|
| **S1** | 8 Ene | Sorteo ponderado por boletos (B2B) | Hecho (sin desplegar) | Padrón, motor de sorteo, acta | Probar en la app y desplegar; encender el interruptor; mapear boletos en los conectores | S |
| **S2** | 15 Ene | API de puntos y facturas (B2B) | Hecho (sin desplegar) | Webhooks, HMAC, conectores, límite por plan | Probar con el stack levantado y desplegar | L |
| **S3** | 22 Ene | Ruleta rápida gratis (SEO) | Hecho (sin desplegar) | `/sorteo-gratis`, `RuletaLibre.tsx` | Desplegar | S |
| **S4** | 29 Ene | Sorteo por facturas, autoservicio | Hecho (sin desplegar) | Portal público, archivos, S1 y S2 | Probar con el stack levantado y desplegar | L |

### Fase 2 — En vivo (febrero)

| Sem. | Fecha | Funcionalidad | Estado | Se apoya en | Falta | Esf. |
|---|---|---|---|---|---|---|
| **S5** | 5 Feb | QR en pantalla, registro al instante | Hecho (sin desplegar) | `/inscripcion`, entrada sin invitación, proyector | Probar con celular y desplegar | S |
| **S6** | 12 Feb | Puntualidad / early bird | Hecho (sin desplegar) | Hora de check-in, boletos (S1) | Probar en la app, desplegar y encender `sorteo.early-bird` | S |
| **S7** | 19 Feb | Eliminatorio en vivo (20 → 10 → 5 → 1) | Hecho (sin desplegar) | `RaffleVisualStyle.Elimination`, `RuletaAnimacion`, proyector | Probar en la app y desplegar | M |
| **S8** | 26 Feb | Cajas misteriosas | Hecho (sin desplegar) | `RaffleVisualStyle.MysteryBoxes`, `RuletaAnimacion`, proyector | Probar en la app y desplegar | M |

### Fase 3 — Redes sociales (marzo)

| Sem. | Fecha | Funcionalidad | Estado | Se apoya en | Falta | Esf. |
|---|---|---|---|---|---|---|
| **S9** | 5 Mar | Giveaway YouTube | Hecho (sin desplegar) | `YouTubeGiveawayEndpoints`, `ImportarYouTubeModal`, `imagenResultado.ts` | Configurar `YouTube__ApiKey` y desplegar | M |
| **S10** | 12 Mar | Giveaway Instagram y Facebook | Pendiente (Meta Review) | S9 | OAuth Meta (cuentas Business/Creator), comentarios de publicaciones propias, filtro de menciones | L |
| **S11** | 19 Mar | Giveaway multi-red | Hecho (sin desplegar) | `MultiNetworkGiveawayEndpoints`, `RaffleFingerprint` | Conectar OAuth Meta cuando aprueben S10; hoy ya importa y deduplica multi-red | M |
| **S12** | 26 Mar | Referidos | Hecho (sin desplegar) | `ReferralEndpoints`, `ReferralRules`, boletos (S1) | Probar con el stack levantado y desplegar | M |

**Meta App Review** tarda 2–4 semanas o más: enviar a mediados de febrero. Sin aprobación, S10 se
cambia por S13.

### Fase 4 — Corporativo y comunitario (abril)

| Sem. | Fecha | Funcionalidad | Estado | Se apoya en | Falta | Esf. |
|---|---|---|---|---|---|---|
| **S13** | 2 Abr | Trivia con sorteo entre acertantes | Hecho (sin desplegar) | `TriviaEndpoints`, `TriviaEvaluator`, padrón | Probar en la app y desplegar | M |
| **S14** | 9 Abr | Raspa y gana en stand | Hecho (sin desplegar) | `PrizeWheels`, `RuletaStandPage`, `TarjetaRaspaYGana` | Probar en tablet/móvil y desplegar | M |
| **S15** | 16 Abr | Angelito para empresas | Hecho (sin desplegar) | `SecretSantaMatcher`, `SecretSantaEndpoints` | Conectar envío por correo al activar SMTP y desplegar | M |
| **S16** | 23 Abr | Talonario digital + bingo | Hecho (sin desplegar) | `TicketBookEndpoints` y `BingoEndpoints` (separados) | Visto bueno legal para talonario pagado; desplegar | L |

### Ajustes recomendados al calendario

- **S2 pide dos semanas** (claves por cuenta e idempotencia primero). S3 es casi gratis: usar su
  semana para S2.
- **S15 está fuera de temporada** en abril: lanzarlo en octubre–noviembre. En abril va mejor S13.
- **S16:** talonario pagado solo después del visto bueno legal; el bingo puede ir antes.
- Si una semana no cierra, se corre; no se activa a medias.

---

## 5. Propuestas para el resto de 2027

No están aprobadas. Ordenadas por trimestre según valor para vender.

| Cuándo | Función | Qué aporta | Aplica en | Esf. |
|---|---|---|---|---|
| May–Jun | **Sorteo verificable** *(Hecho — sin desplegar)*: huella SHA-256 del bombo y verificación pública por código (`RaffleVerificationEndpoints`) | Confianza; diferencia frente a ruletas gratis | Acta, `/sorteos` | M |
| May–Jun | **Bases del sorteo y consentimiento** *(Hecho — sin desplegar)*: generados por promoción (`RaffleTermsEndpoints`) | Cumplimiento en S4, S12, S14 | Portal público | M |
| May–Jun | **Ley 172-13** *(Hecho — sin desplegar)*: exportación y borrado/anonimización por persona (`PrivacyEndpoints`) | Requisito para bancos y gobierno | Padrón, convocatorias | M |
| May–Jun | **Interruptores por cuenta** *(Hecho — sin desplegar)*: overrides por cuenta (`AccountFeatureSwitchEndpoints`) | Pilotos reales antes de abrir a todos | Admin | S |
| Jul–Sep | **WhatsApp / SMS** para ganadores, boletos e invitaciones | Más alcance que el correo | `notification-service` | L |
| Jul–Sep | **Cobro en línea** de planes (hoy solicitud y aprobación manual) | Venta sin intervención | Cuentas y planes | L |
| Jul–Sep | **Informe para patrocinadores** *(Hecho — sin desplegar)*: premios, entregas y alcance (`SponsorReportEndpoints`) | Ingreso adicional por evento | Premios, tablero | S |
| Jul–Sep | **SSO** (Entra ID / Google) por cliente | Clientes corporativos | Keycloak | M |
| Oct–Nov | **Paquete Navidad** *(Hecho — sin desplegar)*: plantilla de fiesta, angelito y rifa (`ChristmasPresetEndpoints`) | Temporada alta | Eventos, S15 | S |
| Oct–Nov | **Contingencia sin internet** *(Hecho — sin desplegar)*: exportar bombo con SHA-256 y conciliar resultados (`OfflineContingencyEndpoints`) | Un evento en vivo no puede caerse | Proyector | L |
| Oct–Dic | **Historial y campañas recurrentes** *(Hecho — sin desplegar)*: libro de puntos, canjes, anulaciones y conversión a boletos (`LoyaltyEndpoints`) | Ingreso recurrente | S1, S2 | L |
| Oct–Dic | **Panel de resultados** *(Hecho — sin desplegar)*: registros, asistencia y conversión por canal (`AnalyticsEndpoints`) | Justifica la renovación | Todos los servicios | M |
| Sin fecha | Inglés en proyector (`?lang=en` hecho en `ProyectorPage.tsx`); inglés completo en portal y dominio propio por cliente (pendiente DNS/Caddy) | Mercado turístico y marca blanca | Frontend | M |

### Mejoras (revisión de repositorios externos, 2026-12-14)

No están aprobadas ni programadas. Son ideas para reimplementar: no se copia código (OCA/event es
AGPL-3.0 y los repos de fidelidad no tienen licencia).

| Mejora | Detalle | Origen | Esf. |
|---|---|---|---|
| **Aceptación de términos en el registro a eventos** *(Hecho — sin desplegar)* | Exigida y estampada (`AcceptedTermsAt`) en inscripción/lista de espera de sesiones (`SessionEnhancementsEndpoints`) | OCA `website_event_require_legal` | S |
| **Recordatorio por correo antes del evento** | Envío programado por `notification-service` (depende de activar SMTP) | OCA `event_email_reminder` | M |
| **Añadir al calendario** *(Hecho — sin desplegar)* | Archivo `.ics` RFC 5545 sin librería (`GET /v1/public/events/{id}/calendar.ics` y `frontend/src/lib/ics.ts`) | Propia | S |
| **Ruleta gratis** *(Hecho — sin desplegar)* | Quitar al ganador, historial y enlace para compartir la lista (`#opciones=`, sin llegar al servidor) en `RuletaLibre.tsx` | SuerteYa (MIT) | S |
| **Choque de salón entre sesiones** *(Hecho — sin desplegar)* | Detector `SessionRoomOverlapDetector` y `GET /v1/events/{id}/sessions/room-overlaps` | OCA `event_track_location_overlap` | S |
| **Mínimo de asistentes y motivo de cancelación** *(Hecho — sin desplegar)* | `IsBelowMinimumAttendance` y motivo obligatorio al cancelar (`POST .../cancel-registration`) | OCA `event_min_seat`, `event_registration_cancel_reason` | S |
| **Lista de espera** *(Hecho — sin desplegar)* | Cola FIFO por sesión con promoción automática al cancelar (`SessionWaitlistQueue` + endpoints públicos) | Propia | M |
| **Historial de puntos** *(Hecho — sin desplegar)* | Movimientos de compra, canje y ajuste anulables con motivo y conversión a boletos (`LoyaltyLedger`) | SistemaFidelizacion y otros | L |
| **Calendario público: eventos del mes** *(Corregido)* | `PublicCalendarioPage.tsx` ahora compara cadenas `YYYY-MM-DD` sin desfase UTC-4 e incluye eventos que cruzan de mes | Revisión propia | S |
| **Vista semanal o arrastrar eventos** | Solo si se pide: FullCalendar (MIT; las vistas de recursos son de pago). De paso reemplazaría los dos calendarios propios | FullCalendar | M |

---

## 6. Planes: dónde cae cada modalidad

| Plan actual (RD$/mes) | Hoy incluye | Modalidades propuestas |
|---|---|---|
| Gratis (0) | 25 participantes, 1 sorteo al mes | S3, angelito básico, giveaway con marca de agua |
| Básico (2,900) | 250 participantes, proyector, marca | S5–S8, S13, S15 |
| Pro (7,900) | 1,000 participantes, API | S1, S9–S12, S14 |
| Avanzado (19,900) | Sin límites | S2, S4, sorteo verificable, SSO, WhatsApp |

Precios sin confirmar (`bloques-pendientes.md`, decisión 4).

## 7. Ritmo semanal

Lunes especificación y contratos · martes–miércoles implementación y pruebas · jueves QA y
despliegue con el interruptor apagado · viernes activación. Detalle en `reglas.md`.

---

## 8. Solo si el cliente lo pide (última prioridad)

Se puede desarrollar, pero no está programado ni entra en el calendario.

| Mejora | Alcance | Antes de empezar | Esf. |
|---|---|---|---|
| **Entradas pagadas para eventos** | Tipos de entrada con precio y cupo, pago en línea, entrada con QR (reutiliza el check-in), anulaciones y reembolsos, reporte de ventas. Referencia: fossasia/eventyay (Apache-2.0) | Elegir pasarela de pago (compartida con «Cobro en línea» de §5), comprobantes fiscales y términos de reembolso. Si la entrada da derecho a un sorteo, visto bueno legal, como en S16 | L |


---

## 9. Modalidades empresariales expandidas (implementadas el 2026-12-15)

Todas se integran con el padrón ponderado (`IRaffleParticipantRepository`) y compilan con pruebas unitarias en `events-service`. El 2026-12-15 se ampliaron (columna «Ampliación») y se les añadió interfaz: pestaña **Dinámicas** en el detalle del sorteo (`DinamicasAvanzadasPanel`) y portal público `/dinamicas/:eventId`, más `/angelito/:token` y `/verificar`.

| # | Modalidad | Segmento | Implementación | Ampliación | Estado |
|---|---|---|---|---|---|
| 1 | **Ponderación por antigüedad o desempeño (Tenure / KPI Multiplier)** | RR. HH. (B2E) | `TenureKpiCalculator` + `POST /v1/events/{id}/raffle/modalities/tenure-kpi` | Tramos configurables, bono de compliance configurable, desglose por empleado y simulación (`previewOnly`) | Hecho (sin desplegar) |
| 2 | **Pasaporte de stands / Scavenger Hunt** | Ferias y convenciones | `BoothPassportTracker` + `PUT /passport` y `POST /v1/public/events/{id}/passport/scan` | Estaciones con nombre, progreso por persona (`GET /v1/public/events/{id}/passport`) y contadores de completados | Hecho (sin desplegar) |
| 3 | **Sorteo de beneficios no monetarios (Perks Raffle por sede/cupo)** | RR. HH. (B2E) | `PerksRaffleEngine` + `POST /v1/events/{id}/perks/draw` | Suplentes por beneficio e historial (`GET .../perks/history`) | Hecho (sin desplegar) |
| 4 | **Trivia en vivo sincronizada tipo Kahoot (velocidad + acierto)** | Eventos en vivo | `SpeedTriviaScorer` + `POST /v1/events/{id}/raffle/modalities/speed-trivia` | Bono por racha, sala en vivo (`PUT/GET .../speed-trivia/live`, `POST .../speed-trivia/answer`), sin exponer la respuesta correcta | Hecho (sin desplegar) |
| 5 | **Álbum coleccionable / Misiones («Completa las N piezas»)** | Banca y retail (B2C) | `CollectibleAlbumTracker` + `PUT /album` y `POST /v1/public/events/{id}/album/claim` | Piezas con etiqueta, tablero de progreso (`GET /v1/public/events/{id}/album`) y contador de completados | Hecho (sin desplegar) |
| 6 | **Pozo acumulado (Jackpot / Rollover)** | Eventos y promociones | `JackpotPool` + `PUT/GET /raffle/jackpot` y `POST /raffle/jackpot/rollover` | Reclamo del pozo (`POST .../jackpot/claim`, vuelve al monto base) e historial de movimientos | Hecho (sin desplegar) |
| 7 | **Códigos únicos preimpresos bajo tapa / empaque (Under-the-cap PIN)** | Consumo masivo (B2C) | `PromoPinVault` (SHA-256) + `POST /promo-pins/mint` y `POST /v1/public/.../promo-pins/redeem` | Prefijo de lote, tope por persona (25 por defecto) y estadísticas (`GET .../promo-pins/stats`) | Hecho (sin desplegar) |
| 8 | **Multiplicadores dinámicos por producto patrocinador o BIN de tarjeta** | Banca y retail (B2C) | `PurchaseMultiplierEngine` + `POST /v1/events/{id}/raffle/modalities/multiplied-purchase` | Regla guardada por evento (`PUT/GET .../purchase-multiplier-rule`) y desglose auditable (base, BIN, SKU, tope) | Hecho (sin desplegar) |
| 9 | **Sorteo post-encuesta (Feedback / NPS Survey-to-Win)** | Sucursales y servicio | `SurveyToWinTracker` + `POST /v1/public/events/{id}/survey-entry` y `GET .../summary` | Pregunta configurable (`PUT/GET .../survey-config`), promedio y últimos comentarios | Hecho (sin desplegar) |
| 10 | **Quiniela / Predicción deportiva o de eventos (Bracket / Pick'em)** | Clientes y empleados | `PickEmEvaluator` + `POST /v1/events/{id}/raffle/modalities/pickem-grade` | Partidos públicos con cierre por hora, pronósticos guardados (`PUT/GET .../pickem/fixtures`, `POST .../pickem/predict`) y calificación contra lo guardado | Hecho (sin desplegar) |
| 11 | **Sorteo geolocalizado (Geofence Check-in + QR rotativo de 30 s)** | Activaciones en calle/ferias | `GeofenceCheckInGuard` (Haversine + HMAC 30s) + `PUT/GET /geofence` y `POST .../check-in` | Nombre del recinto e información pública (`GET /v1/public/events/{id}/geofence/info`) | Hecho (sin desplegar) |
| 12 | **Incentivo fuerza de ventas / corredores (Sell-out con ranking por zona)** | Canal comercial (B2B) | `SellOutIncentiveBoard` + `POST /sellout/sales` y `GET /sellout/leaderboard` | Bono por hito y resumen por zona | Hecho (sin desplegar) |
| 13 | **Subasta silenciosa con boletos (Raffle Basket / Chinese Auction)** | Corporativo y gala | `RaffleBasketUrns` + `PUT /baskets`, `POST .../baskets/allocate` y `POST .../baskets/{id}/draw` | Vista pública de urnas con «mis asignaciones» (`GET /v1/public/events/{id}/baskets`) y bloqueo de depósitos tras sortear | Hecho (sin desplegar) |

### Persistencia (2026-12-15)

El estado de estas modalidades se movió de memoria del servidor a PostgreSQL (detalle en el §9.1). Antes, un reinicio o un segundo contenedor lo perdía.

*(El §9.1 se completa al terminar la migración.)*
