# Revisión de la ruleta de premios (2026-12-11)

Correcciones pendientes sobre el trabajo sin commit del encargo `prompt-ruleta.md` (base
`ca3b71cb`). **No está listo para aprobar ni desplegar.** La entrada de `tareas-completadas.md`
dice "implementado completo": devuelve la tarea a `bloques-pendientes.md` hasta cerrar A y B.

Corrige en orden A, B, C, D. Cada arreglo de A y B lleva una prueba que falle sin él.

## Estado de las pruebas

- Frontend: build y lint sin errores, 229/229 pruebas, Playwright de la ruleta 1/1.
- Backend: compila, 794/794 unitarias, 6/6 de integración de la ruleta.
- **Falla** `AnonymousRoutesTests`: faltan en la lista esperada `prize-wheels/{wheelId}/public-info`
  y `/register`. Revisa que sean las únicas anónimas y actualiza la prueba.

Que lo anterior pase no cubre los fallos de abajo: varios solo aparecen en modo `http`.

## A. Bloquean el uso o pierden datos

1. **Guardar la configuración sobrescribe la ruleta.** `RuletaConfigPage.tsx:41-59` inicia el
   formulario antes de que lleguen los datos y nunca lo sincroniza. Reproducido: ruleta
   `guest_list` guardada, la pantalla muestra los valores por defecto y «Guardar» los escribe
   encima (borra casillas y repone inventario). Monta el formulario cuando `isLoading` termine,
   con `key={activeWheel?.id}`.
2. **Editar con el stand abierto repone premios ya entregados.** El formulario reenvía
   `remainingStock` leído al abrir y `PrizeWheelRepository.cs:147` lo escribe tal cual, sin bloquear
   la fila. Bloquea la ruleta en `UpdateAsync` igual que en el giro y cambia existencias solo si el
   usuario las editó (por diferencia sobre `initialStock`, que hoy también se pisa).
3. **No se puede llegar al módulo ni encenderlo.** Ningún menú ni pantalla enlaza
   `/eventos/:eventId/ruleta`, y `FeatureSwitchesPage.tsx` no muestra el interruptor
   `sorteo.prize-wheel` (sigue el caso de `PONDERADO_KEY`).
4. **El control móvil responde 401.** `RuletaControlMovilPage.tsx:17` usa `fetch` sin token y se
   salta `ApiClient`.
5. **El stand no recibe las órdenes.** `RuletaStandPage.tsx:146` usa `EventSource`, que no manda
   `Authorization`. Reutiliza `openScreenStream` y `sendScreenCommand` de `http.ts` (y el
   `BroadcastChannel` del mock), con variantes por ruleta.
6. **La descarga CSV falla en modo http.** `exportPrizeWheelSpinsCsv` pasa por `request`, que hace
   `response.json()`. Usa `fetchWithSession` y `res.text()` o `blob()`.
7. **Con identificación, el control de presentación no gira.** El foco queda en el campo y el
   manejador ignora teclas desde un `INPUT`. Reproducido con PageDown.
8. **El campo no se limpia ni toma el foco.** El segundo gafete se escribe pegado al primero, y al
   abrir el stand el foco está en `body`, así que el primer escaneo se pierde. Tras cada giro:
   borra persona y campo, y enfoca.
9. **No hay QR.** El turno muestra el icono `QrCode` de lucide, no un código con el turno
   (`RuletaRegistroPublicoPage.tsx:75`). El stand muestra la URL en texto en vez del QR de
   registro. Sin esto el público de feria no puede usar el flujo confirmado.

## B. Seguridad y reglas

1. **Inyección de fórmulas en el CSV.** El nombre entra por un registro anónimo y `Csv()`
   (`PrizeWheelEndpoints.cs:503`) no neutraliza `= + - @`. Replica `frontend/src/lib/csvCell.ts`,
   también en el mock.
2. **El registro anónimo no valida longitudes** (nombre 160, teléfono 40, correo 200) ni el formato
   del correo. Responde 400 con el campo. Igual con `color` (32) en la configuración.
3. **Un teléfono se registra dos veces** como `8095550101` y `+1 809 555 0101`.
4. **Un reintento gasta otro premio.** `RuletaStandPage.tsx:84` genera un `requestId` nuevo en cada
   pulsación. Si no llega respuesta, el siguiente intento debe reutilizar el mismo.
5. **La rueda puede mostrar un premio con "Sin premio".** Si no hay casilla `none` o `retry` para
   el resultado, `winnerItem` cae a la primera casilla (el televisor). Exige en la validación una
   casilla por cada categoría con cupo, y siempre una `none`.
6. **Una tecla con el resultado abierto gira de nuevo.** Con el modal visible, la primera
   pulsación solo debe cerrarlo. Ignora también `e.repeat`.
7. **Un evento borrado conserva su ruleta usable** (el filtro de `PrizeWheel` solo mira la cuenta).
8. **El mock no replica interruptor ni plan**, y «Orden enviada» sale aunque no se envíe nada.

## C. Diseño aprobado que no se respetó

Las maquetas de `docs/diseno/ruleta-premios/` están aprobadas.

| Maqueta | Falta |
| --- | --- |
| 01 | Cuatro tarjetas de «Quién puede girar», columna de probabilidad, categoría con punto de color y «el inventario alcanza para N tandas» |
| 02, 03 | Fondo de salón con logo y evento, «Gira y gana», botón grande al lado de la rueda, QR del móvil del personal, paso de identificación a pantalla completa |
| 02 | Colores por categoría: fuerte dorado, sin premio gris oscuro. Hoy el premio fuerte lleva texto blanco sobre turquesa claro y no se lee; las etiquetas son diminutas para un stand |
| 04 a 07 | Resultado a pantalla completa, no un modal pequeño |
| 08 | Indicadores (giros, personas, entregados, tanda), tabla de salieron y quedan con barra, «Cerrar stand» |
| 09, 10 | QR real, nombre del evento |
| 11 | Turno de quién, «Siguiente persona», último resultado. El stand debe publicar su estado |

En registro público a 1440x900 la cabecera del stand queda fuera de pantalla.

## D. Pruebas que faltan

- Playwright: la "doble pulsación" hace un solo clic. Pulsa dos veces de verdad, agrega un toque
  (`hasTouch`) y el flujo con gafete en los cuatro modos.
- `Retry_DoesNotConsumeAttempt` pasa también si nunca sale `retry` (la mitad de las veces). Fija la
  tanda para que salga primero.
- Configuración: abrir una ruleta guardada, guardar sin tocar nada y comprobar que no cambia.

## Lo que está bien

Algoritmo de tanda, bloqueo por fila en el giro, idempotencia en el servidor, aislamiento entre
cuentas, interruptor apagado al nacer, plan Pro o Avanzado y una migración que solo crea las cuatro
tablas nuevas.
