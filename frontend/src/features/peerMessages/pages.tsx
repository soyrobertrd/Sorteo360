import { useEffect, useState, type FormEvent } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { peerMessagesApi, type PeerMessageOptions } from './api'
import { PeerMessagesGuestView } from './PeerMessagesGuestView'
import { PeerMessagesWall } from './PeerMessagesWall'

/** Página pública `/publico/mensajes/:eventId`: se entra con el código del pase. */
export function MensajesPublicoPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const [params, setParams] = useSearchParams()
  const code = params.get('pase') ?? ''
  const [typed, setTyped] = useState('')
  const [options, setOptions] = useState<PeerMessageOptions | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    setOptions(null)
    setError(null)
    if (!code) return
    let cancelled = false
    peerMessagesApi
      .getOptions(eventId, code)
      .then((o) => !cancelled && setOptions(o))
      .catch((e) => !cancelled && setError(e))
    return () => {
      cancelled = true
    }
  }, [eventId, code])

  const enter = (e: FormEvent) => {
    e.preventDefault()
    if (typed.trim()) setParams({ pase: typed.trim() })
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
        Mensajes entre compañeros
      </h1>
      {(!code || Boolean(error)) && (
        <form onSubmit={enter} className="flex items-end gap-2">
          <label className="flex-1 text-sm text-slate-700 dark:text-slate-300">
            Código de tu pase
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
          <Button type="submit">Entrar</Button>
        </form>
      )}
      {Boolean(error) && <ErrorNote error={error} />}
      {code && !options && !error && <Spinner />}
      {options && <PeerMessagesGuestView eventId={eventId} participantCode={code} {...options} />}
    </main>
  )
}

/** Pantalla del salón `/mensajes-proyector/:eventId`: necesita sesión de consola. */
export function MensajesProyectorPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  return (
    <main className="min-h-screen bg-slate-950 p-6">
      <PeerMessagesWall eventId={eventId} />
    </main>
  )
}
