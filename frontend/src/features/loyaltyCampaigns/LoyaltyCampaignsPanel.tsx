import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Award, Plus, RefreshCw, RotateCcw, Search, Sparkles } from 'lucide-react'
import {
  createCampaign,
  getMemberBalance,
  listCampaigns,
  LoyaltyCampaignApiError,
  recordInteraction,
  voidMovement,
  type CampaignStatus,
  type CampaignSummary,
  type LoyaltyCampaignClientOptions,
  type MemberLoyaltySummary,
} from './api'

export interface LoyaltyCampaignsPanelProps {
  clientOptions?: LoyaltyCampaignClientOptions
  className?: string
}

const STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: 'Borrador',
  active: 'Activa',
  paused: 'Pausada',
  closed: 'Cerrada',
}

function parseNullableInt(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const value = Number.parseInt(trimmed, 10)
  return Number.isFinite(value) && value > 0 ? value : null
}

function toErrorMessage(error: unknown): string {
  if (error instanceof LoyaltyCampaignApiError) {
    if (error.code === 'LOYALTY_POINTS_SPENT') {
      return 'No se puede anular: los puntos de este movimiento ya fueron consumidos (409 LOYALTY_POINTS_SPENT).'
    }
    return error.message
  }
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}

export function LoyaltyCampaignsPanel({
  clientOptions,
  className = '',
}: LoyaltyCampaignsPanelProps) {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([])
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Create campaign form
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [name, setName] = useState('')
  const [status, setStatus] = useState<CampaignStatus>('active')
  const [pointValue, setPointValue] = useState('1')
  const [earnSpendUnit, setEarnSpendUnit] = useState('100')
  const [earnPointsPerUnit, setEarnPointsPerUnit] = useState('1')
  const [ticketCost, setTicketCost] = useState('1')
  const [dailyLimitPoints, setDailyLimitPoints] = useState('')
  const [dailyMaxTxns, setDailyMaxTxns] = useState('')

  // Member lookup
  const [memberKeyInput, setMemberKeyInput] = useState('')
  const [memberSummary, setMemberSummary] = useState<MemberLoyaltySummary | null>(null)
  const [memberLoading, setMemberLoading] = useState(false)

  // Record interaction
  const [interactionType, setInteractionType] = useState('checkin')
  const [interactionPoints, setInteractionPoints] = useState('10')
  const [interactionReference, setInteractionReference] = useState('')
  const [interactionDescription, setInteractionDescription] = useState('')

  // Void movement
  const [voidingId, setVoidingId] = useState<string | null>(null)
  const [voidReason, setVoidReason] = useState('')

  const loadCampaigns = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const items = await listCampaigns(clientOptions)
      setCampaigns(items)
      setSelectedCampaignId((prev) =>
        prev && items.some((c) => c.config.id === prev) ? prev : (items[0]?.config.id ?? ''),
      )
    } catch (err) {
      setError(toErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [clientOptions])

  useEffect(() => {
    void loadCampaigns()
  }, [loadCampaigns])

  const loadMember = useCallback(
    async (campaignId: string, key: string) => {
      if (!campaignId || !key.trim()) return
      setMemberLoading(true)
      setError(null)
      try {
        const summary = await getMemberBalance(campaignId, key.trim(), clientOptions)
        setMemberSummary(summary)
      } catch (err) {
        setError(toErrorMessage(err))
      } finally {
        setMemberLoading(false)
      }
    },
    [clientOptions],
  )

  const handleCreateCampaign = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('El nombre de la campaña es obligatorio.')
      return
    }
    setError(null)
    setNotice(null)
    try {
      const created = await createCampaign(
        {
          name: name.trim(),
          status,
          pointValue: Number(pointValue) || 1,
          earnSpendUnit: Number(earnSpendUnit) || 100,
          earnPointsPerUnit: Number.parseInt(earnPointsPerUnit, 10) || 1,
          ticketCost: Number.parseInt(ticketCost, 10) || 1,
          dailyCashierRedeemLimitPoints: parseNullableInt(dailyLimitPoints),
          dailyCashierRedeemMaxTxns: parseNullableInt(dailyMaxTxns),
        },
        clientOptions,
      )
      setCampaigns((prev) => [...prev, created])
      setSelectedCampaignId(created.config.id)
      setName('')
      setDailyLimitPoints('')
      setDailyMaxTxns('')
      setShowCreateForm(false)
      setNotice(`Campaña "${created.config.name}" creada.`)
    } catch (err) {
      setError(toErrorMessage(err))
    }
  }

  const handleMemberSearch = async (event: FormEvent) => {
    event.preventDefault()
    await loadMember(selectedCampaignId, memberKeyInput)
  }

  const handleRecordInteraction = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedCampaignId) {
      setError('Selecciona una campaña primero.')
      return
    }
    if (!memberKeyInput.trim()) {
      setError('Ingresa el memberKey para acreditar puntos.')
      return
    }
    const points = Number.parseInt(interactionPoints, 10)
    if (!Number.isFinite(points) || points <= 0) {
      setError('Los puntos deben ser un número entero mayor a cero.')
      return
    }
    const reference =
      interactionReference.trim() || `int-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setError(null)
    setNotice(null)
    try {
      await recordInteraction(
        selectedCampaignId,
        {
          memberKey: memberKeyInput.trim(),
          interactionType: interactionType.trim() || 'interaction',
          points,
          reference,
          description: interactionDescription.trim() || null,
        },
        clientOptions,
      )
      setInteractionReference('')
      setInteractionDescription('')
      setNotice(`Acreditados ${points} puntos a ${memberKeyInput.trim()}.`)
      await loadMember(selectedCampaignId, memberKeyInput)
    } catch (err) {
      setError(toErrorMessage(err))
    }
  }

  const handleVoidMovement = async (movementId: string) => {
    if (!selectedCampaignId) return
    if (!voidReason.trim()) {
      setError('Debes indicar el motivo de la anulación.')
      return
    }
    setError(null)
    setNotice(null)
    try {
      await voidMovement(
        selectedCampaignId,
        movementId,
        { reason: voidReason.trim() },
        clientOptions,
      )
      setVoidingId(null)
      setVoidReason('')
      setNotice('Movimiento anulado.')
      await loadMember(selectedCampaignId, memberKeyInput)
    } catch (err) {
      setError(toErrorMessage(err))
    }
  }

  const selectedCampaign = campaigns.find((c) => c.config.id === selectedCampaignId) ?? null

  return (
    <section className={`space-y-6 rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-indigo-600" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Campañas de fidelidad</h2>
            <p className="text-xs text-slate-500">
              Configuración de puntos, saldos FIFO, interacciones y anulaciones.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCampaigns()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Nueva campaña
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
        >
          {notice}
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreateCampaign}
          className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700 sm:col-span-2">
            Nombre
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Fidelidad Verano 2026"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
            Estado
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CampaignStatus)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            >
              <option value="draft">Borrador</option>
              <option value="active">Activa</option>
              <option value="paused">Pausada</option>
              <option value="closed">Cerrada</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
            Valor del punto (pointValue)
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={pointValue}
              onChange={(e) => setPointValue(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
            Monto por unidad (earnSpendUnit)
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={earnSpendUnit}
              onChange={(e) => setEarnSpendUnit(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
            Puntos por unidad (earnPointsPerUnit)
            <input
              type="number"
              min="1"
              value={earnPointsPerUnit}
              onChange={(e) => setEarnPointsPerUnit(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
            Costo boleto (ticketCost)
            <input
              type="number"
              min="1"
              value={ticketCost}
              onChange={(e) => setTicketCost(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
            Límite diario pts caja
            <input
              type="number"
              min="1"
              placeholder="Sin límite"
              value={dailyLimitPoints}
              onChange={(e) => setDailyLimitPoints(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-700">
            Máx. txns diarias caja
            <input
              type="number"
              min="1"
              placeholder="Sin límite"
              value={dailyMaxTxns}
              onChange={(e) => setDailyMaxTxns(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
            />
          </label>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Crear campaña
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-white"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Campaign list */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {campaigns.length === 0 ? (
          <p className="col-span-full rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
            No hay campañas registradas. Crea la primera para comenzar.
          </p>
        ) : (
          campaigns.map((item) => {
            const active = item.config.id === selectedCampaignId
            return (
              <button
                key={item.config.id}
                type="button"
                onClick={() => {
                  setSelectedCampaignId(item.config.id)
                  setMemberSummary(null)
                }}
                className={`rounded-lg border p-3 text-left transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {item.config.name}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {STATUS_LABELS[item.config.status]}
                  </span>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-600">
                  <div>Valor pto: {item.config.pointValue}</div>
                  <div>Costo boleto: {item.config.ticketCost}</div>
                  <div>
                    Gana: {item.config.earnPointsPerUnit} / {item.config.earnSpendUnit}
                  </div>
                  <div>
                    Lím. caja: {item.config.dailyCashierRedeemLimitPoints ?? '∞'} /{' '}
                    {item.config.dailyCashierRedeemMaxTxns ?? '∞'}
                  </div>
                </dl>
              </button>
            )
          })
        )}
      </div>

      {/* Member lookup & interaction */}
      {selectedCampaign && (
        <div className="grid gap-4 border-t border-slate-200 pt-4 lg:grid-cols-2">
          <form
            onSubmit={handleMemberSearch}
            className="space-y-3 rounded-lg border border-slate-200 p-4"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Search className="h-4 w-4 text-slate-500" />
              Consultar saldo y movimientos
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={memberKeyInput}
                onChange={(e) => setMemberKeyInput(e.target.value)}
                placeholder="memberKey (ej. cedula o correo)"
                className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <button
                type="submit"
                disabled={memberLoading}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {memberLoading ? 'Buscando...' : 'Consultar'}
              </button>
            </div>
            {memberSummary && (
              <div className="grid grid-cols-3 gap-2 rounded-md bg-slate-50 p-3 text-center">
                <div>
                  <div className="text-[11px] text-slate-500">Saldo</div>
                  <div className="text-lg font-bold text-slate-900">{memberSummary.balance}</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Boletos disp.</div>
                  <div className="text-lg font-bold text-indigo-600">
                    {memberSummary.availableTickets}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Valor pto</div>
                  <div className="text-lg font-bold text-slate-900">{memberSummary.pointValue}</div>
                </div>
              </div>
            )}
          </form>

          <form
            onSubmit={handleRecordInteraction}
            className="space-y-3 rounded-lg border border-slate-200 p-4"
          >
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Acreditar puntos por interacción
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={interactionType}
                onChange={(e) => setInteractionType(e.target.value)}
                placeholder="Tipo (ej. checkin)"
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <input
                type="number"
                min="1"
                value={interactionPoints}
                onChange={(e) => setInteractionPoints(e.target.value)}
                placeholder="Puntos"
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <input
                type="text"
                value={interactionReference}
                onChange={(e) => setInteractionReference(e.target.value)}
                placeholder="Referencia (opcional)"
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <input
                type="text"
                value={interactionDescription}
                onChange={(e) => setInteractionDescription(e.target.value)}
                placeholder="Descripción"
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Acreditar puntos
            </button>
          </form>
        </div>
      )}

      {/* Movements table */}
      {memberSummary && (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-3 py-2">Tipo</th>
                <th className="px-3 py-2">Descripción</th>
                <th className="px-3 py-2">Ref.</th>
                <th className="px-3 py-2 text-right">Puntos</th>
                <th className="px-3 py-2 text-right">Restante</th>
                <th className="px-3 py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {memberSummary.movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                    Sin movimientos para {memberSummary.memberKey}.
                  </td>
                </tr>
              ) : (
                memberSummary.movements.map((mov) => (
                  <tr
                    key={mov.id}
                    className={mov.voidedAt ? 'bg-slate-50 text-slate-400 line-through' : ''}
                  >
                    <td className="px-3 py-2 font-mono text-xs">{mov.kind}</td>
                    <td className="px-3 py-2">{mov.description}</td>
                    <td className="px-3 py-2 font-mono text-xs">{mov.reference ?? '—'}</td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {mov.pointsDelta > 0 ? `+${mov.pointsDelta}` : mov.pointsDelta}
                    </td>
                    <td className="px-3 py-2 text-right">{mov.remaining}</td>
                    <td className="px-3 py-2 text-right">
                      {mov.voidedAt ? (
                        <span className="text-xs">Anulado</span>
                      ) : voidingId === mov.id ? (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="text"
                            value={voidReason}
                            onChange={(e) => setVoidReason(e.target.value)}
                            placeholder="Motivo"
                            className="w-28 rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => void handleVoidMovement(mov.id)}
                            className="rounded bg-rose-600 px-2 py-0.5 text-xs text-white hover:bg-rose-700"
                          >
                            Confirmar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setVoidingId(mov.id)
                            setVoidReason('')
                          }}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Anular
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
