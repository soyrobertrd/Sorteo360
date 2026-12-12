import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ExternalLink, Play, Plus, Smartphone, Trash2, BarChart3 } from 'lucide-react'
import type {
  EligibleParticipantResponse,
  PrizeWheel,
  PrizeWheelCategory,
  PrizeWheelParticipationMode,
  PrizeWheelSegmentInput,
  SavePrizeWheelRequest,
} from '@/api/types'
import { RuletaAnimacion } from '@/features/sorteo/components/RuletaAnimacion'
import {
  CATEGORY_LABELS,
  PARTICIPATION_MODE_LABELS,
  categoryCanvasColor,
  useCreatePrizeWheel,
  useEventPrizeWheels,
  useTogglePrizeWheelOpen,
  useUpdatePrizeWheel,
} from './hooks'

const DEFAULT_SEGMENTS: PrizeWheelSegmentInput[] = [
  { label: 'Smart TV 55"', category: 'strong', initialStock: 2, remainingStock: 2 },
  { label: 'Sombrilla', category: 'promo', initialStock: 20, remainingStock: 20 },
  { label: 'Otro intento', category: 'retry', initialStock: 0, remainingStock: 0 },
  { label: 'Termo', category: 'promo', initialStock: 15, remainingStock: 15 },
  { label: 'Sin premio', category: 'none', initialStock: 0, remainingStock: 0 },
  { label: 'Bulto', category: 'promo', initialStock: 10, remainingStock: 10 },
]

/** ISO a valor de <input type="datetime-local"> (hora local del navegador). */
function toLocalInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromLocalInput(value: string): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

const MODE_DESCRIPTIONS: Record<PrizeWheelParticipationMode, string> = {
  guest_list: 'Escanea gafete o escribe ID o correo del padrón.',
  checked_in: 'Solo asistentes que ya tienen check-in en el evento.',
  public_registration: 'El visitante se registra en su teléfono y muestra su QR.',
  public_queue: 'Público en fila sin registro; el personal controla cada turno.',
}

const CATEGORY_DOT_CLASSES: Record<PrizeWheelCategory, string> = {
  strong: 'bg-amber-600',
  promo: 'bg-brand',
  retry: 'bg-sky-600',
  none: 'bg-slate-600',
}

