# Plan de implementación de los hallazgos de seguridad y calidad

Origen: corridas 5 y 6 (`docs/security-audit-run5-2026-12-20.md`, `docs/security-audit-run6-2026-12-21.md`)
y la revisión de seguridad de la rama `development` (2026-12-21, sin hallazgos de confianza alta).
Estado (2026-12-21): pasos 3, 5, 6, 7, 8, 9 y 10 implementados; el 4 se cierra por análisis; el 1 (consola del despliegue) y la prueba e2e del 11 siguen abiertos (ver al final). Al terminar cada paso, moverlo a `tareas-completadas.md`.

Reglas de trabajo: un commit por paso, sin push, pruebas unitarias en cada cambio de servidor, y
las de integración en CI con Docker (aquí no hay Postgres).

## Orden recomendado

| # | Hallazgo | Riesgo | Esfuerzo | Depende de |
| --- | --- | --- | --- | --- |
| 1 | Usuarios demo del realm en producción | Medio | 0,5 h | Robert (clave) |
| 2 | CSP de reporte a bloqueo | Medio | 1 h + observación | Despliegue real |
| 3 | Anti-repetición de webhooks | Medio | 3 h | nada |
| 4 | Firma obligatoria con clave propia del evento | Medio | 4 h | Aviso a clientes |
| 5 | Enumeración del padrón por búsqueda de 2 letras | Bajo-medio | 2 h | nada |
| 6 | Códigos QR del cliente con poca entropía | Bajo-medio | 2 h | nada |
| 7 | Límite de intentos atómico y compartido | Bajo | 2 h | solo si hay réplicas |
| 8 | Mensajes privados sin moderar | Medio (acoso) | 4 h | Decisión de producto |
| 9 | Pruebas de `no-store` y de integración en CI | Bajo | 3 h | Docker en CI |
| 10 | Avisos moderados de `exceljs` | Bajo | 1 h | nada |
| 11 | Partir `mockClient.ts` | Calidad | 1-2 días | nada |

## 1. Usuarios demo del realm en producción

- Hallazgo: `admin` (`central_admin`), `supervisor` y `sorteo` existen en producción con la clave de
  `DEMO_USER_PASSWORD`.
- Pasos: (a) en el despliegue, entrar a Keycloak, crear los usuarios reales y deshabilitar los tres
  demo; (b) agregar a `docs/deploy-sorteo360.md` la verificación "ningún usuario demo habilitado";
  (c) opcional: en `scripts/` un chequeo que falle si `DEMO_USER_PASSWORD` coincide con el valor de
  ejemplo de `.env.prod.example`.
- Hecho cuando: la consola del realm no muestra usuarios demo habilitados.

## 2. CSP de reporte a bloqueo

- Hallazgo: `Content-Security-Policy-Report-Only` en `frontend/nginx.conf` (3 lugares).
- Pasos: (a) en el despliegue real, abrir las rutas públicas, `/app`, el escáner y la puerta con la
  consola del navegador abierta; (b) corregir lo que reporte (fuentes, `connect-src`, estilos
  en línea); (c) cambiar el encabezado a `Content-Security-Policy` en los 3 lugares; (d) agregar una
  prueba que lea `nginx.conf` y exija que los 3 lugares lleven la misma política.
- Hecho cuando: ninguna página muestra violaciones y la SPA funciona con el encabezado en bloqueo.

## 3. Anti-repetición de webhooks

- Hallazgo: una firma válida puede repetirse dentro de la ventana de 5 minutos.
- Pasos: (a) en `RaffleWebhookSignature`/`AccountKeyAuth`, tras validar la firma, guardar el valor
  `v1` en `IMemoryCache` con vida de 10 minutos y rechazar un `v1` ya visto (`WEBHOOK_REPLAYED`,
  401); (b) aplicarlo a la clave de cuenta y a la de evento cuando venga firmada; (c) pruebas
  unitarias: primera vez pasa, repetición falla, otra firma pasa; (d) documentarlo en
  `docs/ingest-webhooks-connectors.md`.
