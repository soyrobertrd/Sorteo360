import { useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { api } from '@/api'
import type { EventSession } from '@/api/types'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { cn } from '@/lib/utils'
import { PantallaPartida } from '@/components/ui/PantallaPartida'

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
 * a revisar al guardar. Sin sesiones abiertas es el registro por QR del sorteo: nombre y correo o ID.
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
  const sinSesiones = lista.length === 0
  const marcadas = lista.filter((x) => elegidas.includes(x.id))
  const bloqueada = (x: EventSession) =>
    (!elegidas.includes(x.id) && x.seatsLeft === 0) || marcadas.some((m) => chocan(m, x))
  const alternar = (id: string) =>
    setElegidas((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    enviar.mutate()
  }

  if (isLoading) return <Spinner label="Cargando…" />

  if (enviar.isSuccess) {
    return (
      <main className="mx-auto max-w-xl space-y-4 p-6 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden />
        <h1 className="text-2xl font-black">
          {enviar.data.length ? 'Quedaste inscrito' : 'Ya estás participando'}
        </h1>
        <ul className="space-y-1 text-sm">
          {enviar.data.map((x) => (
            <li key={x.id}>
              <strong>{x.name}</strong> · {dia(x.startsAt)}, {hora(x.startsAt)}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          {enviar.data.length
            ? 'En la puerta, muestra tu ID o tu correo.'
            : 'Mira la pantalla: el sorteo se hace en vivo.'}
        </p>
      </main>
    )
  }

  return (
    <PantallaPartida
      contexto={
        <>
          {lista.length > 0 && (
            <p className="inline-block rounded-full border border-brand-accent px-3 py-1 text-xs font-bold text-brand-accent">
              {dia(lista[0].startsAt)}
            </p>
          )}
          <p className="mt-4 text-3xl font-black tracking-tight text-balance lg:text-5xl">
            {sinSesiones ? 'Participa en el sorteo' : 'Elige tus sesiones'}
          </p>
          <p className="mt-4 text-white/80">
            {sinSesiones
              ? 'Regístrate y entra al bombo.'
              : 'En la puerta, muestra tu ID o tu correo.'}
          </p>
        </>
      }
    >
      <div className="w-full max-w-xl space-y-5">
        <h1 className="text-2xl font-black">
          {sinSesiones ? 'Registro' : 'Inscripción a las sesiones'}
        </h1>
        {error != null ? (
          <ErrorNote error={error} />
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <fieldset className="space-y-2" hidden={sinSesiones}>
              <legend className="sr-only">Sesiones</legend>
              {lista.map((x) => {
                const off = bloqueada(x)
                return (
                  <label
                    key={x.id}
                    className={cn(
                      'flex items-start gap-3 rounded-2xl border bg-card p-4',
                      elegidas.includes(x.id) ? 'border-brand' : 'border-border',
                      off ? 'opacity-50' : 'cursor-pointer hover:border-brand/40',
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
                required={sinSesiones}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                autoComplete="name"
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base"
              />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">
                {sinSesiones
                  ? 'Así aparecerás si ganas.'
                  : 'Si no estás en la lista del evento, te agregamos con este nombre.'}
              </span>
            </label>
            {enviar.error != null && <ErrorNote error={enviar.error} />}
            <button
              type="submit"
              disabled={
                (!sinSesiones && elegidas.length === 0) || !clave.trim() || enviar.isPending
              }
              className="w-full rounded-full bg-brand py-3 font-bold text-(--brand-primary-contrast) disabled:opacity-50"
            >
              {enviar.isPending ? 'Enviando…' : sinSesiones ? 'Participar' : 'Inscribirme'}
            </button>
          </form>
        )}
      </div>
    </PantallaPartida>
  )
}
