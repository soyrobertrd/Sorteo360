import { useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { api } from '@/api'
import type { EventSession } from '@/api/types'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { cn } from '@/lib/utils'

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })
const dia = (iso: string) =>
  new Date(iso).toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' })

const chocan = (a: EventSession, b: EventSession) =>
  a.id !== b.id &&
  !a.allowsOverlap &&
  !b.allowsOverlap &&
  a.startsAt < b.endsAt &&
  b.startsAt < a.endsAt

/**
 * `/inscripcion/:eventId`: el formulario público. La persona se identifica con su correo o ID, elige
 * sesiones y el formulario no deja marcar dos a la misma hora ni una sin cupo. El servicio lo vuelve
 * a revisar al guardar.
 */
export function InscripcionPublicaPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const {
    data: sesiones,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['inscripcion', eventId],
    queryFn: () => api.listPublicSessions(eventId),
  })
  const [clave, setClave] = useState('')
  const [nombre, setNombre] = useState('')
  const [elegidas, setElegidas] = useState<string[]>([])
  const enviar = useMutation({
    mutationFn: () =>
      api.publicRegisterInSessions(eventId, {
        idOrEmail: clave.trim(),
        fullName: nombre.trim() || null,
        sessionIds: elegidas,
      }),
  })

  const lista = sesiones ?? []
  const marcadas = lista.filter((x) => elegidas.includes(x.id))
  const bloqueada = (x: EventSession) =>
    (!elegidas.includes(x.id) && x.seatsLeft === 0) || marcadas.some((m) => chocan(m, x))
  const alternar = (id: string) =>
    setElegidas((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    enviar.mutate()
  }

  if (isLoading) return <Spinner label="Cargando sesiones…" />

  if (enviar.isSuccess) {
    return (
      <main className="mx-auto max-w-xl space-y-4 p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden />
        <h1 className="text-2xl font-black">Quedaste inscrito</h1>
        <ul className="space-y-1 text-sm">
          {enviar.data.map((x) => (
            <li key={x.id}>
              <strong>{x.name}</strong> · {dia(x.startsAt)}, {hora(x.startsAt)}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">En la puerta, muestra tu ID o tu correo.</p>
      </main>
    )
  }

  return (
    <div
      className={cn(
        lista.length > 0 && 'lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
      )}
    >
      {lista.length > 0 && (
        <header className="bg-brand-deep p-6 text-white lg:flex lg:flex-col lg:justify-center lg:p-14">
          <p className="text-sm font-bold text-brand-accent">{dia(lista[0].startsAt)}</p>
          <p className="mt-1 text-2xl font-black text-balance lg:text-4xl">Elige tus sesiones</p>
          <p className="mt-3 text-sm text-white/80">En la puerta, muestra tu ID o tu correo.</p>
        </header>
      )}
      <main className="mx-auto w-full max-w-xl space-y-5 self-center p-6">
        <h1 className="text-2xl font-black">Inscripción a las sesiones</h1>
        {error != null || lista.length === 0 ? (
          <p className="text-muted-foreground">No hay sesiones abiertas a inscripción.</p>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <fieldset className="space-y-2">
              <legend className="sr-only">Sesiones</legend>
              {lista.map((x) => {
                const off = bloqueada(x)
                return (
                  <label
                    key={x.id}
                    className={cn(
                      'flex items-start gap-3 rounded-xl border border-border p-3',
                      off ? 'opacity-50' : 'cursor-pointer hover:bg-muted',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={elegidas.includes(x.id)}
                      disabled={off}
                      onChange={() => alternar(x.id)}
                    />
                    <span>
                      <span className="block font-semibold">{x.name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {dia(x.startsAt)}, {hora(x.startsAt)}–{hora(x.endsAt)}
                        {x.location && ` · ${x.location}`}
                        {x.seatsLeft === 0
                          ? ' · sin lugares'
                          : off
                            ? ' · choca con tu selección'
                            : x.seatsLeft != null && ` · quedan ${x.seatsLeft} lugares`}
                      </span>
                    </span>
                  </label>
                )
              })}
            </fieldset>
            <label className="block text-sm font-semibold">
              Tu correo o tu ID (cédula, carné)
              <input
                required
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                autoComplete="email"
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base"
              />
            </label>
            <label className="block text-sm font-semibold">
              Tu nombre completo
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                autoComplete="name"
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base"
              />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">
                Si no estás en la lista del evento, te agregamos con este nombre.
              </span>
            </label>
            {enviar.error != null && <ErrorNote error={enviar.error} />}
            <button
              type="submit"
              disabled={elegidas.length === 0 || !clave.trim() || enviar.isPending}
              className="w-full rounded-lg bg-brand py-3 font-bold text-(--brand-primary-contrast) disabled:opacity-50"
            >
              {enviar.isPending ? 'Inscribiendo…' : 'Inscribirme'}
            </button>
          </form>
        )}
      </main>
    </div>
  )
}