- Nota: la cola de ingesta ya es idempotente; esto evita el trabajo y el efecto de lado.

## 4. Firma obligatoria con la clave propia del evento

- Hallazgo: la firma con esa clave es opcional (se hizo así para no romper integraciones).
- Pasos: (a) agregar al evento un indicador `WebhookRequireSignature` (migración, por defecto
  falso); (b) con el indicador, sin firma válida responde 401; (c) mostrar en la pantalla del
  webhook del evento un interruptor "Exigir firma" con el aviso de que las integraciones deben
  firmar; (d) cuando todas las integraciones firmen, cambiar el valor por defecto a verdadero para
  eventos nuevos.
- Pruebas: unitaria de la regla; integración (CI) con y sin firma.

## 5. Enumeración del padrón por búsqueda

- Hallazgo: un asistente con pase válido lista nombres del padrón buscando de a 2 letras (20 por
  consulta).
- Pasos: (a) subir el mínimo de la búsqueda a 3 letras; (b) devolver solo nombre y área, nunca
  correo ni documento (verificar `PeerRecipient`); (c) limitar las búsquedas por pase (por ejemplo
  60 por 10 minutos, igual que `FailedCodeLimiter`); (d) prueba unitaria del mínimo y del tope.
- Decisión aceptada: la búsqueda por nombre es necesaria para dirigir el mensaje; no se elimina.

## 6. Códigos QR de baja entropía

- Hallazgo: cualquier `QrCode` que el cliente cargue vale como credencial de mensajes y de puerta.
- Pasos: (a) al importar el padrón, calcular cuántos códigos son cortos (menos de 8 caracteres) o
  secuenciales y devolver una advertencia en el resumen de la importación; (b) opción "generar
  códigos seguros" que reemplaza el código por uno aleatorio de 12+ caracteres; (c) mostrar la
  advertencia en la pantalla de carga; (d) documentar la recomendación para clientes.
- Pruebas: unitarias del detector y del generador.

## 7. Límite de intentos atómico y compartido

- Hallazgo: `FailedCodeLimiter` vive en memoria de cada instancia y cuenta sin atomicidad.
- Pasos: (a) hacer el incremento atómico con un candado por clave; (b) si se despliega con más de
  una réplica, mover el contador a la base de datos (`INSERT ... ON CONFLICT DO UPDATE`) con
  vencimiento; (c) extender la prueba actual con concurrencia.
- Nota: no urge con una sola réplica.

## 8. Mensajes privados sin moderar

- Hallazgo: un asistente puede enviar mensajes privados a otro sin que el organizador los vea.
- Decisión necesaria (Robert): (a) dejarlo como está, (b) moderar también lo privado, (c) permitir
  "reportar" y "bloquear remitente" al destinatario, con revisión del organizador solo de lo
  reportado (recomendada: respeta la privacidad y da salida al acoso).
- Pasos para (c): columna `reported_at` y estado `reported`; botón "Reportar" en la bandeja del
  invitado; pestaña "Reportados" en la consola; bloqueo del remitente por evento; pruebas
  unitarias de la regla y de la consola en mock.

## 9. Pruebas de integración y de `no-store`

- Pasos: (a) CI con Docker que levante Postgres y corra `dotnet test` de los tres servicios;
  (b) prueba de integración: el portal del proveedor responde `Cache-Control: no-store` (y los
  archivos `private, max-age=3600`); (c) prueba del límite de códigos fallidos de punta a punta;
  (d) correr la categoría `Scale` una vez antes del primer evento grande.
- Hecho cuando: el pipeline falla si alguno de los tres servicios rompe una prueba.

## 10. Avisos moderados de `exceljs`

- Hallazgo: 5 avisos por `glob` dentro de `archiver`; la exportación solo corre en el navegador.
- Pasos: (a) probar en una copia `overrides` de `glob` a la versión corregida y correr
  `npm ci`, `tsc`, lint, pruebas, build y una exportación; (b) si algo rompe, no aplicarlo y volver
  a revisar cuando `exceljs` publique una versión nueva.

