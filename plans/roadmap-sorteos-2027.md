# Roadmap de sorteos y API empresarial — Sorteo360 (2027)

Actualizado el 2026-12-10 contra el código del árbol de trabajo (sin ejecutarlo). Plan base:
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
2. Proveedor SMTP y remitente (S12 y S15 dependen del correo).
3. Datos legales y abogado: bases del sorteo, Ley 172-13, y qué permisos exigen en RD las
   promociones con compra (S4, S14) y las rifas pagadas (S16).
4. Separar cuentas en convocatorias antes de vender referidos o angelito a terceros.
5. Claves de API por cuenta (ver §3): hoy no se puede entregar la integración a un cliente.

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
| **S1** | 8 Ene | Sorteo ponderado por boletos (B2B) | Pendiente | Padrón, motor de sorteo, acta | Campo `tickets`, congelarlo al iniciar, elegir por peso, mostrar total y probabilidad en acta y proyector. Un premio por persona retira todos sus boletos | M |
| **S2** | 15 Ene | API de puntos y facturas (B2B) | Parcial | Webhooks, HMAC, conectores, límite por plan | `/entries` y `/entries/batch`, todo lo de §3 | L |
| **S3** | 22 Ene | Ruleta rápida gratis (SEO) | Parcial | `/sorteo-gratis`, página `/sorteos/ruleta` | Rueda de opciones libres sin premio ni cupo diario | S |
| **S4** | 29 Ene | Sorteo por facturas, autoservicio | Pendiente | Portal público, archivos, S1 y S2 | Formulario con foto/NCF, cola de validación, anti-fraude, bases y consentimiento | L |

### Fase 2 — En vivo (febrero)

| Sem. | Fecha | Funcionalidad | Estado | Se apoya en | Falta | Esf. |
|---|---|---|---|---|---|---|
| **S5** | 5 Feb | QR en pantalla, registro al instante | Parcial | `/inscripcion`, entrada sin invitación, proyector | QR en el proyector y contador del bombo en vivo | S |
| **S6** | 12 Feb | Puntualidad / early bird | Parcial | Hora de check-in, elegibilidad por puerta y sesión | Hora de corte como regla; boletos dobles (S1) | S |
| **S7** | 19 Feb | Eliminatorio en vivo (20 → 10 → 5 → 1) | Parcial | Rondas, lote de 10, suplentes, presencia | Modo de proyección por descarte | M |
| **S8** | 26 Feb | Cajas misteriosas | Pendiente | Premios, proyector, control remoto | Asignación oculta de premios decidida en el servidor y animación | M |

### Fase 3 — Redes sociales (marzo)

| Sem. | Fecha | Funcionalidad | Estado | Se apoya en | Falta | Esf. |
|---|---|---|---|---|---|---|
| **S9** | 5 Mar | Giveaway YouTube | Pendiente | Motor de sorteo, secretos cifrados de conectores | Importar comentarios (YouTube Data API; para videos públicos basta una clave de API, OAuth puede esperar), duplicados, palabra clave, imagen para Stories | M |
| **S10** | 12 Mar | Giveaway Instagram y Facebook | Pendiente | S9 | OAuth Meta (cuentas Business/Creator), comentarios de publicaciones propias, filtro de menciones. El seguidor se verifica a mano | L |
| **S11** | 19 Mar | Giveaway multi-red | Pendiente | S9, S10 | Bombo único con deduplicación y certificado público verificable | M |
| **S12** | 26 Mar | Referidos | Parcial | Origen `referred` en convocatorias, S1 | Enlace por participante y +1 boleto por referido, con tope y anti-fraude | M |

**Meta App Review** tarda 2–4 semanas o más: enviar a mediados de febrero. Sin aprobación, S10 se
cambia por S13.

### Fase 4 — Corporativo y comunitario (abril)

| Sem. | Fecha | Funcionalidad | Estado | Se apoya en | Falta | Esf. |
|---|---|---|---|---|---|---|
| **S13** | 2 Abr | Trivia con sorteo entre acertantes | Pendiente | Inscripción pública, sesiones, tipo "rápido" | Preguntas y filtro de acertantes en el bombo | M |
| **S14** | 9 Abr | Raspa y gana en stand | Pendiente | QR, escáner, premios | Premio instantáneo, inventario y un intento por persona, con bloqueo en servidor | M |
| **S15** | 16 Abr | Angelito para empresas | Parcial | Amigo secreto del navegador, `notification-service` | Exclusiones, lista de deseos, envío por correo, enlaces privados guardados en servidor (hoy la pareja va en el `#`, solo oculta) | M |
| **S16** | 23 Abr | Talonario digital + bingo | Pendiente | Números de boleto, PDF con QR, proyector | Grilla disponible/reservado/pagado; cartones y cantador. Son dos productos: separarlos | L |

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
| May–Jun | **Sorteo verificable**: huella del bombo antes de girar y página pública para verificar ganador por código | Confianza; diferencia frente a ruletas gratis | Acta, `/sorteos` | M |
| May–Jun | **Bases del sorteo y consentimiento** generados por promoción (vigencia, edad, premios) | Cumplimiento en S4, S12, S14 | Portal público | M |
| May–Jun | **Ley 172-13**: purga programada, exportación y borrado por persona | Requisito para bancos y gobierno | Padrón, convocatorias | M |
| May–Jun | **Interruptores por cuenta** (hoy son globales) | Pilotos reales antes de abrir a todos | Admin | S |
| Jul–Sep | **WhatsApp / SMS** para ganadores, boletos e invitaciones | Más alcance que el correo | `notification-service` | L |
| Jul–Sep | **Cobro en línea** de planes (hoy solicitud y aprobación manual) | Venta sin intervención | Cuentas y planes | L |
| Jul–Sep | **Informe para patrocinadores**: apariciones, premios, entregas, alcance | Ingreso adicional por evento | Premios, tablero | S |
| Jul–Sep | **SSO** (Entra ID / Google) por cliente | Clientes corporativos | Keycloak | M |
| Oct–Nov | **Paquete Navidad**: plantilla de fiesta, angelito, rifa de empleados | Temporada alta | Eventos, S15 | S |
| Oct–Nov | **Contingencia sin internet**: exportar bombo, sortear local y conciliar acta | Un evento en vivo no puede caerse | Proyector | L |
| Oct–Dic | **Historial y campañas recurrentes** (cupones acumulables, sorteo mensual de fidelidad) | Ingreso recurrente | S1, S2 | L |
| Oct–Dic | **Panel de resultados**: registros, asistencia, conversión por canal | Justifica la renovación | Todos los servicios | M |
| Sin fecha | Inglés en portal y proyector; dominio propio por cliente | Mercado turístico y marca blanca | Frontend | M |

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
