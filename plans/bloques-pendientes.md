# Sorteo360: lo pendiente

## Estado al 2026-12-10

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

- [ ] Separar cuentas dentro de convocatorias y devolver a `account_admin` los puestos de operación
      y puerta (hoy solo puede dar `account_admin` y proyector). Hay trabajo en el árbol con
      `AccountId` en convocatorias: revisar cuánto cubre.
- [ ] Seguridad: lo abierto de `docs/security-audit-2026-11.md` (npm audit, prueba de escala).
- [ ] Guion manual C3 (gafetes con celular, cola sin red, sorteo en dos pantallas, acta y correo).
      Era para Banreservas: decidir si se corre para el próximo evento o se descarta.

### Decisiones de Robert

1. Proveedor SMTP y remitente (SPF, DKIM, DMARC).
2. Datos legales (`frontend/src/features/legal/legalDatos.ts`, siguen con `[...]`) y abogado.
3. Tipos de evento y de sorteo propuestos (`tiposDeEvento.ts`, `tiposDeSorteo.ts`).
4. Precios de los planes y datos bancarios.
5. Nombre del repo nuevo (el remote sigue en `mitur-git/pgti360`).
6. Hosting: seguir en Contabo o probar Railway/Fly (`docs/deploy-paas-railway-fly.md`, sin ejecutar).

### S1, sorteo ponderado (2026-12-10, sin commit ni despliegue)

- [ ] Hacer un sorteo ponderado en la app (con el stack levantado) antes de desplegar.
- [ ] Al desplegar: encender «Sorteo ponderado por boletos» en Admin → Interruptores (nace apagado).
- [ ] Mapear los boletos en los conectores (`roster_url`, consulta externa), si un cliente lo pide.
- [ ] Prueba de escala (laptop, 2026-12-10, sola): solo pasan las puertas. Importar 30 s, padrón
      2,75 s, check-in p95 185 ms, cada giro p50 372 ms / p95 2,8 s, iniciar 29 s, acta 38 s. El giro
      salió peor que el 2026-11-26 (157 / 296 ms): comparar contra HEAD sin S1 o medir en el servidor.
- [ ] Siguiente: S2, con el encargo de `prompt-s2.md`.

### S2, API de puntos y facturas (sin commit ni despliegue)

Decidido por Robert (2026-12-10): claves propias con firma obligatoria; sobrante calculado por
factura; anulación solo total; se aceptan facturas mientras algún sorteo del evento esté en
borrador; planes Pro y Avanzado; webhooks con las claves nuevas y sin clave global. Tope por
persona sobre el total de boletos.

- [ ] Parte 2: regla de conversión por evento y `POST /v1/events/{eventId}/entries` (idempotente por
      `reference`), interruptor `api.entries`, cerrar la carrera con el arranque del sorteo.
- [ ] Parte 3: `entries/batch`, `entries/void`, bloqueo de cargas con boletos o de reemplazo si hay
      entradas, historial en la consola.
- [ ] Al desplegar la parte 1: comprobar que ningún evento tenga `webhook_secret` vacío
      (`docs/deploy-sorteo360.md` §8.2).

### Después

- [ ] Roadmap de modalidades 2027 (`roadmap-sorteos-2027.md`, desde el 8 de enero).

### Avisos

- El `.env` local desapareció el 2026-11-28 y se rehízo desde `.env.example`; no se averiguó qué lo
  borró (¿OneDrive?).