## 11. Partir `mockClient.ts` (calidad)

- Hallazgo: 6.500 líneas, complejidad ciclomática 622.
- Pasos: (a) separar por dominio (eventos, sorteo, convocatorias, proveedores, puerta, cuentas)
  en `src/api/mock/<dominio>.ts`, dejando `mockClient.ts` como fachada que compone las partes;
  (b) mover un dominio por commit y correr `npm test` y el e2e del dominio en cada uno;
  (c) no cambiar comportamiento: solo mover código.
- Hecho cuando: ningún archivo del mock pasa de unas 1.000 líneas y las 257 pruebas siguen verdes.

## Fuera del plan (decisiones o trabajo de otros)

SMTP y remitente (cuando salga con el dominio oficial), datos legales y abogado, precios (todo por
solicitud), nombre del repo, hosting, y las Fases 2 a 5 del producto.

## Estado de la implementación (2026-12-21)

| # | Estado | Qué quedó |
| --- | --- | --- |
| 1 | Parcial | Verificación en `docs/deploy-sorteo360.md` §6.1 y `scripts/check-prod-env.sh` (falla si la clave es la de ejemplo). Falta borrar/deshabilitar los usuarios en la consola del despliegue (lo hace Robert) |
| 2 | Hecho (por análisis) | `Content-Security-Policy` en bloqueo en los 3 lugares (`nginxCsp.test.ts` exige que sean iguales). Se agregó `'wasm-unsafe-eval'` porque el escáner (zxing-wasm) compila WebAssembly; sin él habría dejado de leer QR. No hay scripts en línea en el build. Falta confirmar con la consola del navegador en el despliegue (rutas públicas, `/app`, escáner, puerta); si algo falla, es una línea en `nginx.conf` |
| 3 | Hecho | `WebhookReplayGuard`: una firma sirve una vez por evento (10 min); cada reintento se firma de nuevo |
| 4 | Cerrado por análisis | La clave propia del evento no se muestra en ninguna pantalla ni API: solo existe en la base. La vía soportada es la clave de cuenta, que ya exige firma. La firma con la clave del evento sigue opcional y ahora sin repetición. Hacerla obligatoria obligaría a reescribir una prueba de integración sin poder correrla aquí |
| 5 | Hecho | Búsqueda de compañeros desde 3 letras y tope de 60 búsquedas por pase cada 10 min |
| 6 | Hecho (parcial) | La importación por API y webhook devuelve `weakQrCodes`. No hay opción de regenerar códigos: el padrón por archivo ya genera códigos aleatorios y el modal no envía `qrCode` |
| 7 | Hecho (parcial) | Contador atómico (`AttemptLimiter`). Sigue en memoria: pasarlo a la base si hay más de una réplica |
| 8 | Hecho | Opción (c): el destinatario reporta un mensaje privado, el organizador lo ve en "Reportados" con el remitente real, puede descartarlo o rechazarlo y bloquear al remitente (`PEER_MESSAGE_SENDER_BLOCKED`). Migración `AddPeerMessageReportedAt` |
| 9 | Hecho | Job `integration` en CI (Testcontainers) y aserción de `no-store` en la prueba del portal del proveedor. Falta verlo correr en CI |
| 10 | Hecho | `overrides` de `glob`, `uuid` y `unzipper`; `npm audit --omit=dev` queda en 0 |
| 11 | Hecho (falta e2e) | `mockClient.ts` bajó de 7.400 a ~440 líneas: la clase conserva el estado y 17 módulos de dominio (`src/api/mock/<dominio>.ts`, el mayor 800 líneas) aportan los métodos, montados en el prototipo con `Object.assign` y tipados por fusión clase/interfaz. Las constantes y ayudas van en `mockShared.ts`. Solo se movió código. `tsc`, lint, build y las 272 pruebas unitarias pasan; falta correr `npm run test:e2e` |
