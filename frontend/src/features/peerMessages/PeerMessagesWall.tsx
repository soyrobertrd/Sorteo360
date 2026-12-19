import { useCallback, useEffect, useState } from 'react'
import { MessageSquareHeart, Pause, Pin, Play, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { cn } from '@/lib/utils'
import { peerMessagesApi, type PeerWallMessage } from './api'

export interface PeerMessagesWallProps {
  eventId: string
  pollIntervalMs?: number
  rotateIntervalMs?: number
  brandTitle?: string
  accentColor?: string
  mode?: 'spotlight' | 'grid'
  className?: string
}

export function PeerMessagesWall({
  eventId,
  pollIntervalMs = 8000,
  rotateIntervalMs = 7000,
  brandTitle = 'Mensajes entre compañeros',
  accentColor = '#1e3a8a',
  mode = 'spotlight',
  className,
}: PeerMessagesWallProps) {
  const [messages, setMessages] = useState<PeerWallMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const fetchWall = useCallback(async () => {
    try {
      const data = await peerMessagesApi.getProjectorWall(eventId)
      setMessages(data)
      setError(null)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    setLoading(true)
    void fetchWall()
    if (pollIntervalMs <= 0) return
    const timer = setInterval(() => {
      void fetchWall()
    }, pollIntervalMs)
    return () => clearInterval(timer)
  }, [fetchWall, pollIntervalMs])

  useEffect(() => {
    if (activeIndex >= messages.length && messages.length > 0) {
      setActiveIndex(0)
    }
  }, [activeIndex, messages.length])

  useEffect(() => {
    if (mode !== 'spotlight' || paused || messages.length <= 1 || rotateIntervalMs <= 0) {
      return
    }
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % messages.length)
    }, rotateIntervalMs)
    return () => clearInterval(timer)
  }, [mode, paused, messages.length, rotateIntervalMs])

  const featured = messages[activeIndex] ?? null

  return (
    <section
      aria-label={brandTitle}
      className={cn(
        'relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 text-white shadow-xl sm:p-8',
        className,
      )}
    >
      {/* Acento de marca del evento */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-25 blur-3xl"
        style={{ backgroundColor: accentColor }}
      />

      {/* Cabecera */}
      <header className="relative z-10 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ backgroundColor: accentColor }}
          >
            <MessageSquareHeart size={20} />
          </span>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight sm:text-xl">{brandTitle}</h2>
            <p className="text-xs text-slate-300">
              {messages.length === 1
                ? '1 dedicatoria en vivo'
                : `${messages.length} dedicatorias en vivo`}
            </p>
          </div>
        </div>

        {mode === 'spotlight' && messages.length > 1 && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Reanudar rotación' : 'Pausar rotación'}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 transition hover:bg-white/20"
          >
            {paused ? <Play size={13} /> : <Pause size={13} />}
            {paused ? 'Reanudar' : 'Pausar'}
          </button>
        )}
      </header>

      {error != null && <ErrorNote error={error} className="relative z-10 mb-4" />}

      {loading ? (
        <div className="relative z-10 py-12 text-center text-slate-300">
          <Spinner label="Cargando dedicatorias en vivo…" />
        </div>
      ) : messages.length === 0 ? (
        <div className="relative z-10 flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/5 px-6 py-14 text-center">
          <Sparkles size={28} className="mb-3 text-amber-300" />
          <p className="text-base font-bold text-white">Aún no hay dedicatorias en pantalla</p>
          <p className="mt-1 max-w-md text-xs text-slate-300">
            Escanea tu pase de asistente para enviar un mensaje a tus compañeros y verlo aquí.
          </p>
        </div>
      ) : mode === 'spotlight' && featured ? (
        <div className="relative z-10 space-y-6">
          {/* Tarjeta destacada del proyector */}
          <article className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md sm:p-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-amber-300 sm:text-base">
                  Para: {featured.recipientName}
                </span>
                {featured.recipientArea && (
                  <Badge className="border-white/20 bg-white/10 text-white">
                    {featured.recipientArea}
                  </Badge>
                )}
              </div>
              {featured.pinned && (
                <Badge variant="amber" className="gap-1">
                  <Pin size={11} />
                  Fijado
                </Badge>
              )}
            </div>

            <blockquote className="text-xl font-semibold leading-snug text-white sm:text-3xl">
              “{featured.body}”
            </blockquote>

            <footer className="mt-5 flex items-center justify-between text-sm text-slate-300">
              <span className="font-semibold">
                — De: {featured.isAnonymous ? 'Anónimo' : featured.senderName}
              </span>
              {messages.length > 1 && (
                <span className="tabular-nums text-xs text-slate-400">
                  {activeIndex + 1} / {messages.length}
                </span>
              )}
            </footer>
          </article>

          {/* Indicadores de rotación */}
          {messages.length > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {messages.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  aria-label={`Ver mensaje ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={cn(
                    'h-2 rounded-full transition-all',
                    idx === activeIndex ? 'w-7 bg-white' : 'w-2 bg-white/30 hover:bg-white/60',
                  )}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="relative z-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {messages.map((msg) => (
            <article
              key={msg.id}
              className={cn(
                'flex flex-col justify-between rounded-2xl border p-5 backdrop-blur-sm',
                msg.pinned ? 'border-amber-300/60 bg-amber-500/10' : 'border-white/10 bg-white/5',
              )}
            >
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">
                    Para: {msg.recipientName}
                  </span>
                  {msg.pinned && (
                    <Badge variant="amber" className="gap-1">
                      <Pin size={10} />
                      Fijado
                    </Badge>
                  )}
                </div>
                <p className="text-sm leading-relaxed text-white">“{msg.body}”</p>
              </div>
              <p className="mt-4 text-xs font-medium text-slate-300">
                — De: {msg.isAnonymous ? 'Anónimo' : msg.senderName}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
