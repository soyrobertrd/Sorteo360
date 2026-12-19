import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pin,
  PinOff,
  RefreshCw,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Switch } from '@/components/ui/Switch'
import { cn } from '@/lib/utils'
import {
  peerMessagesApi,
  type ModerationDecision,
  type PeerMessagesConfig,
  type PeerMessageStatus,
  type PeerMessageVisibilityMode,
  type PeerModerationMessage,
} from './api'

export interface PeerMessagesModerationPanelProps {
  eventId: string
  className?: string
}

const VISIBILITY_MODE_OPTIONS: {
  value: PeerMessageVisibilityMode
  label: string
  description: string
}[] = [
  {
    value: 'moderated_wall',
    label: 'Muro moderado (recomendado)',
    description: 'Los mensajes públicos pasan por aprobación antes de salir en el proyector.',
  },
  {
    value: 'public_wall',
    label: 'Muro abierto',
    description: 'Los mensajes públicos se aprueban automáticamente al enviarse.',
  },
  {
    value: 'private_only',
    label: 'Solo mensajes privados',
    description: 'No hay muro en proyector; cada dedicatoria llega solo al pase del destinatario.',
  },
]

const STATUS_TABS: { value: PeerMessageStatus | 'all'; label: string }[] = [
  { value: 'pending', label: 'Pendientes' },
  { value: 'approved', label: 'Aprobados' },
  { value: 'rejected', label: 'Rechazados' },
  { value: 'all', label: 'Todos' },
]

function statusBadge(status: PeerMessageStatus) {
  switch (status) {
    case 'approved':
      return <Badge variant="emerald">Aprobado</Badge>
    case 'rejected':
      return <Badge variant="rose">Rechazado</Badge>
    default:
      return <Badge variant="amber">Pendiente</Badge>
  }
}

