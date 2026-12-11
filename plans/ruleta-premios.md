# Ruleta de premios instantáneos en stand

Diseño aprobado por Robert el 2026-12-11. Sin implementar; encargo en `prompt-ruleta.md`. Maquetas en `../docs/diseno/ruleta-premios/`.
Corresponde a **S14** de `roadmap-sorteos-2027.md`, con ruleta en vez de raspa y gana. Robert: las
fechas del roadmap son de referencia, este módulo se puede hacer ya.

## Decidido por Robert (2026-12-11)

- Quién gira se configura en cada ruleta: **lista de invitados**, **solo con check-in** o **abierto
  al público** (ferias), con registro o en fila sin registro.
- Cuatro categorías: **premio fuerte** (TV, bono, efectivo), **promocional** (sombrilla, bulto,
  termo, vaso), **otro intento** y **sin premio**.
- Dosificación por tanda (ejemplo: 1 fuerte, 10 promocionales, 5 otro intento, 15 sin premio),
  probabilidad por casilla e inventario.
- Casillas del mismo tamaño.
- Control remoto = girar la ruleta desde el móvil.

## Diseño

Módulo propio colgado del evento, no un `Raffle` más: el sorteo elige una persona para un premio;
aquí se elige un resultado para una persona.

Se reutiliza: evento y cuenta, `RuletaAnimacion` (casillas como "participantes"), bloqueo por fila
(ADR-0028), `RandomNumberGenerator`, padrón y QR del gafete, canal `RaffleScreenHub` para el móvil,
`raffles:write` / `raffles:draw` y `FeatureSwitches` (`sorteo.prize-wheel`, apagado al nacer).

| Tabla (base `events`) | Campos |
| --- | --- |
| `prize_wheel` | evento, cuenta, nombre, abierta/cerrada, modo de participación, intentos, cupo por categoría de la tanda |
| `prize_wheel_segment` | ruleta, orden, etiqueta, categoría, existencias (premios), color |
| `prize_wheel_player` | ruleta, nombre, teléfono, correo, código de turno, consentimiento |
| `prize_wheel_spin` | ruleta, tanda, casilla, persona (opcional), código de canje, entregado, fecha, `request_id` único |

El público registrado va en `prize_wheel_player`, no en el padrón del evento: un visitante de feria
no debe entrar a los sorteos del evento ni contar en el tope del plan.

## Reglas del servidor

- Decide el resultado **antes** de animar.
- **Tanda:** se elige la categoría al azar según los cupos que le quedan a la tanda (equivale a un
  mazo barajado, sin guardarlo). Agotados los cupos empieza otra.
- Dentro de la categoría, la casilla se elige en proporción a sus existencias.
- Categoría sin existencias: su cupo sale como "sin premio" y la tanda avanza.
- "Otro intento" no consume el intento de la persona. La tanda ya limita cuántos hay.
- Existencias y giro en una sola transacción, con la fila de la ruleta bloqueada.
- Mismo `request_id`, mismo resultado: un doble toque no gasta dos premios.
- Errores: 409 `WHEEL_ATTEMPTS_EXHAUSTED`, `WHEEL_NOT_OPEN`, `WHEEL_NOT_CHECKED_IN`.
- El registro público es anónimo: límite por IP (`PublicRateLimits`), un registro por teléfono y
  consentimiento obligatorio. No va bajo `/v1/public/` (el proxy lo manda a convocatorias).

## Pantallas (número de maqueta)

| Pantalla | Maqueta |
| --- | --- |
| Configuración en el evento | 01 |
| Stand `/ruleta/:wheelId`: toque, clic, teclado y control de presentación | 02, 03 |
| Resultado: fuerte, promocional, otro intento, sin premio | 04 a 07 |
| Seguimiento: inventario, tanda, entregas, CSV | 08 |
| Público: registro y turno con QR | 09, 10 |
| Móvil del personal (entra con su usuario, como el control remoto de sorteos) | 11 |

## Entregas

| # | Qué | Se comprueba con |
| --- | --- | --- |
| 1 | Dominio, migración, rutas, interruptor | Una tanda completa da los cupos exactos; agotado; otro intento; idempotencia; dos giros por el último premio |
| 2 | `types.ts`, `client.ts`, `http.ts`, mock y configuración | `npm test` |
| 3 | Stand (lista, check-in, fila) y control móvil | Playwright: tecla, toque, doble pulsación |
| 4 | Registro público y turno con QR | Integración: límite, duplicado, consentimiento |
| 5 | Seguimiento, entregas, CSV, tope de plan (Pro y Avanzado) | Integración |

## Fuera de la primera versión

Raspa y gana, cajas misteriosas (S8), giro por el propio asistente desde su teléfono, sin internet,
acta notarial, correo al ganador.

## Riesgos

- **Legal:** bases publicadas y posibles permisos; datos personales del público (Ley 172-13).
- **Sesión en el stand:** el realm no fija duración (Keycloak por omisión: 30 min inactiva, 10 h
  máximo). Probar un stand quieto antes de un evento.
- **Internet:** sin conexión no se puede girar.

## Confirmado

1. "Otro intento" y "sin premio" ocupan cupo de la tanda (así está en las maquetas).
2. El móvil es del personal del stand, no del asistente.
3. El público con registro se inscribe en su propio teléfono y muestra un QR en el stand.
