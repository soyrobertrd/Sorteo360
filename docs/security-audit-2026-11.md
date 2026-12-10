# Auditoría de seguridad: lo abierto

Run-1 (2026-11-23, parcial) y run-2 (2026-11-26/27, `standard`, cobertura cerrada). Informes fuera
del repo: `C:\Users\Ro.Guzman\security-audit-skill\sorteo360\run-1\` y `run-2\`. Los confirmados,
los pendientes 2–7 y el texto original están en `plans/tareas-completadas.md`.

## Abierto al 2026-12-10

- **Convocatorias sin cuentas** (pendiente 1): mitigado (`account_admin` sin roles de convocatorias
  ni check-in, registro cerrado); falta separar cuentas dentro del servicio.
- **npm:** 30 avisos (3 críticos, 11 altos, 16 moderados). `react-router`, `dompurify` y
  `brace-expansion` se arreglan con `npm audit fix` (cerrar antes los demás agentes y el Vitest del
  editor). No usar `--force`: baja `exceljs` a 1.7.0. Los críticos son de desarrollo (`vitest` 5).
- **`RaffleScaleTests` falló sin diagnosticar.** Repetirla sola:
  `dotnet test events-service/Sorteo360.Events.Tests.Integration --filter Category=Scale`.
- No se corrieron las pruebas de Playwright.

## Endurecimiento pendiente (no son hallazgos)

No todos se volvieron a revisar.

- Las imágenes `caddy:2-alpine` y `keycloak:26.6` no están fijadas por digest.
- El ADR-0016 está desactualizado: dice que prod no monta el realm.
- `docker-compose.salon.yml` define `NOTIFICATIONS_TRANSPORT`, pero el servicio no la lee.
- El chequeo de plan y de existencia del evento va antes que el de la clave.
- La ruta por evento no tiene HMAC ni ventana anti-replay.
- La respuesta de importación devuelve el roster completo con datos personales.
- Queda un fallback muerto a una clave global.
- `proyector` lee datos personales (es intencional).
- `DrawBatchAsync` responde 404 después del commit.
- La validación del email de registro es solo `Contains('@')`.
- El 200 frente al 201 del registro público revela si un email está inscrito.
- Las rutas internas no tienen rate limit.
- El check-in de `event_staff` no está limitado por evento.
- No se valida la URL de List-Unsubscribe.
- El asunto solo elimina CR/LF.
- `http.ts` no codifica los segmentos de ruta.
- El branding en localStorage se comparte entre cuentas.

## Cómo retomar

Arnés de pruebas, validadores y comandos: sección "Cómo retomar" del original, en
`plans/tareas-completadas.md`.
