Implementa en Sorteo360 el módulo "Ruleta de premios instantáneos en stand" (S14 del roadmap, con
ruleta en vez de raspa y gana). El diseño está aprobado por Robert (2026-12-11): impleméntalo, no
lo rediseñes.

## Qué es

Un asistente llega a un stand, acciona una ruleta en pantalla (táctil o no, control de presentación
o móvil del personal) y cae en un premio fuerte, un premio promocional, otro intento o sin premio.

## Lee antes de tocar código

1. CLAUDE.md, events-service/CLAUDE.md, frontend/CLAUDE.md y shared/CLAUDE.md.
2. plans/reglas.md y plans/bloques-pendientes.md.
3. plans/ruleta-premios.md: diseño, tablas, reglas, pantallas y entregas. Es la especificación.
4. docs/diseno/ruleta-premios/*.png: las 11 maquetas aprobadas (se regeneran con
   `python generar.py && node exportar.cjs` en esa carpeta).

Si este encargo y el plan chocan, manda este encargo. El código manda sobre ambos en cómo se hacen
las cosas hoy.

## Antes de empezar

- El árbol tiene mucho trabajo sin commit (S1 y S2) y puede haber otra sesión editándolo. Corre
  `git status`, no deshagas ni reformatees nada que no sea tuyo.
- La migración nueva comparte `EventsDbContextModelSnapshot` con ese trabajo: genera la tuya al
  final de la parte 1 y revisa que solo traiga tus tablas (borra cualquier columna `xmin`).

## Reglas de negocio (confirmadas por Robert)

Quién gira, se configura en cada ruleta:
- `guest_list`: lista de invitados del evento, escanea gafete o escribe ID o correo.
- `checked_in`: solo invitados con check-in.
- `public_registration`: público de feria; se registra en SU teléfono y muestra un QR de turno en
  el stand.
- `public_queue`: público en fila, sin registro; el personal controla el turno, sin límite por
  persona.

Categorías: `strong` (TV, bono, efectivo), `promo` (sombrilla, bulto, termo, vaso), `retry` (otro
intento) y `none` (sin premio).

Dosificación por tanda, configurable por ruleta (ejemplo: 1 strong, 10 promo, 5 retry, 15 none =
31 giros). `retry` y `none` cuentan dentro de la tanda.
- En cada giro se elige la categoría al azar en proporción a los cupos que le quedan a la tanda
  (`RandomNumberGenerator`). Cada tanda completa sale con las cantidades exactas.
- Dentro de la categoría, la casilla se elige en proporción a sus existencias.
- Categoría sin existencias: su cupo sale como `none` y la tanda avanza.
- Cambiar cupos o existencias con el stand abierto rige desde el giro siguiente; un cupo restante
  nunca es negativo.

Intentos por persona: configurable, por defecto 1. `retry` no consume intento.

Casillas del mismo tamaño, sea cual sea su probabilidad.

El móvil que gira es del personal del stand (entra con su usuario), no del asistente.

## Reglas técnicas

- Módulo propio en events-service colgado del evento. No toques `Raffle`, `Prize` ni `PrizeDraw`.
- El servidor decide el resultado ANTES de animar. La animación solo lo revela.
- Descontar existencias y guardar el giro van en una transacción con la fila de la ruleta
  bloqueada (como ADR-0028).
- `request_id` único por giro: repetirlo devuelve el mismo resultado sin gastar premio.
- Filtro por cuenta igual que el resto: un id de otra cuenta responde 404.
- Errores ProblemDetails con `code`: `WHEEL_NOT_OPEN`, `WHEEL_ATTEMPTS_EXHAUSTED`,
  `WHEEL_NOT_CHECKED_IN`, `WHEEL_PERSON_NOT_FOUND`.
- Permisos: configurar con `raffles:write`; girar y entregar con `raffles:draw`. Sin roles nuevos
  ni cambios en el realm.
- Plan Pro o Avanzado (`IPlanLimitGuard`).
- Interruptor `sorteo.prize-wheel`, apagado al nacer. Ojo: una clave ausente en `feature_switch`
  se lee como encendida; sigue lo que se hizo con `sorteo.weighted-tickets`.
- El público registrado va en `prize_wheel_player`, nunca en el padrón del evento.
- Registro público anónimo: límite por IP (`PublicRateLimits`), un registro por teléfono en cada
  ruleta, consentimiento obligatorio y respuesta que no devuelva datos de otros. La ruta NO va
  bajo `/v1/public/` (nginx y Vite lo mandan a convocatorias-service). La página se suma a
  `frontend/src/auth/rutasPublicas.ts`.
- Móvil: reutiliza `RaffleScreenHub` (SSE), con canal por ruleta para no mezclarse con el sorteo
  del mismo evento.
- Ruleta en pantalla: reutiliza `RuletaAnimacion` pasando las casillas como "participantes". Hoy
  mide 390 o 470 px y pinta con la paleta de marca: el stand necesita ~680 px y color por
  categoría. Amplíala sin romper el sorteo ni el proyector.
- Un solo manejador de entrada en el stand: toque, clic, Enter, espacio, PageDown y flecha
  derecha. Mientras gira se ignoran. El lector USB de QR escribe como teclado.
- Contratos: actualiza a la vez types.ts, client.ts, http.ts y el mock; el mock replica reglas y
  `code`.
- Nombres de dominio en inglés; textos de pantalla en español, sin rayas largas. Colores de marca
  con las variables, nunca un hex en una clase.

## Detalles que las maquetas no muestran

- En `public_registration`, el stand en espera muestra el QR para registrarse.
- "Vista previa" (maqueta 01) gira sin registrar nada ni gastar inventario.

## Entregas, en este orden

1. Dominio, migración, rutas, interruptor, plan.
2. Contratos en el frontend, mock y configuración (maqueta 01).
3. Stand y control móvil (02 a 07 y 11).
4. Registro público y turno con QR (09 y 10).
5. Seguimiento, entrega de premios y descarga CSV (08).

Al terminar cada una, informa qué quedó, cómo lo verificaste y la salida de las pruebas, y sigue
con la siguiente salvo que haya una decisión de Robert.

## Pruebas mínimas

- Una tanda completa da exactamente los cupos configurados.
- Categoría agotada sale como `none`.
- `retry` no consume intento.
- Mismo `request_id`, un solo premio descontado.
- Dos giros a la vez por la última unidad: solo uno la gana.
- Aislamiento entre cuentas, y registro público duplicado o sin consentimiento.
- Playwright (modo mock): girar con tecla y con toque; doble pulsación gira una vez.

Verificación (ver plans/reglas.md): backend en el contenedor `mcr.microsoft.com/dotnet/sdk:10.0`;
frontend `npm run build && npm run lint && npm test` y `npx playwright test`. Si Docker está
apagado, dilo; no des por verificado lo que no corrió.

## Límites

- Sin commit, push ni despliegue si Robert no lo pide en ese momento.
- Fuera de alcance: raspa y gana, cajas misteriosas, giro por el asistente desde su teléfono, modo
  sin internet, acta notarial y correo al ganador.
- Al terminar, mueve la tarea de bloques-pendientes.md a tareas-completadas.md con la fecha y
  documenta el módulo en events-service/docs.

## Avisa a Robert al cerrar

- Antes de una feria real: bases de la rifa publicadas, posible permiso y Ley 172-13.
- El realm no fija duración de sesión (Keycloak: 30 min inactiva, 10 h máximo). Hay que probar un
  stand quieto.
