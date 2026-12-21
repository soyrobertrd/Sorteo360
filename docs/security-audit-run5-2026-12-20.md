# Auditoría de seguridad, corrida 5 (2026-12-20)

Alcance: lo nuevo de la sesión (mensajes entre compañeros, puerta fase 1, portal de proveedores,
gafetes, ruta pública de entrada) más una pasada de patrones en el frontend. **No es una auditoría
completa del repo**; sigue el trabajo de las corridas 1 a 4.

## Corregido

| Hallazgo | Dónde | Arreglo |
| --- | --- | --- |
| El código del pase es la credencial de los mensajes y su entropía la fija quien carga el padrón (puede ser secuencial: `QR-NAV-2026-0001`); el límite por IP (1.200 lecturas/min) permitía barrerlo. | `PeerMessageEndpoints.EnterAsync` | Tope de 30 códigos inexistentes por IP y evento en 10 min (`PEER_MESSAGES_TOO_MANY_ATTEMPTS`, 429). |
| La ficha del portal del proveedor (cédulas, teléfonos) podía quedar en caché. | `VendorEndpoints` (grupo `vendor-portal`) | `Cache-Control: no-store`; los archivos fijan su propia caché privada. |
| Inyección de líneas en el `.ics` por saltos de línea en el nombre o lugar del evento. | `EntradaPage.calendarioUrl` | Se quitan `\r` y `\n`. |
| 11 enlaces `target="_blank"` sin `rel="noopener noreferrer"`. | frontend | Corregidos. |

## Revisado sin hallazgos

- Portal del proveedor: token con hash, vencimiento, límite de peticiones, inspección de subidas,
  `nosniff`, cuota de almacenamiento.
- Webhooks de participantes: comparación de clave en tiempo constante, HMAC con ventana de 5 min,
  tope de cuerpo y de lote, respuesta igual para evento inexistente y clave mala.
- Mensajes: el anónimo se oculta en el servidor, el muro solo sirve aprobados y públicos, la
  moderación filtra por evento y cuenta, y la búsqueda de compañeros escapa `%` y `_`.
- Puerta: cada ruta pide rol y, fuera del personal de plataforma, asignación por evento y puerta.
- Frontend: sin `dangerouslySetInnerHTML`, sin `eval`, sin tokens en `localStorage` (el
  `authHeader` de la conexión API se excluye de lo guardado).
- Dependencias: backend sin paquetes vulnerables; `npm audit` marca 7 avisos (2 altos) que vienen de
  `exceljs` y su arreglo automático lo rebajaría a una versión vieja.

## Segunda pasada (mismo día)

- convocatorias-service: el registro público usa tokens de 43 caracteres, límites por token y por
  correo, y la documentación de la API solo existe fuera de producción. Sin hallazgos.
- notification-service: el webhook de SendGrid verifica tamaño, marca de tiempo y firma ECDSA sobre
  los bytes crudos antes de parsear. Sin hallazgos.
- nginx: se agregó `Content-Security-Policy-Report-Only` (script solo del propio origen). Está en
  modo reporte para no romper la SPA; hay que mirar la consola en un despliegue real, corregir lo
  que reporte (p. ej. el `onclick` en línea de `main.tsx`) y luego pasarla a `Content-Security-Policy`.

## Abierto

- Los mensajes **privados** no se moderan y el organizador no puede verlos: es un canal de acoso
  posible. Mitigado solo por el tope por remitente y el enfriamiento. Decisión de producto.
- Cualquier asistente puede listar nombres del padrón buscando de a 2 letras (20 por consulta).
- El webhook con clave propia del evento (sin clave de cuenta) no lleva firma ni protección contra
  repetición; solo la clave de cuenta firma.
- Cualquier `QrCode` que el cliente cargue vale como credencial de mensajes y de puerta: conviene
  avisarle que use códigos aleatorios.
- Sin prueba automática para `no-store` (requiere Docker). El tope de intentos ya tiene prueba unitaria.
- Los usuarios demo del realm (`admin` con `central_admin`, `supervisor`, `sorteo`) existen también en
  producción con la clave de `DEMO_USER_PASSWORD`: cambiarla o deshabilitarlos tras el primer acceso.

## Revisado sin hallazgos (segunda vuelta, 2026-12-20)

- Realm `sorteo360`: `sslRequired=external`, sin registro libre, protección de fuerza bruta (5 fallos),
  política de clave (10 caracteres y un dígito), cliente `sorteo360-app` público con PKCE S256 y sin
  flujo implícito ni de contraseña, clientes de API sin flujos de usuario, secretos de servicio por
  variable. En producción el compose reemplaza las redirecciones de desarrollo por el dominio y exige
  `DEMO_USER_PASSWORD`.
- Plantillas de correo: `SubstitutionEngine` (notificaciones y convocatorias) escapa cada valor en el
  cuerpo HTML y quita saltos de línea del asunto; los enlaces los genera el servidor.
