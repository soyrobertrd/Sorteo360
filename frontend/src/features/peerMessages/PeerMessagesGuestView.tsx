import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Lock,
  MessageSquareHeart,
  Pin,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/Badge'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Switch } from '@/components/ui/Switch'
import { cn } from '@/lib/utils'
import {
  peerMessagesApi,
  type PeerInboxMessage,
  type PeerMessageVisibility,
  type PeerMessageVisibilityMode,
  type PeerRecipientOption,
  type PeerWallMessage,
} from './api'

export interface PeerMessagesGuestViewProps {
  eventId: string
  participantCode: string
  allowAnonymous?: boolean
  visibilityMode?: PeerMessageVisibilityMode
  maxLength?: number
  /** El envío cierra 4 h después del evento; leer sigue abierto. */
  closed?: boolean
  className?: string
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })
}

export function PeerMessagesGuestView({
  eventId,
  participantCode,
  allowAnonymous = true,
  visibilityMode = 'moderated_wall',
  maxLength = 280,
  closed = false,
  className,
}: PeerMessagesGuestViewProps) {
  const allowsWall = visibilityMode !== 'private_only'

  // Estado del formulario de envío
  const [peerQuery, setPeerQuery] = useState('')
  const [peerResults, setPeerResults] = useState<PeerRecipientOption[]>([])
  const [searchingPeers, setSearchingPeers] = useState(false)
  const [selectedPeer, setSelectedPeer] = useState<PeerRecipientOption | null>(null)

  const [body, setBody] = useState('')
  const [visibility, setVisibility] = useState<PeerMessageVisibility>(
    allowsWall ? 'public' : 'private',
  )
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<unknown>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)

  // Estado de bandejas (para ti / muro)
  const [activeTab, setActiveTab] = useState<'inbox' | 'wall'>('inbox')
  const [inbox, setInbox] = useState<PeerInboxMessage[]>([])
  const [reporting, setReporting] = useState<PeerInboxMessage | null>(null)
  const [wall, setWall] = useState<PeerWallMessage[]>([])
  const [loadingFeed, setLoadingFeed] = useState(true)
  const [feedError, setFeedError] = useState<unknown>(null)

  useEffect(() => {
    if (!allowsWall && visibility === 'public') {
      setVisibility('private')
    }
    if (!allowsWall && activeTab === 'wall') {
      setActiveTab('inbox')
    }
  }, [allowsWall, visibility, activeTab])

  const loadFeeds = useCallback(async () => {
    setLoadingFeed(true)
    setFeedError(null)
    try {
      const [inboxData, wallData] = await Promise.all([
        peerMessagesApi.getInbox(eventId, participantCode),
        allowsWall ? peerMessagesApi.getPublicWall(eventId, participantCode) : Promise.resolve([]),
      ])
      setInbox(inboxData)
      setWall(wallData)
    } catch (err) {
      setFeedError(err)
    } finally {
      setLoadingFeed(false)
    }
  }, [eventId, participantCode, allowsWall])

  useEffect(() => {
    void loadFeeds()
  }, [loadFeeds])

  // Búsqueda de compañeros con debounce suave
  useEffect(() => {
    const trimmed = peerQuery.trim()
    if (selectedPeer || trimmed.length < 3) {
      setPeerResults([])
      setSearchingPeers(false)
      return
    }
    let cancelled = false
    setSearchingPeers(true)
    const timer = setTimeout(() => {
      peerMessagesApi
        .searchPeers(eventId, participantCode, trimmed)
        .then((res) => {
          if (!cancelled) setPeerResults(res)
        })
        .catch(() => {
          if (!cancelled) setPeerResults([])
        })
        .finally(() => {
          if (!cancelled) setSearchingPeers(false)
        })
    }, 220)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [eventId, participantCode, peerQuery, selectedPeer])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!selectedPeer || !body.trim() || submitting) return

    setSubmitting(true)
    setSubmitError(null)
    setSubmitSuccess(null)
    try {
      const res = await peerMessagesApi.sendMessage(eventId, participantCode, {
        recipientParticipantId: selectedPeer.id,
        body: body.trim(),
        visibility: allowsWall ? visibility : 'private',
        isAnonymous: allowAnonymous ? isAnonymous : false,
      })

      const note =
        res.visibility === 'private'
          ? `Mensaje privado enviado a ${selectedPeer.fullName}.`
          : res.status === 'pending'
            ? `Mensaje enviado a ${selectedPeer.fullName}. Aparecerá en el muro tras la aprobación del moderador.`
            : `¡Mensaje publicado para ${selectedPeer.fullName}!`

      setSubmitSuccess(note)
      setBody('')
      setSelectedPeer(null)
      setPeerQuery('')
      setIsAnonymous(false)
      await loadFeeds()
    } catch (err) {
      setSubmitError(err)
    } finally {
      setSubmitting(false)
    }
  }

  const remaining = maxLength - body.length
  const canSubmit = Boolean(
    selectedPeer && body.trim().length > 0 && body.length <= maxLength && !submitting,
  )

  return (
    <div className={cn('flex flex-col gap-6', className)}>
      {/* Formulario de envío */}
      {closed ? (
        <Card>
          <CardContent className="py-6 text-center text-sm text-slate-600 dark:text-slate-300">
            La fiesta terminó y el envío de mensajes ya cerró. Aún puedes leer los que te dejaron.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand dark:bg-blue-950 dark:text-blue-300">
                <MessageSquareHeart size={18} />
              </span>
              <div>
                <CardTitle className="text-lg">Dejar mensaje a un compañero</CardTitle>
                <CardDescription>
                  Envía una dedicatoria o agradecimiento a alguien del equipo en la fiesta.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Buscador de compañero */}
              <div className="space-y-1.5">
                <label
                  htmlFor="peer-search-input"
                  className="block text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                >
                  ¿Para quién es el mensaje?
                </label>

                {selectedPeer ? (
                  <div className="flex items-center justify-between rounded-xl border border-brand/30 bg-brand/5 px-3 py-2 dark:border-blue-500/40 dark:bg-blue-950/30">
                    <div className="flex items-center gap-2">
                      <UserCheck size={16} className="text-brand dark:text-blue-400" />
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {selectedPeer.fullName}
                        </p>
                        {selectedPeer.area && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {selectedPeer.area}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPeer(null)
                        setPeerQuery('')
                      }}
                      aria-label="Cambiar compañero"
                      className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search
                      size={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="peer-search-input"
                      type="text"
                      value={peerQuery}
                      onChange={(e) => setPeerQuery(e.target.value)}
                      placeholder="Escribe al menos 3 letras de su nombre o área…"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    {(searchingPeers || peerResults.length > 0 || peerQuery.trim().length >= 3) && (
                      <div className="mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                        {searchingPeers ? (
                          <p className="px-3 py-2.5 text-xs text-slate-500">Buscando compañeros…</p>
                        ) : peerResults.length === 0 ? (
                          <p className="px-3 py-2.5 text-xs text-slate-500">
                            No se encontraron compañeros con "{peerQuery.trim()}".
                          </p>
                        ) : (
                          <ul role="listbox" aria-label="Resultados de compañeros">
                            {peerResults.map((peer) => (
                              <li key={peer.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPeer(peer)
                                    setPeerResults([])
                                  }}
                                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                                >
                                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                                    {peer.fullName}
                                  </span>
                                  {peer.area && (
                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                      {peer.area}
                                    </span>
                                  )}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Caja de texto */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="peer-message-body"
                    className="block text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                  >
                    Tu mensaje
                  </label>
                  <span
                    className={cn(
                      'text-xs font-medium tabular-nums',
                      remaining < 20
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-400 dark:text-slate-500',
                    )}
                  >
                    {body.length}/{maxLength}
                  </span>
                </div>
                <textarea
                  id="peer-message-body"
                  rows={3}
                  maxLength={maxLength}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Ej. ¡Gracias por tu apoyo en el proyecto este año!"
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {/* Visibilidad + Anónimo */}
              <div className="grid gap-3 sm:grid-cols-2">
                {allowsWall ? (
                  <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setVisibility('public')}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition',
                        visibility === 'public'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400',
                      )}
                    >
                      <Sparkles size={14} />
                      Público (muro)
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibility('private')}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition',
                        visibility === 'private'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400',
                      )}
                    >
                      <Lock size={14} />
                      Privado (su pase)
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                    <Lock size={14} />
                    <span>Solo visible en el pase privado del compañero</span>
                  </div>
                )}

                {allowAnonymous && (
                  <Switch
                    checked={isAnonymous}
                    onChange={setIsAnonymous}
                    label="Enviar como anónimo"
                    description="Oculta tu nombre al destinatario"
                  />
                )}
              </div>

              {submitError != null && <ErrorNote error={submitError} />}

              {submitSuccess && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  {submitSuccess}
                </div>
              )}

              <div className="flex justify-end">
                <Button type="submit" disabled={!canSubmit} className="gap-2">
                  <Send size={15} />
                  {submitting ? 'Enviando…' : 'Enviar mensaje'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Bandeja primero: lo que otros te dejaron va antes del formulario. */}
      <section
        className="order-first rounded-3xl bg-brand-accent/10 p-5 shadow-sm"
        aria-label="Resumen de tu bandeja"
      >
        <p className="text-lg font-bold text-slate-900 dark:text-white">Hola 👋</p>
        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
          {inbox.length === 0
            ? 'Aún no tienes mensajes.'
            : inbox.length === 1
              ? 'Tienes 1 mensaje.'
              : `Tienes ${inbox.length} mensajes.`}
        </p>
        {inbox.length > 0 && (
          <Button
            type="button"
            size="sm"
            className="mt-3"
            onClick={() => {
              setActiveTab('inbox')
              document.getElementById('mensajes-para-ti')?.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            Leer mis mensajes
          </Button>
        )}
      </section>

      {/* Mensajes para ti / Muro público */}
      <Card id="mensajes-para-ti" className="order-first">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('inbox')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-bold transition',
                  activeTab === 'inbox'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400',
                )}
              >
                Mensajes para ti ({inbox.length})
              </button>
              {allowsWall && (
                <button
                  type="button"
                  onClick={() => setActiveTab('wall')}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-bold transition',
                    activeTab === 'wall'
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400',
                  )}
                >
                  Muro de la fiesta ({wall.length})
                </button>
              )}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void loadFeeds()}
              disabled={loadingFeed}
              className="gap-1.5"
            >
              <RefreshCw size={14} className={loadingFeed ? 'animate-spin' : ''} />
              Actualizar
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {feedError != null && <ErrorNote error={feedError} className="mb-3" />}

          {loadingFeed ? (
            <Spinner label="Cargando mensajes…" />
          ) : activeTab === 'inbox' ? (
            inbox.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Aún no tienes mensajes en tu bandeja. ¡Anímate a enviar el primero!
              </p>
            ) : (
              <div className="space-y-3">
                {inbox.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        De: {msg.isAnonymous ? 'Anónimo' : msg.senderName}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={msg.visibility === 'private' ? 'slate' : 'blue'}>
                          {msg.visibility === 'private' ? 'Privado' : 'Público'}
                        </Badge>
                        {msg.createdAt && (
                          <span className="text-[11px] text-slate-400">
                            {formatTime(msg.createdAt)}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                      {msg.body}
                    </p>
                    {msg.visibility === 'private' && (
                      <button
                        type="button"
                        onClick={() => setReporting(msg)}
                        className="mt-2 text-[11px] font-semibold text-slate-500 underline-offset-2 hover:underline dark:text-slate-400"
                      >
                        Reportar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : wall.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Todavía no hay dedicatorias publicadas en el muro.
            </p>
          ) : (
            <div className="space-y-3">
              {wall.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'rounded-xl border p-4',
                    msg.pinned
                      ? 'border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/20'
                      : 'border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60',
                  )}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Para: {msg.recipientName}
                      </span>
                      {msg.recipientArea && <Badge variant="outline">{msg.recipientArea}</Badge>}
                      {msg.pinned && (
                        <Badge variant="amber" className="gap-1">
                          <Pin size={10} />
                          Fijado
                        </Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">{formatTime(msg.createdAt)}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                    {msg.body}
                  </p>
                  <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    — De: {msg.isAnonymous ? 'Anónimo' : msg.senderName}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {reporting && (
        <ConfirmDialog
          title="Reportar este mensaje"
          confirmLabel="Reportar"
          destructive
          onCancel={() => setReporting(null)}
          onConfirm={() => {
            const id = reporting.id
            setReporting(null)
            peerMessagesApi
              .reportMessage(eventId, participantCode, id)
              .then(() => toast.success('Reporte enviado al organizador.'))
              .catch(() => toast.error('No se pudo enviar el reporte.'))
          }}
        >
          <p>
            El organizador del evento leerá este mensaje y quién lo envió, aunque fuera anónimo. Si
            lo rechaza, esa persona no podrá enviar más mensajes en el evento.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
