# Auditoría de seguridad, corrida 6 (2026-12-21)

Alcance: **parcial**, solo lo que cambió desde la corrida 5 (`dc38728a..HEAD`, 26 archivos). Hecha
a mano sobre el código, sin ejecutar nada contra un despliegue y sin subagentes. No cubre lo demás:
la cobertura previa sigue en `security-audit-run5-2026-12-20.md`.

## Hallazgos confirmados

Ninguno.

## Revisado sin hallazgos

- **Mensajes al proyector** (`PeerMessageRules.InitialStatus`): todo mensaje público nace `pending`,
  también con el modo legado `public_wall`; solo lo privado nace `approved`. Cierra el camino por el
  que un evento configurado como muro abierto publicaba sin moderar.
- **Límite de códigos fallidos** (`FailedCodeLimiter`): se consulta antes de buscar el código y solo
  cuenta fallos; un bloqueado no extiende su propia ventana. El incremento no es atómico (dos
  peticiones simultáneas pueden contar una): solo puede dejar pasar unos intentos de más.
- **Firma opcional con la clave del evento** (`RaffleParticipantWebhookEndpoints`): si el
  encabezado viene y no cuadra, 401; la clave se compara antes y en tiempo constante; sin secreto
  guardado la firma falla cerrada. No abre ningún acceso nuevo.
- **Gafetes** (`BadgesGeneratorModal`): la portada se lee en el navegador, se revalida tipo y
  tamaño y se reduce a un JPEG propio en canvas antes de usarla como `url(...)` o en el PDF; no
  sube nada al servidor.
- **Dependencias**: `uuid` y `unzipper` forzados por `overrides`; `npm audit` queda en 5 moderados
  (`glob` dentro de `archiver`, solo exportación).
- **CSP en modo reporte** y pantalla de error de arranque sin `innerHTML`: sin cambios de riesgo.
- Cambios de estilo (listas, calendario, legales, entrada): sin superficie nueva.

## Observaciones de baja prioridad (no son hallazgos)

- El límite de intentos vive en memoria de cada instancia: con varias réplicas el tope efectivo se
  multiplica. Hoy hay una sola.
- Las firmas de webhook (cuenta y evento) solo se protegen con la ventana de 5 minutos, sin
  identificador único: un cuerpo firmado puede repetirse dentro de esa ventana.
- La firma con la clave del evento es opcional: quien no firma sigue sin protección contra
  repetición (decisión para no romper integraciones).

## Abierto (sin cambios)

Mensajes privados sin moderar (decisión de producto); CSP aún en reporte; usuarios demo del realm
en producción; avisos moderados de `exceljs`; prueba de `no-store` y pruebas de integración que
piden Docker.
