import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertTriangle, Check, Download, ExternalLink, FileText, Plus } from 'lucide-react'
import { api } from '@/api'
import {
  CATEGORY_LABELS,
  useDeliverPrizeWheelSpin,
  usePrizeWheel,
  usePrizeWheelSpins,
  useTogglePrizeWheelOpen,
  useUpdatePrizeWheel,
} from './hooks'
import { useEvento } from '@/features/eventos/hooks'
import type { PrizeWheel, PrizeWheelSegment } from '@/api/types'

/** Poco inventario: queda el 20 % o menos de lo cargado (mínimo una unidad). */
function isLowStock(seg: PrizeWheelSegment): boolean {
  return (
    seg.initialStock > 0 && seg.remainingStock <= Math.max(1, Math.ceil(seg.initialStock * 0.2))
  )
}

function withMoreStock(wheel: PrizeWheel, segmentId: string, extra: number) {
  return {
    name: wheel.name,
    participationMode: wheel.participationMode,
    maxAttemptsPerPerson: wheel.maxAttemptsPerPerson,
    quotaStrong: wheel.quotaStrong,
    quotaPromo: wheel.quotaPromo,
    quotaRetry: wheel.quotaRetry,
    quotaNone: wheel.quotaNone,
    termsText: wheel.termsText ?? null,
    segments: wheel.segments.map((s) => ({
      id: s.id,
      label: s.label,
      category: s.category,
      color: s.color,
      availableFrom: s.availableFrom ?? null,
      availableTo: s.availableTo ?? null,
      initialStock: s.id === segmentId ? s.initialStock + extra : s.initialStock,
      remainingStock: s.remainingStock,
    })),
  }
}