export function RuletaConfigPage() {
  const { eventId = '' } = useParams()
  const { data: wheels = [], isLoading } = useEventPrizeWheels(eventId)
  // null = la primera; 'new' = formulario de una ruleta nueva.
  const [selected, setSelected] = useState<string | null>(null)
  const activeWheel =
    selected === 'new' ? null : (wheels.find((w) => w.id === selected) ?? wheels[0] ?? null)

  if (isLoading) {
    return <div className="p-6 text-sm text-slate-500">Cargando configuración de ruleta...</div>
  }

  return (
    <>
      {wheels.length > 0 && (
        <div className="max-w-6xl mx-auto px-6 pt-6 flex flex-wrap items-center gap-2">
          {wheels.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setSelected(w.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${
                activeWheel?.id === w.id
                  ? 'border-brand bg-brand/5 text-slate-900'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {w.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelected('new')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium border ${
              activeWheel === null
                ? 'border-brand bg-brand/5 text-slate-900'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva ruleta
          </button>
        </div>
      )}
      <RuletaConfigForm
        key={activeWheel?.id ?? 'new'}
        eventId={eventId}
        activeWheel={activeWheel}
        onCreated={(w) => setSelected(w.id)}
      />
    </>
  )
}

function RuletaConfigForm({
  eventId,
  activeWheel,
  onCreated,
}: {
  eventId: string
  activeWheel: PrizeWheel | null
  onCreated: (wheel: PrizeWheel) => void
}) {
  const createMutation = useCreatePrizeWheel(eventId)
  const updateMutation = useUpdatePrizeWheel(activeWheel?.id ?? '', eventId)
  const toggleOpen = useTogglePrizeWheelOpen(activeWheel?.id ?? '', eventId)

  const [name, setName] = useState(activeWheel?.name ?? 'Ruleta Stand Principal')
  const [mode, setMode] = useState<PrizeWheelParticipationMode>(
    activeWheel?.participationMode ?? 'public_queue',
  )
  const [maxAttempts, setMaxAttempts] = useState(activeWheel?.maxAttemptsPerPerson ?? 1)
  const [quotaStrong, setQuotaStrong] = useState(activeWheel?.quotaStrong ?? 1)
  const [quotaPromo, setQuotaPromo] = useState(activeWheel?.quotaPromo ?? 10)
  const [quotaRetry, setQuotaRetry] = useState(activeWheel?.quotaRetry ?? 5)
  const [quotaNone, setQuotaNone] = useState(activeWheel?.quotaNone ?? 15)
  const [termsText, setTermsText] = useState(activeWheel?.termsText ?? '')
  const [segments, setSegments] = useState<PrizeWheelSegmentInput[]>(
    activeWheel?.segments.map((s) => ({
      id: s.id,
      label: s.label,
      category: s.category,
      initialStock: s.initialStock,
      remainingStock: s.remainingStock,
      color: s.color,
      availableFrom: s.availableFrom ?? null,
      availableTo: s.availableTo ?? null,
    })) ?? DEFAULT_SEGMENTS,
  )

  const [previewRunning, setPreviewRunning] = useState(false)
  const [previewWinner, setPreviewWinner] = useState<EligibleParticipantResponse | null>(null)

  const previewItems = useMemo<EligibleParticipantResponse[]>(
    () =>
      segments.map((s, idx) => ({
        attendeeId: s.id ?? `preview-${idx}`,
        displayName: s.label || `Casilla ${idx + 1}`,
        company: CATEGORY_LABELS[s.category],
        department: null,
        location: null,
        employeeCode: null,
        ticketNumber: null,
        tickets: 1,
      })),
    [segments],
  )

  const previewColors = useMemo(
    () => segments.map((s) => categoryCanvasColor(s.category)),
    [segments],
  )

  const totalBatch = quotaStrong + quotaPromo + quotaRetry + quotaNone

  const strongStockTotal = segments
    .filter((s) => s.category === 'strong')
    .reduce((acc, s) => acc + (s.remainingStock ?? s.initialStock), 0)
  const promoStockTotal = segments
    .filter((s) => s.category === 'promo')
    .reduce((acc, s) => acc + (s.remainingStock ?? s.initialStock), 0)

  const estimatedBatches = useMemo(() => {
    const limits: number[] = []
    if (quotaStrong > 0) limits.push(Math.floor(strongStockTotal / quotaStrong))
    if (quotaPromo > 0) limits.push(Math.floor(promoStockTotal / quotaPromo))
    if (limits.length === 0) return null
    return Math.min(...limits)
  }, [quotaStrong, quotaPromo, strongStockTotal, promoStockTotal])

  const segmentProbability = (seg: PrizeWheelSegmentInput): string => {
    if (totalBatch <= 0) return '0%'
    const catQuota =
      seg.category === 'strong'
        ? quotaStrong
        : seg.category === 'promo'
          ? quotaPromo
          : seg.category === 'retry'
            ? quotaRetry
            : quotaNone
    if (catQuota <= 0) return '0%'
    const catProb = catQuota / totalBatch
    if (seg.category === 'strong' || seg.category === 'promo') {
      const catStock = segments
        .filter((x) => x.category === seg.category)
        .reduce((a, x) => a + x.initialStock, 0)
      if (catStock <= 0) return '0%'
      return `${(catProb * (seg.initialStock / catStock) * 100).toFixed(1)}%`
    }
    const catCount = segments.filter((x) => x.category === seg.category).length
    return `${((catProb / Math.max(1, catCount)) * 100).toFixed(1)}%`
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const payload: SavePrizeWheelRequest = {
      name,
      participationMode: mode,
      maxAttemptsPerPerson: maxAttempts,
      quotaStrong,
      quotaPromo,
      quotaRetry,
      quotaNone,
      segments,
      termsText: termsText.trim() || null,
    }
    try {
      if (activeWheel) {
        await updateMutation.mutateAsync(payload)
        toast.success('Configuración de la ruleta guardada.')
      } else {
        const created = await createMutation.mutateAsync(payload)
        toast.success('Ruleta creada correctamente.')
        onCreated(created)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo guardar la ruleta.')
    }
  }

  const handlePreviewSpin = () => {
    if (previewRunning || previewItems.length === 0) return
    const randomIdx = Math.floor(Math.random() * previewItems.length)
    setPreviewWinner(previewItems[randomIdx])
    setPreviewRunning(true)
  }

  const addSegment = () => {
    setSegments((prev) => [
      ...prev,
      { label: 'Nuevo premio', category: 'promo', initialStock: 10, remainingStock: 10 },
    ])
  }

  const removeSegment = (idx: number) => {
    setSegments((prev) => prev.filter((_, i) => i !== idx))
  }

  const updateSegment = (idx: number, patch: Partial<PrizeWheelSegmentInput>) => {
    setSegments((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)))
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Ruleta de premios en stand</h1>
          <p className="text-sm text-slate-600">
            Configura las casillas, existencias y dosificación por tanda antes de abrir el stand.
          </p>
        </div>

        {activeWheel && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                toggleOpen.mutate(!activeWheel.isOpen, {
                  onSuccess: (w) =>
                    toast.success(w.isOpen ? 'Stand abierto para giros.' : 'Stand cerrado.'),
                  onError: (err) =>
                    toast.error(
                      err instanceof Error ? err.message : 'No se pudo cambiar el estado.',
                    ),
                })
              }
              className={`px-3 py-2 rounded-lg text-sm font-medium border transition ${
                activeWheel.isOpen
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-slate-100 text-slate-700 border-slate-300'
              }`}
            >
              {activeWheel.isOpen ? 'Stand abierto (cerrar)' : 'Stand cerrado (abrir)'}
            </button>
            <Link
              to={`/ruleta/${activeWheel.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-brand text-white hover:opacity-95"
            >
              <ExternalLink className="w-4 h-4" />
              Abrir stand
            </Link>
            <Link
              to={`/ruleta/${activeWheel.id}/control`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <Smartphone className="w-4 h-4" />
              Control móvil
            </Link>
            <Link
              to={`/eventos/${eventId}/ruleta/${activeWheel.id}/seguimiento`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <BarChart3 className="w-4 h-4" />
              Seguimiento
            </Link>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Datos generales</h2>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Nombre de la ruleta
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-700 mb-2">
                Quién puede girar
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(Object.keys(PARTICIPATION_MODE_LABELS) as PrizeWheelParticipationMode[]).map(
                  (k) => {
                    const selected = mode === k
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setMode(k)}
                        className={`text-left rounded-xl border p-3 transition ${
                          selected
                            ? 'border-brand bg-brand/5 ring-1 ring-brand'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <p className="text-sm font-semibold text-slate-900">
                          {PARTICIPATION_MODE_LABELS[k]}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{MODE_DESCRIPTIONS[k]}</p>
                      </button>
                    )
                  },
                )}
              </div>
            </div>

            {mode !== 'public_queue' && (
              <div className="max-w-xs">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Intentos por persona
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Math.max(1, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Caer en «Otro intento» no consume este cupo.
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Dosificación por tanda</h2>
              <span className="text-xs font-medium text-slate-600">
                Premios fuertes: {strongStockTotal} · Promocionales: {promoStockTotal}
                {' · '}Total por tanda: {totalBatch} giros
                {estimatedBatches !== null &&
                  ` · El inventario alcanza para ${estimatedBatches} ${
                    estimatedBatches === 1 ? 'tanda' : 'tandas'
                  }`}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Premio fuerte
                </label>
                <input
                  type="number"
                  min={0}
                  value={quotaStrong}
                  onChange={(e) => setQuotaStrong(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Promocional</label>
                <input
                  type="number"
                  min={0}
                  value={quotaPromo}
                  onChange={(e) => setQuotaPromo(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Otro intento
                </label>
                <input
                  type="number"
                  min={0}
                  value={quotaRetry}
                  onChange={(e) => setQuotaRetry(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Sin premio</label>
                <input
                  type="number"
                  min={0}
                  value={quotaNone}
                  onChange={(e) => setQuotaNone(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Casillas e inventario</h2>
              <button
                type="button"
                onClick={addSegment}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar casilla
              </button>
            </div>
            <div className="space-y-2">
              {segments.map((seg, idx) => (
                <div
                  key={seg.id ?? idx}
                  className="grid grid-cols-12 gap-2 items-center border border-slate-100 rounded-lg p-2"
                >
                  <div className="col-span-4 flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${CATEGORY_DOT_CLASSES[seg.category]}`}
                    />
                    <input
                      type="text"
                      value={seg.label}
                      onChange={(e) => updateSegment(idx, { label: e.target.value })}
                      placeholder="Etiqueta de casilla"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <select
                    value={seg.category}
                    onChange={(e) =>
                      updateSegment(idx, { category: e.target.value as PrizeWheelCategory })
                    }
                    className="col-span-3 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  >
                    {(Object.keys(CATEGORY_LABELS) as PrizeWheelCategory[]).map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    disabled={seg.category === 'retry' || seg.category === 'none'}
                    value={seg.initialStock}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value))
                      updateSegment(idx, { initialStock: val })
                    }}
                    className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100"
                    title="Existencias totales"
                  />
                  <span className="col-span-2 text-xs font-medium text-slate-500 text-right tabular-nums">
                    {segmentProbability(seg)}
                  </span>
                  {(seg.category === 'strong' || seg.category === 'promo') && (
                    <div className="col-span-12 flex flex-wrap items-center gap-x-4 gap-y-1 pl-4 text-xs text-slate-600">
                      <span className="font-medium">Franja en que puede salir:</span>
                      <label className="inline-flex items-center gap-1.5">
                        Desde
                        <input
                          type="datetime-local"
                          value={toLocalInput(seg.availableFrom)}
                          onChange={(e) =>
                            updateSegment(idx, { availableFrom: fromLocalInput(e.target.value) })
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        Hasta
                        <input
                          type="datetime-local"
                          value={toLocalInput(seg.availableTo)}
                          onChange={(e) =>
                            updateSegment(idx, { availableTo: fromLocalInput(e.target.value) })
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        />
                      </label>
                      {!seg.availableFrom && !seg.availableTo && (
                        <span className="text-slate-400">
                          Sin franja: sale en cualquier momento.
                        </span>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeSegment(idx)}
                    disabled={segments.length <= 2}
                    className="col-span-1 p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                    title="Quitar casilla"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Bases de participación</h2>
            <label htmlFor="ruleta-bases" className="block text-xs text-slate-500">
              Se muestran en el registro público. Si lo dejas vacío se usa el texto estándar.
            </label>
            <textarea
              id="ruleta-bases"
              rows={4}
              maxLength={2000}
              value={termsText}
              onChange={(e) => setTermsText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-brand text-white hover:opacity-95 disabled:opacity-50"
            >
              {activeWheel ? 'Guardar cambios' : 'Crear ruleta'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-5">
          <div className="bg-slate-950 rounded-xl border border-slate-800 p-5 flex flex-col items-center space-y-4">
            <div className="w-full flex items-center justify-between text-white">
              <span className="text-sm font-medium">Vista previa</span>
              <button
                type="button"
                onClick={handlePreviewSpin}
                disabled={previewRunning}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-accent text-slate-950 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                Probar giro
              </button>
            </div>
            <RuletaAnimacion
              participantes={previewItems}
              winner={previewWinner}
              running={previewRunning}
              onComplete={() => setPreviewRunning(false)}
              duracionSec={3}
              sizePx={360}
              sliceColors={previewColors}
            />
            <p className="text-xs text-slate-400 text-center">
              La vista previa no registra giros ni descuenta existencias.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
