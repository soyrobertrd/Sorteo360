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
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-brand dark:border-brand/30 dark:bg-brand/15 dark:text-brand-accent">
            <CalendarClock className="h-5 w-5 stroke-[1.9]" aria-hidden />
          </span>
          <div className="space-y-0.5">
            <h3 className="font-sans text-base font-bold tracking-tight text-foreground">
              Sesiones
            </h3>
            <p className="text-xs text-muted-foreground">
              Conferencias, salas o zonas. Una fiesta no necesita sesiones: basta la entrada
              general.
            </p>
          </div>
        </div>
        {hayPublicas && (
          <a
            href={`/inscripcion/${eventId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand/25 bg-brand/8 px-3.5 py-2 text-xs font-semibold text-brand-deep transition-colors hover:bg-brand/15 dark:border-brand/30 dark:bg-brand/15 dark:text-brand-accent"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Formulario de inscripción
          </a>
        )}
      </div>

      {(sesiones ?? []).length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 bg-white text-sm dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-900/60">
          {sesiones!.map((x) => {
            const pct =
              x.capacity != null && x.capacity > 0
                ? Math.min(100, Math.round((x.registered / x.capacity) * 100))
                : null
            return (
              <li
                key={x.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
              >
                <div
                  className={
                    x.cancelled
                      ? 'min-w-0 flex-1 space-y-1 line-through opacity-60'
                      : 'min-w-0 flex-1 space-y-1'
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{x.name}</span>
                    {x.publicRegistration && (
                      <span className="rounded-md border border-brand/20 bg-brand/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-deep dark:text-brand-accent">
                        Pública
                      </span>
                    )}
                    {x.cancelled && (
                      <span className="rounded-md bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Cancelada
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {dia(x.startsAt)} · {hora(x.startsAt)} – {hora(x.endsAt)}
                    {x.location && ` · ${x.location}`} · {x.registered} inscritos
                    {x.capacity != null && ` de ${x.capacity}`} · {x.checkedIn} entraron
                  </p>
                  {pct !== null && (
                    <div className="flex max-w-xs items-center gap-2 pt-0.5">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-brand transition-[width] duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  )}
                </div>
                {canEdit && !x.cancelled && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => cancelar.mutate(x.id)}
                  >
                    Cancelar
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {canEdit && (
        <form onSubmit={submit} className="space-y-4 border-t border-border pt-4">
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
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-sm text-foreground">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.requiresRegistration}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, requiresRegistration: e.target.checked }))
                  }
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
            </div>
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
