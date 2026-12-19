# Campañas de fidelidad (sin evento)

Estado: decidido por Robert 2026-12-17, sin código. Reemplaza el `LoyaltyLedger` en memoria
(`events.modality_state`).

## Decisiones

- Una **campaña** pertenece a una cuenta (`account_id`), no a un evento. Los sorteos de campaña
  llevan `campaign_id` real (no un evento contenedor).
- Los puntos **vencen a los 12 meses** por omisión; la campaña puede fijar otro plazo en meses.
- Los puntos sirven para: (1) comprar boletos de sorteos internos de la campaña, (2) canjear
  premios instantáneos, (3) pagar en caja.
- De la tarjeta solo se recibe el **BIN** (6–8 dígitos). Nunca el número completo. Los puntos de
  bono de tarjeta se dan solo si el BIN cae en un tipo configurado en la campaña.

## Modelo

| Tabla | Campos clave |
| --- | --- |
| `campaign` | `id`, `account_id`, `name`, `status`, `starts_at`, `ends_at`, `expiry_months` (12), `amount_per_point`, `bonus_stacking` (`sum` \| `max`), `point_value` (RD$ por punto en caja), `ticket_cost` (puntos por boleto) |
| `campaign_bonus_rule` | `campaign_id`, `kind` (`product` \| `card_type` \| `payment_method`), `match_value`, `multiplier` o `fixed_points` |
| `campaign_bin_type` | `campaign_id`, `bin_prefix`, `card_type` (el BIN se resuelve por prefijo más largo) |
| `loyalty_movement` | `id`, `campaign_id`, `member_key`, `kind` (`purchase` \| `redeem_tickets` \| `redeem_prize` \| `redeem_cashier` \| `adjustment` \| `expiry`), `points_delta`, `breakdown` (jsonb: base y cada bono), `reference` (único por campaña), `expires_at`, `remaining`, `voided_at` |
| `campaign_prize` | `campaign_id`, `name`, `points_cost`, `stock` |

- **Vencimiento por lotes:** cada compra es un lote con `expires_at` y `remaining`. Los canjes
  consumen primero el lote que vence antes. Un barrido escribe el movimiento `expiry`. El saldo es
  la suma de `remaining` de lotes vigentes.
- **Anular** una compra se permite solo si sus puntos no se gastaron; si no, queda en saldo negativo
  no permitido (`LOYALTY_POINTS_SPENT`).
- **Idempotencia** por `reference` dentro de la campaña, igual que las entradas (S2).
- La compra guarda cuánto salió de la base y de cada bono, para explicar el saldo.

## API

- `POST /v1/campaigns/{campaignId}/transactions`: llave de cuenta con firma (ADR-0038). Cuerpo:
  `reference`, `memberKey`, `amount`, `productCode`, `cardBin`, `paymentMethod`. Responde puntos
  otorgados y saldo. No devuelve datos del padrón.
- `POST …/redeem/cashier` (`reference`, `memberKey`, `points`): devuelve el descuento. Anulable.
- `POST …/redeem/prize` (`prizeId`) y `POST …/redeem/tickets` (`raffleId`, `tickets`).
- Consola (`raffles:write`): campañas, reglas, tipos de BIN, premios, saldo e historial.

## Sorteos con `campaign_id`

- `raffle`, `raffle_participant`, `raffle_entry` y tablas afines pasan a `event_id` **o**
  `campaign_id` (restricción CHECK: exactamente uno). Los índices únicos por `event_id` pasan a
  parciales (`WHERE event_id IS NOT NULL`) y se añade uno por `campaign_id`.
- `Raffle.GroupEventId` pasa a un `GroupId` que acepta ambos. El candado de grupo y `RosterLock`
  toman el id que exista.
- Los boletos del sorteo de campaña son los canjeados con puntos (`redeem/tickets`); el motor
  ponderado, el acta y el proyector se reutilizan.

## Orden de construcción

1. Dominio y migración: campaña, reglas, BIN, movimientos con lotes y vencimiento (sustituye el
   libro en memoria; decidir si se migra o se descarta lo guardado en `modality_state`).
2. API de transacciones con llave firmada, reglas de bono y BIN. Pruebas unitarias del cálculo.
3. Canje en caja y premios instantáneos.
4. `campaign_id` en el motor de sorteo (el tramo grande: ~160 archivos mencionan `EventId`;
   empezar por `raffle` y `raffle_participant`) y canje por boletos.
5. Consola (frontend), interruptor de cuenta y límites del plan.

## Abierto

- Valor del punto en caja y costo del boleto: fijos por campaña o por tramos.
- ¿Los productos llegan como código de la empresa o categoría? Define `match_value`.
- Límite diario de canje en caja (antifraude).
