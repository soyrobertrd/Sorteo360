# Swapcard y Eventtia: qué adaptar a registro y check-in (2026-12-17)

Fuente: solo páginas públicas (`swapcard.com/features/*`, `eventtia.com/*`) leídas con curl. No se
entró a `app.swapcard.com`, `studio.swapcard.com` ni `connect.eventtia.com` (login, sin cuenta);
no se analizó código ni tráfico de las apps. Lo que dicen es marketing, no verificado en uso.

## Check-in

| Función de ellos | Idea para Sorteo360 |
| --- | --- |
| Checkpoints configurables (entrada, sesión, lounge), con permiso por tipo de asistente, reglas de hora, entrada y salida | `event_door` ya existe. Revisar: restringir por tipo de asistente, ventana horaria y check-out |
| API `POST /checkpoints/{id}/check-in`, `check-out`, `batch-checkin` con `{attendee_uuid, checkpoint_id, action, action_at}` | Contrato de sincronización offline por lotes con hora real del escaneo (`action_at`) |
| Modo offline: el padrón vive en el dispositivo, cola local y sincroniza al volver la red | Ya hay cola sin red; comparar el contrato con el de ellos |
| Rol de «anfitrión» solo para la app, con credenciales que expiran al terminar el evento | Rol de puerta con caducidad automática (hoy los puestos de operación están pendientes, ver bloques-pendientes) |
| Búsqueda manual por nombre/correo cuando no hay QR; queda registrado igual que un escaneo | Verificar que el manual deje el mismo rastro |
| Walk-ins: el anfitrión crea el registro y lo admite en el acto | Ya existe `walk_ins` |
| Check-in por actividad (quién asistió a cada sesión) además del de entrada | `Sessions` existe; revisar asistencia por sesión |
| Usar solo el check-in con padrón importado de Excel/CSV y QR generados | Es el caso Banreservas; vale como mensaje comercial |
| Impresión de gafete al escanear, con diseño por tipo (VIP, prensa) | Gafete por tipo de asistente; impresión automática es opcional |
| Tableros: escaneos por checkpoint, por anfitrión, curva de llegada, aforo | Panel de llegadas por hora y por puerta |
| Kioscos de autoservicio, QR en billetera móvil | Pase en billetera móvil: pendiente de valorar |

## Registro

| Función | Idea |
| --- | --- |
| Varios tipos de asistente, cada uno con su formulario, acceso y comunicaciones | Formularios por tipo en convocatorias |
| Lógica condicional según tipo de boleto, membresía o respuesta previa | Preguntas condicionales |
| Solo por invitación (enlace único), con aprobación manual del solicitante | Ventanas de registro con enlace único y estado de aprobación |
| Cupo por sesión y reserva por horario | Cupo por sesión y franjas |
| Registro grupal: un líder inscribe a varios | Inscripción en grupo |
| Verificación de membresía con código o integración externa | Conector de validación (ya hay conectores) |
| Pago, descuentos, complementos | Fuera de alcance por ahora |
| Registro «headless»: el cliente usa su propia web y la API | Ya existe API de entradas con llave firmada; documentarlo así |

## API y webhooks

- Autenticación servidor a servidor con scopes (`attendees:*`, `checkpoints:*`) y token del asistente
  limitado a sus datos. Sorteo360 usa llaves de cuenta con firma (ADR-0038): comparar scopes.
- Webhooks por cuenta o por evento, filtrables por área, idempotentes (`attendee_created`, check-in).
- Servidor MCP propio para asistentes de IA, con los permisos del usuario: no urgente.

## Prioridad sugerida

1. Contrato offline por lotes con `action_at` y check-out.
2. Rol de puerta con caducidad al cerrar el evento.
3. Restricción de puerta por tipo de asistente y horario.
4. Tablero de llegadas por hora y puerta.
5. Registro por invitación con aprobación y formularios por tipo.

## Falta

Entrar a las apps (necesita cuentas de prueba tuyas), ver los flujos dinámicos (el navegador de
pruebas no conectó) y leer la referencia completa de la API de Eventtia.

---

# Adenda: Eventee y ClearEvent (2026-12-17, solo páginas públicas)

No se entró a `admin.eventee.com` ni a `app.clearevent.com`.

## Eventee (`eventee.com`: app de conferencia)

| Función | Idea para Sorteo360 |
| --- | --- |
| Check-in con lista de invitados cargada desde una hoja de cálculo, para compartir con el equipo, e impresión de acreditaciones; check-in por sesión (v3.5) | Ya hay padrón por Excel; compartir la puerta con un enlace de equipo |
| **Gamificación:** puntos por interacción (explorar, conectar, participar); el organizador elige qué interacciones valen y cuántos puntos | Encaja directo con la campaña de puntos: puntos por asistir, por sesión, por responder una encuesta, canjeables por boletos |
| Encuestas en vivo ilimitadas, preguntas en vivo, muro social | Ya hay trivia, encuesta y pronósticos como dinámicas |
| Networking con «swipe y match» | No aplica a sorteos |
| Página de inicio gratuita del evento, marca blanca, menú propio, notificaciones push | Página pública del evento y marca blanca (hay diseño a la medida) |
| RSVP y formularios de registro, invitaciones personalizadas | Igual que Eventtia |

## ClearEvent (`clearevent.com`: eventos pequeños y recurrentes)

| Función | Idea para Sorteo360 |
| --- | --- |
| Check-in móvil con la cámara, evita duplicados, sincronizado al panel | Ya existe; revisar aviso de duplicado |
| **Modo quiosco:** una tablet muestra solo el formulario de registro (y pago) para quien llega sin registro; el personal no ve datos de administración | Quiosco de registro en sitio para walk-ins |
| **Gafetes:** diseñador gratis en el navegador, plantillas, combinación con CSV, QR, PDF listo para imprimir en hojas Avery | Generador de gafetes con QR desde el padrón |
| Formularios por tipo de participante (asistente, proveedor, patrocinador, voluntario) con campos, precios y lógica condicional; aprobaciones | Igual que lo anterior |
| Invitaciones con editor propio y seguimiento de RSVP (aceptó, rechazó, sin respuesta) y recordatorios | Seguimiento por estado en convocatorias |
| Asignación de voluntarios y personal a turnos con descripción, lugar y lista de tareas | Operación de puerta por turnos |
| Lista de tareas del equipo que se reinicia por edición del evento | Menor prioridad |
| Venta de stands con plano; patrocinadores; presupuesto; contactos; panel | Fuera de alcance |

## Qué suma a la prioridad anterior

1. **Puntos por interacción configurables** (Eventee): unen el check-in y las dinámicas con la campaña de fidelidad.
2. **Quiosco de registro en sitio** (ClearEvent): reduce la carga del personal en la puerta.
3. **Gafetes desde el padrón** con QR y PDF (ClearEvent).
