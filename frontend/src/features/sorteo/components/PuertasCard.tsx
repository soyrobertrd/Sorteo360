import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DoorOpen, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { api } from '@/api'
import type { DoorAudience } from '@/api/types'
import { doorAudienceLabel } from '@/lib/labels'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'

const puertasKey = (eventId: string) => ['puertas', eventId] as const

/**
 * Las puertas del evento (o del sorteo suelto) y cuántos entraron por cada una y quién los
 * registró. Varias puertas funcionan a la vez; la primera entrada de cada persona es la que cuenta.
 */
export function PuertasCard({ eventId, canEdit }: { eventId: string; canEdit: boolean }) {
  const queryClient = useQueryClient()
  const { data: puertas } = useQuery({
    queryKey: puertasKey(eventId),
    queryFn: () => api.listDoors(eventId),
  })
  const { data: resumen } = useQuery({
    queryKey: [...puertasKey(eventId), 'resumen'],
    queryFn: () => api.doorSummary(eventId),
    refetchInterval: 15_000,
  })
  const [nombre, setNombre] = useState('')
  const [sesionId, setSesionId] = useState('')
  const [publico, setPublico] = useState<DoorAudience>('all')
  const { data: sesiones } = useQuery({
    queryKey: ['sesiones', eventId],
    queryFn: () => api.listSessions(eventId),
  })
  const nombreSesion = new Map((sesiones ?? []).map((x) => [x.id, x.name]))
  const refrescar = () => queryClient.invalidateQueries({ queryKey: puertasKey(eventId) })
  const crear = useMutation({
    mutationFn: () => api.createDoor(eventId, nombre.trim(), sesionId || null, publico),
    onSuccess: () => {
      setNombre('')
      void refrescar()
    },
  })
  const cambiar = useMutation({
    mutationFn: ({
      id,
      name,
      active,
      audience,
    }: {
      id: string
      name: string
      active: boolean
      audience?: DoorAudience
    }) => api.updateDoor(eventId, id, name, active, audience),
    onSettled: refrescar,
  })
  const borrar = useMutation({
    mutationFn: (id: string) => api.deleteDoor(eventId, id),
    onSettled: refrescar,
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (nombre.trim()) crear.mutate()
  }
  const porPuerta = new Map((resumen?.byDoor ?? []).map((r) => [r.label, r.count]))

  return (
    <Card className="space-y-5 border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <DoorOpen className="h-4 w-4 text-brand" aria-hidden /> Puertas y entrada
          </h3>
          <p className="text-xs text-muted-foreground">
            Varias puertas funcionan a la vez; la primera entrada de cada persona es la que cuenta.
          </p>
        </div>
        <a
          href={`/puerta/${eventId}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-brand hover:bg-muted"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Abrir la puerta
        </a>
      </div>

      {resumen && (
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-foreground">
          <span>
            Entraron <strong className="font-semibold">{resumen.checkedIn}</strong> de{' '}
            {resumen.registered}.
          </span>
          {resumen.byOperator.length > 0 && (
            <span className="text-muted-foreground">
              {' '}
              Registraron: {resumen.byOperator.map((o) => `${o.label} (${o.count})`).join(', ')}.
            </span>
          )}
        </div>
      )}

      <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {(puertas ?? []).map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={
                    d.active
                      ? 'font-semibold text-foreground'
                      : 'font-semibold text-foreground line-through opacity-60'
                  }
                >
                  {d.name}
                </span>
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {porPuerta.get(d.name) ?? 0} entradas
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {d.sessionId ? (nombreSesion.get(d.sessionId) ?? 'sesión') : 'Entrada general'}
                {!canEdit && ` · ${doorAudienceLabel[d.audience ?? 'all']}`}
              </p>
            </div>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                {!d.sessionId && (
                  <select
                    aria-label={`Quién entra por ${d.name}`}
                    value={d.audience ?? 'all'}
                    onChange={(e) =>
                      cambiar.mutate({
                        id: d.id,
                        name: d.name,
                        active: d.active,
                        audience: e.target.value as DoorAudience,
                      })
                    }
                    className="select-chevron h-8 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
                  >
                    {(Object.keys(doorAudienceLabel) as DoorAudience[]).map((a) => (
                      <option key={a} value={a}>
                        {doorAudienceLabel[a]}
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => cambiar.mutate({ id: d.id, name: d.name, active: !d.active })}
                >
                  {d.active ? 'Desactivar' : 'Activar'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={`Borrar ${d.name}`}
                  onClick={() => borrar.mutate(d.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </li>
        ))}
        {puertas?.length === 0 && (
          <li className="px-4 py-4 text-muted-foreground">
            Sin puertas: la entrada se registra sin indicar por dónde.
          </li>
        )}
      </ul>

      {canEdit && (
        <form
          onSubmit={submit}
          className="grid grid-cols-1 items-end gap-3 border-t border-border pt-4 sm:grid-cols-4"
        >
          <Field label="Nombre de la puerta">
            <TextInput
              aria-label="Nombre de la puerta nueva"
              placeholder="Ej. Puerta norte"
              value={nombre}
              maxLength={60}
              onChange={(e) => setNombre(e.target.value)}
            />
          </Field>
          {!sesionId && (
            <Field label="Quién entra">
              <select
                aria-label="Quién entra por la puerta nueva"
                value={publico}
                onChange={(e) => setPublico(e.target.value as DoorAudience)}
                className="select-chevron h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
              >
                {(Object.keys(doorAudienceLabel) as DoorAudience[]).map((a) => (
                  <option key={a} value={a}>
                    {doorAudienceLabel[a]}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {(sesiones ?? []).length > 0 && (
            <Field label="Sesión">
              <select
                aria-label="De qué es la puerta"
                value={sesionId}
                onChange={(e) => setSesionId(e.target.value)}
                className="select-chevron h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground"
              >
                <option value="">Entrada general</option>
                {(sesiones ?? [])
                  .filter((x) => !x.cancelled)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <div>
            <Button type="submit" disabled={!nombre.trim() || crear.isPending}>
              <Plus className="mr-1 h-4 w-4" /> Agregar puerta
            </Button>
          </div>
        </form>
      )}
      {[crear.error, cambiar.error, borrar.error].map(
        (e, i) => e != null && <ErrorNote key={i} error={e} />,
      )}
    </Card>
  )
}
