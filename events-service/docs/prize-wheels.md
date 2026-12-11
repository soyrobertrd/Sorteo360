# Ruleta de premios instantáneos en stand (`PrizeWheels`)

Módulo propio en `events-service` colgado del evento (`event_id`) y aislado por cuenta (`account_id`).
No modifica `Raffle`, `Prize` ni `PrizeDraw`.

## Tablas (base `events`)

- `prize_wheel`: configuración de la ruleta, estado (`is_open`), modo de participación (`guest_list`, `checked_in`, `public_registration`, `public_queue`), intentos por persona (`max_attempts_per_person`) y cupos por categoría de la tanda (`quota_strong`, `quota_promo`, `quota_retry`, `quota_none`, `current_batch_number`).
- `prize_wheel_segment`: casillas de la ruleta con categoría (`strong`, `promo`, `retry`, `none`), `initial_stock` y `remaining_stock`.
- `prize_wheel_player`: visitantes registrados en modo `public_registration` (nunca entran al padrón del evento). Teléfono único por ruleta (`ux_prize_wheel_player_wheel_phone`) y código de turno único (`ux_prize_wheel_player_wheel_turn_code`).
- `prize_wheel_spin`: historial de giros con `batch_number`, `batch_slot_category`, `category`, `claim_code`, estado de entrega y `request_id` único por ruleta (`ux_prize_wheel_spin_wheel_request`).

## Reglas del servidor

- **Decisión previa**: el servidor decide el resultado antes de que el stand anime la ruleta.
- **Tanda y existencias**: `PrizeWheelBatchAlgorithm.Draw` elige la categoría con `RandomNumberGenerator` en proporción a los cupos restantes de la tanda actual; dentro de la categoría elige la casilla en proporción a `remaining_stock`. Si una categoría no tiene existencias, el resultado sale como `none` y el cupo de la tanda avanza.
- **Concurrencia e idempotencia**: `PrizeWheelRepository.SpinAsync` bloquea la fila de `prize_wheel` con `SELECT ... FOR UPDATE` dentro de una transacción, verifica `request_id` (si ya existe devuelve el mismo giro sin descontar inventario) y descuenta existencias atómicamente.
- **Intentos**: `retry` no consume intento; al agotar intentos responde `409 WHEEL_ATTEMPTS_EXHAUSTED`.
- **Interruptor y plan**: exige `sorteo.prize-wheel` encendido en `feature_switch` (nace apagado) y plan `pro` o `advanced` (`IPlanLimitGuard.EnsurePrizeWheelAsync`).
- **Permisos**: configurar con `raffles:write`; operar stand, entregar premios y exportar CSV con `raffles:draw`.
- **Canal en vivo (móvil)**: reutiliza `RaffleScreenHub` (SSE) usando `wheelId` como sala en `/v1/prize-wheels/{wheelId}/screen/{state|command|stream}`.
- **Registro público**: rutas anónimas `/v1/prize-wheels/{wheelId}/public-info` y `/v1/prize-wheels/{wheelId}/register` (fuera de `/v1/public/`), con límite por IP (`PublicRateLimits.PrizeWheel`), consentimiento obligatorio (`WHEEL_CONSENT_REQUIRED`) y teléfono único (`WHEEL_PHONE_ALREADY_REGISTERED`).
