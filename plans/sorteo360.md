# Sorteo360: arquitectura recomendada

> ⚠ No borrar este archivo. El 2026-11-18 alguien borró `plans/` entera, este incluido (no
> estaba en git), y se recreó. Borrar archivos viejos de `plans/` está bien; este no.

Sistema de rifas para la fiesta de Navidad de los empleados del cliente. Sale de PGTI360 hacia un
**repositorio nuevo**. Marca: Sorteo360, colores del logo del cliente (azul marino `#0d3b7d`,
azul cielo `#1ea2dc`), personalizables en Configuración → Marca.

**No hacer commit ni push** sin que Robert lo pida explícitamente.

Las reglas de cuentas y planes (§9), campos visibles (§10) y el contrato del padrón (§8.1) están en
`reglas.md`; las tareas hechas, en `tareas-completadas.md`. Aquí queda la arquitectura propuesta,
que no se ha ejecutado.

## 3. Arquitectura recomendada (después del miércoles)

Una API .NET (`Sorteo360.Api`) con módulos Events, Participants, CheckIn, Raffles (el motor
actual), Branding, Integrations y Notifications (outbox); una base PostgreSQL; la SPA; OIDC con
Keycloak o Entra ID. SignalR para el proyector. Estructura `src/` (Api, Core, Infrastructure),
`tests/`, `web/`, `deploy/`, `docs/`.

Participante: `employee_code` como clave natural (upsert por evento + código), `qr_token` de 128
bits, cédula opcional cifrada, `department`/`branch` para reglas.

## 4. Mejoras

Imprescindibles: branding en el servidor; pantalla de proyector separada; vista previa de la
carga con errores por fila; check-in con cola sin conexión; QR aleatorio sin datos personales;
webhook/API con clave + HMAC + idempotencia; ensayo general.
Recomendadas: sorteo verificable (hash del bombo y cadena de sorteos); Ley 172-13 (cifrado,
bitácora, purga); modo contingencia (exportar bombo y acta); SSO; roles simples.
Después: multi-cliente, invitaciones sobre el padrón, WhatsApp/SMS.
