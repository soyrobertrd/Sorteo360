import { useCallback, useEffect, useState } from 'react'
import { MessageSquareHeart, Pin, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { cn } from '@/lib/utils'
import { peerMessagesApi, type PeerWallMessage } from './api'

export interface PeerMessagesWallProps {
  eventId: string
  pollIntervalMs?: number
  rotateIntervalMs?: number
  brandTitle?: string
  className?: string
}

/** Muro del proyector: un mensaje grande (el fijado, o el que toca) y el resto en mosaico. */
export function PeerMessagesWall({
  eventId,
  pollIntervalMs = 8000,
  rotateIntervalMs = 7000,
  brandTitle = 'Mensajes entre compañeros',
  className,
}: PeerMessagesWallProps) {
  const [messages, setMessages] = useState<PeerWallMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  const fetchWall = useCallback(async () => {
    try {
      setMessages(await peerMessagesApi.getProjectorWall(eventId))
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
    const timer = setInterval(() => void fetchWall(), pollIntervalMs)
    return () => clearInterval(timer)
  }, [fetchWall, pollIntervalMs])

  useEffect(() => {
    if (messages.length <= 1) return
    const timer = setInterval(
      () => setActiveIndex((prev) => (prev + 1) % messages.length),
      rotateIntervalMs,
    )
    return () => clearInterval(timer)
  }, [messages.length, rotateIntervalMs])

  // El índice puede quedar fuera de rango si el muro se acorta entre sondeos.
  const featured = messages.find((m) => m.pinned) ?? messages[activeIndex % messages.length] ?? null
  const others = messages.filter((m) => m !== featured)

  return (
    <section
      aria-label={brandTitle}
      className={cn(
        'relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-6 text-white shadow-xl sm:p-8',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand opacity-25 blur-3xl"
      />

      <header className="relative z-10 mb-6 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand text-(--brand-primary-contrast) shadow-sm">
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
      </header>

      {error != null && <ErrorNote error={error} className="relative z-10 mb-4" />}

      {loading ? (
        <div className="relative z-10 py-12 text-center text-slate-300">
          <Spinner label="Cargando dedicatorias en vivo…" />
        </div>
      ) : !featured ? (
        <div className="relative z-10 flex flex-col items-center justify-center rounded-3xl bg-white/5 px-6 py-14 text-center">
          <Sparkles size={28} className="mb-3 text-amber-300" />
          <p className="text-base font-bold text-white">Aún no hay dedicatorias en pantalla</p>
          <p className="mt-1 max-w-md text-xs text-slate-300">
            Escanea tu pase de asistente para enviar un mensaje a tus compañeros y verlo aquí.
          </p>
        </div>
      ) : (
        <div className="relative z-10 space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <article className="rounded-3xl bg-white/10 p-6 shadow-lg backdrop-blur-md sm:p-8 lg:col-span-2">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-sm font-bold text-brand-accent sm:text-base">
                  Para: {featured.recipientName}
                </span>
                {featured.pinned && (
                  <Badge variant="amber" className="gap-1">
                    <Pin size={11} />
                    Destacado
                  </Badge>
                )}
              </div>
              <blockquote className="text-2xl font-semibold leading-snug text-white sm:text-4xl">
                “{featured.body}”
              </blockquote>
              <p className="mt-5 text-sm font-semibold text-slate-300">
                — De: {featured.isAnonymous ? 'Anónimo' : featured.senderName}
              </p>
            </article>
            {others.slice(0, 1).map((m) => (
              <MosaicoTarjeta key={m.id} msg={m} />
            ))}
          </div>
          {others.length > 1 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {others.slice(1).map((m) => (
                <MosaicoTarjeta key={m.id} msg={m} />
              ))}
            </div>
          )}
          <p className="pt-2 text-sm text-brand-accent">
            Escanea tu pase y deja el tuyo · los mensajes nuevos aparecen solos
          </p>
        </div>
      )}
    </section>
  )
}

function MosaicoTarjeta({ msg }: { msg: PeerWallMessage }) {
  return (
    <article className="flex flex-col justify-between rounded-3xl bg-white/5 p-5 shadow-md backdrop-blur-sm">
      <div>
        <p className="mb-2 text-xs font-bold text-brand-accent">Para: {msg.recipientName}</p>
        <p className="text-base leading-relaxed text-white">“{msg.body}”</p>
      </div>
      <p className="mt-4 text-xs font-medium text-slate-300">
        — De: {msg.isAnonymous ? 'Anónimo' : msg.senderName}
      </p>
    </article>
  )
}
