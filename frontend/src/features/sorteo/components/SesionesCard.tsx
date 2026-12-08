import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, ExternalLink, Plus } from 'lucide-react'
import { api } from '@/api'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' })
const dia = (iso: string) =>
  new Date(iso).toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })

/**
 * Las sesiones del evento: conferencias, salas o zonas con horario y cupo. Quien se inscribe en una
 * no puede inscribirse en otra a la misma hora. Las abiertas al público aparecen en el formulario de
 * inscripción.
 */
export function SesionesCard({ eventId, canEdit }: { eventId: string; canEdit: boolean }) {
  const queryClient = useQueryClient()
  const { data: sesiones } = useQuery({
    queryKey: ['sesiones', eventId],
    queryFn: () => api.listSessions(eventId),
  })
  const [form, setForm] = useState({
    name: '',
    fecha: new Date().toISOString().slice(0, 10),
    desde: '10:00',
    hasta: '11:00',
    location: '',
    capacity: '',
    requiresRegistration: true,
    publicRegistration: false,
  })
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['sesiones', eventId] })
  const crear = useMutation({
    mutationFn: () =>
      api.createSession(eventId, {
        name: form.name.trim(),
        startsAt: new Date(`${form.fecha}T${form.desde}`).toISOString(),
        endsAt: new Date(`${form.fecha}T${form.hasta}`).toISOString(),
        location: form.location.trim() || null,
        capacity: form.capacity ? Number(form.capacity) : null,
        requiresRegistration: form.requiresRegistration,
        allowsOverlap: false,
        publicRegistration: form.publicRegistration,
      }),
    onSuccess: () => {
      setForm((f) => ({ ...f, name: '', location: '', capacity: '' }))
      void refrescar()
    },
  })
  const cancelar = useMutation({
    mutationFn: (id: string) => api.cancelSession(eventId, id),
    onSettled: refrescar,
  })
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (form.name.trim()) crear.mutate()
  }
  const hayPublicas = (sesiones ?? []).some((x) => x.publicRegistration && !x.cancelled)

  return (
    <Card className="space-y-4 border border-slate-200 p-5 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <CalendarClock className="h-5 w-5 text-brand" aria-hidden /> Sesiones
        </h3>
        {hayPublicas && (
          <a
            href={`/inscripcion/${eventId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
          >
            <ExternalLink className="h-4 w-4" aria-hidden /> Formulario de inscripción
          </a>
        )}
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        Conferencias, salas o zonas. Una fiesta no necesita sesiones: basta la entrada general.
      </p>
      {(sesiones ?? []).length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-800">
          {sesiones!.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span className={x.cancelled ? 'line-through opacity-60' : ''}>
                <span className="font-semibold">{x.name}</span>{' '}
                <span className="text-xs text-slate-500">
                  · {dia(x.startsAt)} {hora(x.startsAt)}–{hora(x.endsAt)}
                  {x.location && ` · ${x.location}`} · {x.registered} inscritos
                  {x.capacity != null && ` de ${x.capacity}`} · {x.checkedIn} entraron
                  {x.publicRegistration && ' · pública'}
                </span>
              </span>
              {canEdit && !x.cancelled && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => cancelar.mutate(x.id)}
                >
                  Cancelar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Field label="Sesión">
              <TextInput value={form.name} onChange={set('name')} placeholder="Conferencia de IA" />
            </Field>
            <Field label="Fecha">
              <TextInput type="date" value={form.fecha} onChange={set('fecha')} />
            </Field>
            <Field label="Desde">
              <TextInput type="time" value={form.desde} onChange={set('desde')} />
            </Field>
            <Field label="Hasta">
              <TextInput type="time" value={form.hasta} onChange={set('hasta')} />
            </Field>
            <Field label="Lugar">
              <TextInput value={form.location} onChange={set('location')} placeholder="Sala A" />
            </Field>
            <Field label="Cupo">
              <TextInput
                type="number"
                min={1}
                value={form.capacity}
                onChange={set('capacity')}
                placeholder="Sin límite"
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.requiresRegistration}
                onChange={(e) => setForm((f) => ({ ...f, requiresRegistration: e.target.checked }))}
              />
              Pide inscripción para entrar
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.publicRegistration}
                onChange={(e) => setForm((f) => ({ ...f, publicRegistration: e.target.checked }))}
              />
              Abierta en el formulario público
            </label>
            <Button type="submit" disabled={!form.name.trim() || crear.isPending}>
              <Plus className="mr-1 h-4 w-4" /> Agregar sesión
            </Button>
          </div>
        </form>
      )}
      {crear.error != null && <ErrorNote error={crear.error} />}
      {cancelar.error != null && <ErrorNote error={cancelar.error} />}
    </Card>
  )
}