export function RuletaSeguimientoPage() {
  const { eventId = '', wheelId = '' } = useParams()
  const { data: wheel, isLoading: loadingWheel } = usePrizeWheel(wheelId)
  const { data: spins = [], isLoading: loadingSpins } = usePrizeWheelSpins(wheelId)
  const deliverMutation = useDeliverPrizeWheelSpin(wheelId)
  const toggleOpen = useTogglePrizeWheelOpen(wheelId, eventId)
  const updateWheel = useUpdatePrizeWheel(wheelId, eventId)
  const { data: evento } = useEvento(eventId)
  const [addQty, setAddQty] = useState<Record<string, string>>({})
  const [codeInput, setCodeInput] = useState('')

  const handleAddStock = (wheel: PrizeWheel, segmentId: string) => {
    const extra = Math.floor(Number(addQty[segmentId]))
    if (!Number.isFinite(extra) || extra < 1) {
      toast.error('Escribe cuántas unidades agregar (1 o más).')
      return
    }
    updateWheel.mutate(withMoreStock(wheel, segmentId, extra), {
      onSuccess: () => {
        setAddQty((q) => ({ ...q, [segmentId]: '' }))
        toast.success('Unidades agregadas al inventario.')
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : 'No se pudo agregar.'),
    })
  }

  const handleDeliverByCode = () => {
    const code = codeInput.trim().toUpperCase()
    if (!code) return
    const spin = spins.find((s) => s.claimCode?.toUpperCase() === code)
    if (!spin) {
      toast.error('No hay ningún premio con ese código de canje.')
      return
    }
    if (spin.delivered) {
      toast.error('Ese premio ya fue entregado.')
      return
    }
    deliverMutation.mutate(spin.id, {
      onSuccess: () => {
        setCodeInput('')
        toast.success(`Entregado: ${spin.segmentLabel}.`)
      },
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : 'No se pudo marcar como entregado.'),
    })
  }

  const handleDownloadCsv = async () => {
    try {
      const csv = await api.exportPrizeWheelSpinsCsv(wheelId)
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ruleta-${wheelId}-giros.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo descargar el CSV.')
    }
  }

  if (loadingWheel || !wheel) {
    return <div className="p-6 text-sm text-slate-500">Cargando seguimiento...</div>
  }

  const uniquePeople = new Set(spins.map((s) => s.personKey).filter(Boolean)).size
  const prizeSegments = wheel.segments.filter(
    (s) => s.category === 'strong' || s.category === 'promo',
  )

  const lowStock = prizeSegments.filter(isLowStock)
  const quedan = (c: string) =>
    prizeSegments.filter((s) => s.category === c).reduce((n, s) => n + s.remainingStock, 0)
  const pendingDeliveries = spins.filter(
    (s) => (s.category === 'strong' || s.category === 'promo') && !s.delivered,
  )

  return (
    <>
      <div className="max-w-6xl mx-auto p-6 space-y-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Seguimiento: {wheel.name}</h1>
            <p className="text-sm text-slate-600">
              {wheel.isOpen ? 'Stand abierto' : 'Stand cerrado'} · Tanda actual #
              {wheel.batchProgress.batchNumber}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                toggleOpen.mutate(!wheel.isOpen, {
                  onSuccess: (w) => toast.success(w.isOpen ? 'Stand abierto.' : 'Stand cerrado.'),
                })
              }
              className="px-3 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              {wheel.isOpen ? 'Cerrar stand' : 'Abrir stand'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <FileText className="w-4 h-4" />
              Acta del stand
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadCsv()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" />
              Descargar CSV
            </button>
            <Link
              to={`/ruleta/${wheel.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-brand text-white hover:opacity-95"
            >
              <ExternalLink className="w-4 h-4" />
              Abrir stand
            </Link>
            {eventId && (
              <Link
                to={`/eventos/${eventId}/ruleta`}
                className="px-3 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Configuración
              </Link>
            )}
          </div>
        </div>

        {/* Indicadores KPI (Maqueta 08) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Giros totales</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{wheel.totalSpins}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Personas</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {wheel.totalRegisteredPlayers || uniquePeople}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">Premios entregados</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{wheel.totalDelivered}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">
              Tanda #{wheel.batchProgress.batchNumber}
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {wheel.batchProgress.totalUsed} / {wheel.batchProgress.totalQuota}
            </p>
          </div>
        </div>

        {lowStock.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <p>
              <span className="font-semibold">Poco inventario: </span>
              {lowStock
                .map(
                  (s) =>
                    `${s.label} (${s.remainingStock} ${s.remainingStock === 1 ? 'queda' : 'quedan'})`,
                )
                .join(', ')}
              . Agrega unidades abajo si hay más en el stand.
            </p>
          </div>
        )}

        {/* Inventario con barra de progreso: salieron / quedan (Maqueta 08) */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Inventario de premios</h2>
            <p className="text-xs text-slate-600">
              Quedan {quedan('strong')} premios fuertes y {quedan('promo')} promocionales
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {prizeSegments.map((seg) => {
              const out = Math.max(0, seg.initialStock - seg.remainingStock)
              const pct = seg.initialStock > 0 ? Math.round((out / seg.initialStock) * 100) : 0
              return (
                <div key={seg.id} className="px-5 py-3 flex items-center gap-4">
                  <div className="w-48 shrink-0">
                    <p className="text-sm font-medium text-slate-900">{seg.label}</p>
                    <p className="text-xs text-slate-500">{CATEGORY_LABELS[seg.category]}</p>
                  </div>
                  <div className="flex-1">
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-brand rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 tabular-nums shrink-0 text-right">
                    <span className="font-semibold text-slate-900">Salieron {out}</span> · Quedan{' '}
                    <span className={isLowStock(seg) ? 'font-semibold text-amber-700' : ''}>
                      {seg.remainingStock}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min={1}
                      aria-label={`Unidades a agregar de ${seg.label}`}
                      value={addQty[seg.id] ?? ''}
                      onChange={(e) => setAddQty((q) => ({ ...q, [seg.id]: e.target.value }))}
                      className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      disabled={updateWheel.isPending}
                      onClick={() => handleAddStock(wheel, seg.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Plus className="w-3 h-3" />
                      Agregar
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Tabla de giros y entrega */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Historial de giros y entregas</h2>
            <span className="text-xs text-slate-500">{spins.length} registros</span>
          </div>
          <form
            className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              handleDeliverByCode()
            }}
          >
            <label htmlFor="codigo-canje" className="text-xs font-medium text-slate-600">
              Entregar por código de canje
            </label>
            <input
              id="codigo-canje"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="TV-4821"
              className="w-40 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono uppercase"
            />
            <button
              type="submit"
              disabled={deliverMutation.isPending}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand text-white hover:opacity-95 disabled:opacity-50"
            >
              Entregar
            </button>
          </form>

          {loadingSpins ? (
            <div className="p-6 text-sm text-slate-500">Cargando giros...</div>
          ) : spins.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">Todavía no hay giros registrados.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Tanda</th>
                    <th className="px-4 py-3">Resultado</th>
                    <th className="px-4 py-3">Persona</th>
                    <th className="px-4 py-3">Código</th>
                    <th className="px-4 py-3 text-right">Entrega</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {spins.map((spin) => {
                    const isPrize = spin.category === 'strong' || spin.category === 'promo'
                    return (
                      <tr key={spin.id}>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {new Date(spin.spunAt).toLocaleString('es-DO')}
                        </td>
                        <td className="px-4 py-3 text-slate-600">#{spin.batchNumber}</td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-slate-900">{spin.segmentLabel}</span>
                          <span className="ml-2 text-xs text-slate-500">
                            ({CATEGORY_LABELS[spin.category]})
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {spin.personName ?? 'Fila pública'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {spin.claimCode ?? ''}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!isPrize ? (
                            <span className="text-xs text-slate-400">No aplica</span>
                          ) : spin.delivered ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <Check className="w-3.5 h-3.5" />
                              Entregado
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={deliverMutation.isPending}
                              onClick={() =>
                                deliverMutation.mutate(spin.id, {
                                  onSuccess: () => toast.success('Premio marcado como entregado.'),
                                  onError: (err) =>
                                    toast.error(
                                      err instanceof Error
                                        ? err.message
                                        : 'No se pudo marcar como entregado.',
                                    ),
                                })
                              }
                              className="px-3 py-1 rounded-lg text-xs font-semibold bg-brand text-white hover:opacity-95 disabled:opacity-50"
                            >
                              Entregar
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Acta del stand: solo se ve al imprimir. */}
      <section
        className="hidden print:block p-8 text-sm text-black space-y-5"
        aria-label="Acta del stand"
      >
        <header className="border-b border-black pb-3">
          <h1 className="text-2xl font-bold">Acta del stand de ruleta</h1>
          <p>
            {evento?.name ? `${evento.name} · ` : ''}
            {wheel.name}
          </p>
          <p>
            Emitida el {new Date().toLocaleString('es-DO')} · Estado:{' '}
            {wheel.isOpen ? 'abierto' : 'cerrado'}
          </p>
        </header>

        <div className="grid grid-cols-4 gap-3">
          <p>
            Giros: <b>{wheel.totalSpins}</b>
          </p>
          <p>
            Personas: <b>{wheel.totalRegisteredPlayers || uniquePeople}</b>
          </p>
          <p>
            Premios entregados: <b>{wheel.totalDelivered}</b>
          </p>
          <p>
            Por entregar: <b>{pendingDeliveries.length}</b>
          </p>
        </div>

        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-1">Premio</th>
              <th>Categoría</th>
              <th className="text-right">Cargados</th>
              <th className="text-right">Salieron</th>
              <th className="text-right">Quedan</th>
            </tr>
          </thead>
          <tbody>
            {prizeSegments.map((seg) => (
              <tr key={seg.id} className="border-b border-slate-300">
                <td className="py-1">{seg.label}</td>
                <td>{CATEGORY_LABELS[seg.category]}</td>
                <td className="text-right">{seg.initialStock}</td>
                <td className="text-right">{Math.max(0, seg.initialStock - seg.remainingStock)}</td>
                <td className="text-right">{seg.remainingStock}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div>
          <p className="font-semibold">Giros por resultado</p>
          <p>
            {(['strong', 'promo', 'retry', 'none'] as const)
              .map((c) => `${CATEGORY_LABELS[c]}: ${spins.filter((x) => x.category === c).length}`)
              .join(' · ')}
          </p>
        </div>

        {pendingDeliveries.length > 0 && (
          <div>
            <p className="font-semibold">Premios pendientes de entrega</p>
            <ul className="list-disc pl-5">
              {pendingDeliveries.map((sp) => (
                <li key={sp.id}>
                  {sp.segmentLabel} · {sp.personName ?? 'Fila pública'} · {sp.claimCode ?? ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-2 gap-10 pt-16">
          <p className="border-t border-black pt-1">Responsable del stand</p>
          <p className="border-t border-black pt-1">Revisó</p>
        </div>
      </section>
    </>
  )
}
