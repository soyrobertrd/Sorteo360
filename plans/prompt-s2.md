Continúa Sorteo360 con S2: API de puntos y facturas (B2B).

Lee antes de tocar código: CLAUDE.md, events-service/CLAUDE.md, plans/reglas.md,
plans/roadmap-sorteos-2027.md (sección 3 "lo que falta en la API" y fila S2 del calendario),
plans/bloques-pendientes.md y events-service/docs/raffles.md ("Tickets (weighted draw)").

Dónde estamos (2026-12-10):
- S1 (sorteo ponderado por boletos) está terminado pero sin commit ni despliegue. El árbol tiene
  además trabajo anterior sin commit: corre `git status` y no deshagas nada que no sea tuyo.
- S1 trae: `tickets` por participante (1 a 10,000), congelados al iniciar; interruptor
  `sorteo.weighted-tickets` (nace apagado); plan Pro o Avanzado
  (`IPlanLimitGuard.EnsureWeightedTicketsAsync`); historial en `raffle_ticket_change`;
  migraciones `AddRaffleTickets` y `AddRaffleTicketHistory`.
- Verificado: 777/777 unitarias, 763/764 integración con Postgres, 228/228 Vitest.
  Falla `RaffleScaleTests` (ya fallaba antes; cifras en `bloques-pendientes.md`, el giro salió
  peor que en noviembre y no se sabe si es por S1). Falta probar S1 en la app.

Qué hacer en S2, en este orden:
1. Claves de API por cuenta. Hoy la clave global `RaffleWebhooks__ApiKey` sirve de respaldo para
   eventos de la cuenta por defecto: revisa ese alcance antes de dar la API a un cliente.
2. Idempotencia: reenviar la misma factura no debe sumar boletos dos veces.
3. `POST /entries` y `/entries/batch`: reciben monto o puntos, calculan los boletos
   (`floor(monto / unidad)`), con tope por persona y por factura, y SUMAN a los que ya tiene.
4. Anulaciones (devolución o nota de crédito) que resten boletos antes de iniciar el sorteo.
5. La respuesta devuelve solo lo enviado y los boletos asignados, nunca el padrón con datos
   personales.

Reutiliza: la verificación HMAC de los webhooks, la importación de `RaffleParticipantRepository`
(es el único código que cambia boletos y ya escribe el historial; hoy reemplaza el total, no suma),
el límite por plan y el interruptor. S2 nace detrás de un interruptor apagado.

Antes de escribir código, preséntame el diseño del contrato (rutas, cuerpo, errores, tablas) y
las decisiones que sean mías. Estimado en el roadmap: grande, unas dos semanas; entrégalo por
partes. Sin commit, push ni despliegue si no lo pido. Contratos nuevos: actualiza a la vez
types.ts, client.ts, http.ts y el mock.