export function PeerMessagesModerationPanel({
  eventId,
  className,
}: PeerMessagesModerationPanelProps) {
  const [config, setConfig] = useState<PeerMessagesConfig | null>(null)
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [savingConfig, setSavingConfig] = useState(false)
  const [configError, setConfigError] = useState<unknown>(null)
  const [configSaved, setConfigSaved] = useState(false)

  const [statusFilter, setStatusFilter] = useState<PeerMessageStatus | 'all'>('pending')
  const [page, setPage] = useState(1)
  const pageSize = 20
  const [messages, setMessages] = useState<PeerModerationMessage[]>([])
  const [total, setTotal] = useState(0)
  const [loadingQueue, setLoadingQueue] = useState(true)
  const [queueError, setQueueError] = useState<unknown>(null)
  const [actingId, setActingId] = useState<string | null>(null)

  const loadConfig = useCallback(async () => {
    setLoadingConfig(true)
    setConfigError(null)
    try {
      const cfg = await peerMessagesApi.getConfig(eventId)
      setConfig(cfg)
    } catch (err) {
      setConfigError(err)
    } finally {
      setLoadingConfig(false)
    }
  }, [eventId])

  const loadQueue = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingQueue(true)
      setQueueError(null)
      try {
        const res = await peerMessagesApi.listModerationMessages(eventId, {
          status: statusFilter,
          page,
          pageSize,
        })
        setMessages(res.items)
        setTotal(res.total)
      } catch (err) {
        setQueueError(err)
      } finally {
        setLoadingQueue(false)
      }
    },
    [eventId, statusFilter, page],
  )

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  useEffect(() => {
    void loadQueue()
  }, [loadQueue])

  // Los pendientes llegan solos: se revisa la bandeja cada 10 s sin que parpadee.
  useEffect(() => {
    if (statusFilter !== 'pending') return
    const timer = setInterval(() => void loadQueue(true), 10_000)
    return () => clearInterval(timer)
  }, [statusFilter, loadQueue])

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault()
    if (!config || savingConfig) return

    setSavingConfig(true)
    setConfigError(null)
    setConfigSaved(false)
    try {
      const updated = await peerMessagesApi.updateConfig(eventId, {
        enabled: config.enabled,
        visibilityMode: config.visibilityMode,
        allowAnonymous: config.allowAnonymous,
        maxMessagesPerSender: Math.min(50, Math.max(1, config.maxMessagesPerSender)),
        cooldownSeconds: Math.min(600, Math.max(0, config.cooldownSeconds)),
        maxLength: Math.min(500, Math.max(40, config.maxLength)),
      })
      setConfig(updated)
      setConfigSaved(true)
    } catch (err) {
      setConfigError(err)
    } finally {
      setSavingConfig(false)
    }
  }

  async function handleModerate(messageId: string, decision: ModerationDecision) {
    if (actingId) return
    setActingId(messageId)
    setQueueError(null)
    try {
      await peerMessagesApi.moderateMessage(eventId, messageId, decision)
      await loadQueue(true)
    } catch (err) {
      setQueueError(err)
    } finally {
      setActingId(null)
    }
  }

  async function handleApproveVisible() {
    if (actingId) return
    setActingId('all')
    setQueueError(null)
    try {
      for (const msg of messages) {
        if (msg.status === 'pending')
          await peerMessagesApi.moderateMessage(eventId, msg.id, 'approve')
      }
      await loadQueue(true)
    } catch (err) {
      setQueueError(err)
    } finally {
      setActingId(null)
    }
  }

  const pendingVisible = messages.filter((m) => m.status === 'pending').length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className={cn('space-y-6', className)}>
      {/* Cola de moderación */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                Cola de moderación
                {statusFilter === 'pending' && total > 0 && (
                  <Badge variant="amber" className="ml-2">
                    {total} por revisar
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                Aprueba, rechaza o fija las dedicatorias que aparecerán en el proyector.
              </CardDescription>
            </div>

            {pendingVisible > 1 && (
              <Button
                type="button"
                size="sm"
                disabled={Boolean(actingId)}
                onClick={() => void handleApproveVisible()}
                className="gap-1 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600"
              >
                <Check size={14} />
                Aprobar los {pendingVisible} visibles
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadQueue()}
              disabled={loadingQueue}
              className="gap-1.5"
            >
              <RefreshCw size={14} className={loadingQueue ? 'animate-spin' : ''} />
              Actualizar
            </Button>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.value)
                  setPage(1)
                }}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-bold transition',
                  statusFilter === tab.value
                    ? 'bg-brand-deep text-white dark:bg-blue-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          {queueError != null && <ErrorNote error={queueError} className="mb-3" />}

          {loadingQueue ? (
            <Spinner label="Cargando cola de moderación…" />
          ) : messages.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {statusFilter === 'pending'
                ? 'Todo al día: no hay mensajes por revisar.'
                : 'No hay mensajes en esta bandeja.'}
            </p>
          ) : (
            <div className="space-y-3">
              {messages.map((msg) => {
                const busy = actingId === msg.id
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      'flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-start',
                      msg.pinned
                        ? 'border-amber-200 bg-amber-50/50 dark:border-amber-900/60 dark:bg-amber-950/20'
                        : 'border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/50',
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {statusBadge(msg.status)}
                        <Badge variant={msg.visibility === 'private' ? 'slate' : 'blue'}>
                          {msg.visibility === 'private' ? 'Privado' : 'Muro'}
                        </Badge>
                        {msg.pinned && (
                          <Badge variant="amber" className="gap-1">
                            <Pin size={10} />
                            Fijado
                          </Badge>
                        )}
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          De: {msg.isAnonymous ? 'Anónimo' : msg.senderName} → Para:{' '}
                          <span className="text-slate-900 dark:text-white">
                            {msg.recipientName}
                          </span>
                          {msg.recipientArea ? ` (${msg.recipientArea})` : ''}
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                        {msg.body}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {msg.status !== 'approved' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleModerate(msg.id, 'approve')}
                          className="gap-1 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600"
                        >
                          <Check size={14} />
                          Aprobar
                        </Button>
                      )}

                      {msg.status !== 'rejected' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void handleModerate(msg.id, 'reject')}
                          className="gap-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <X size={14} />
                          Rechazar
                        </Button>
                      )}

                      {msg.status === 'approved' && msg.visibility === 'public' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void handleModerate(msg.id, msg.pinned ? 'unpin' : 'pin')}
                          className="gap-1"
                        >
                          {msg.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                          {msg.pinned ? 'Desfijar' : 'Fijar'}
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}

              {total > pageSize && (
                <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                  <span>
                    Página {page} de {totalPages} ({total} mensajes)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft size={14} />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      <ChevronRight size={14} />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      {/* Configuración del evento */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand dark:bg-blue-950 dark:text-blue-300">
              <ShieldCheck size={18} />
            </span>
            <div>
              <CardTitle className="text-lg">Mensajes entre compañeros</CardTitle>
              <CardDescription>
                Configura si los asistentes pueden enviarse dedicatorias y cómo se moderan en el
                proyector.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loadingConfig ? (
            <Spinner label="Cargando configuración…" />
          ) : configError != null && !config ? (
            <ErrorNote error={configError} />
          ) : config ? (
            <form onSubmit={handleSaveConfig} className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Switch
                  checked={config.enabled}
                  onChange={(enabled) => {
                    setConfig({ ...config, enabled })
                    setConfigSaved(false)
                  }}
                  label="Habilitar módulo en este evento"
                  description="Permite enviar y consultar dedicatorias desde el pase"
                />

                <Switch
                  checked={config.allowAnonymous}
                  onChange={(allowAnonymous) => {
                    setConfig({ ...config, allowAnonymous })
                    setConfigSaved(false)
                  }}
                  label="Permitir envíos anónimos"
                  description="El remitente puede ocultar su nombre al destinatario"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Modo de visibilidad
                </span>
                <div className="grid gap-2.5 md:grid-cols-3">
                  {VISIBILITY_MODE_OPTIONS.map((opt) => {
                    const active = config.visibilityMode === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setConfig({ ...config, visibilityMode: opt.value })
                          setConfigSaved(false)
                        }}
                        className={cn(
                          'rounded-xl border p-3 text-left transition',
                          active
                            ? 'border-brand bg-brand/5 ring-1 ring-brand/30 dark:border-blue-500 dark:bg-blue-950/40'
                            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900',
                        )}
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {opt.label}
                        </p>
                        <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                          {opt.description}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>

              <details className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <summary className="cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300">
                  Límites por asistente ({config.maxMessagesPerSender} mensajes,{' '}
                  {config.cooldownSeconds} s entre envíos, {config.maxLength} caracteres)
                </summary>
                <div className="mt-3 grid gap-4 sm:grid-cols-3">
                  <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Máximo por asistente (1–50)</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={config.maxMessagesPerSender}
                      onChange={(e) => {
                        setConfig({
                          ...config,
                          maxMessagesPerSender: Number(e.target.value) || 1,
                        })
                        setConfigSaved(false)
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>

                  <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Enfriamiento en segundos (0–600)</span>
                    <input
                      type="number"
                      min={0}
                      max={600}
                      value={config.cooldownSeconds}
                      onChange={(e) => {
                        setConfig({
                          ...config,
                          cooldownSeconds: Number(e.target.value) || 0,
                        })
                        setConfigSaved(false)
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>

                  <label className="space-y-1 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <span>Longitud máxima (40–500)</span>
                    <input
                      type="number"
                      min={40}
                      max={500}
                      value={config.maxLength}
                      onChange={(e) => {
                        setConfig({
                          ...config,
                          maxLength: Number(e.target.value) || 40,
                        })
                        setConfigSaved(false)
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>
                </div>
              </details>

              {configError != null && <ErrorNote error={configError} />}

              <div className="flex flex-wrap items-center justify-between gap-3">
                {configSaved ? (
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Configuración guardada correctamente.
                  </span>
                ) : (
                  <span />
                )}

                <Button type="submit" disabled={savingConfig} className="gap-2">
                  <Save size={15} />
                  {savingConfig ? 'Guardando…' : 'Guardar configuración'}
                </Button>
              </div>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
