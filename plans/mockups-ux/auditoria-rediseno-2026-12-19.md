# Auditoría de rediseño (2026-12-19)

Método: capturas de la app real en modo mock contra cada PNG de `plans/rediseno/` y `plans/s4-mockups/`.

## 1. Mockups contra lo implementado

| Mockup | Estado |
| --- | --- |
| 01 inicio, 02 sorteo gratis, 03 sorteos, 04 detalle | Implementados (lienzo oscuro, héroe con boleto, tarjetas). |
| 05 legal | Parcial: faltan las pestañas Privacidad/Términos y el fondo crema; el índice lateral sí está. |
| 06 crear cuenta, 07 inscripción | Implementados (dos columnas); el formulario va sobre blanco, no crema. La lista de sesiones de 07 no se vio: ev-0001 no tiene sesiones. |
| 09 eventos públicos, 11 calendario | **No coinciden**: la app usa el estilo claro de panel (pestañas, foto de portada) y no la página crema con título grande y filas con fecha. |
| 12 registro público, 13 entrada | **No coinciden**: la app usa una tarjeta pequeña sobre fondo claro; el mockup es pantalla dividida oscura (12) y entrada grande con QR y «Descargar entrada» (13). |
| 08 portal de proveedores, s4-1…s4-4 | **No verificados**: piden un token de proveedor y una promoción configurada que el mock no trae. `/facturas/demo` muestra «Promoción no disponible». |

## 2. Sin pasar por rediseño (no existe mockup)

Todo lo autenticado: Inicio (`/app`), Sorteo, Eventos, Sorteos y su detalle, Historial, Configuración, Administración,
Convocatorias (5 pantallas), Contactos, Facturas (consola), Ruleta, Puerta, Escáner, Ejecución del sorteo.
Los 35 modales (`*Modal.tsx`) salen de `Modal`/`StepperModal` compartidos.

## 3. Rediseñadas pero sin acabado premium

- **Inicio `/app`**: seis tarjetas iguales con texto diminuto, sin lo urgente primero.
- **Puerta y Escáner**: tarjeta suelta en lienzo vacío, resultado del escaneo poco protagonista.
- **Convocatorias, Contactos, Check-in**: tablas densas con texto muy pequeño.
- **Facturas (consola)**: estado vacío sin guía.
- **Públicas 09–13**: ver §1.

## 4. Propuestas nuevas (PNG en esta carpeta)

`rediseno-inicio-panel`, `rediseno-lista-eventos`, `rediseno-puerta-movil`, `rediseno-escaner-movil`, `rediseno-modal-gafetes`,
más `mensajes-1…3` y `landing-nueva-seccion`. Fuentes HTML en `_src/`.
