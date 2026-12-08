import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DoorOpen, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { api } from '@/api'
import type { DoorAudience } from '@/api/types'
import { doorAudienceLabel } from '@/lib/labels'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { TextInput } from '@/components/ui/Field'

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
    <Card className="space-y-4 border border-slate-200 p-5 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <DoorOpen className="h-5 w-5 text-brand" aria-hidden /> Puertas y entrada
        </h3>
        <a
          href={`/puerta/${eventId}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
        >
          <ExternalLink className="h-4 w-4" aria-hidden /> Abrir la puerta
        </a>
      </div>
      {resumen && (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Entraron <strong>{resumen.checkedIn}</strong> de {resumen.registered}.
          {resumen.byOperator.length > 0 &&
            ` Registraron: ${resumen.byOperator.map((o) => `${o.label} (${o.count})`).join(', ')}.`}
        </p>
      )}
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-800">
        {(puertas ?? []).map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2 px-3 py-2">
            <span>
              <span
                className={d.active ? 'font-semibold' : 'font-semibold line-through opacity-60'}
              >
                {d.name}
              </span>{' '}
              <span className="text-xs text-slate-500">
                · {d.sessionId ? (nombreSesion.get(d.sessionId) ?? 'sesión') : 'entrada general'} ·{' '}
                {porPuerta.get(d.name) ?? 0} entradas
                {!canEdit && ` · ${doorAudienceLabel[d.audience ?? 'all']}`}
              </span>
            </span>
            {canEdit && (
              <span className="flex items-center gap-1">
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
                    className="h-8 rounded-md border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-800"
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
              </span>
            )}
          </li>
        ))}
        {puertas?.length === 0 && (
          <li className="px-3 py-3 text-slate-500">
            Sin puertas: la entrada se registra sin indicar por dónde.
          </li>
        )}
      </ul>
      {canEdit && (
        <form onSubmit={submit} className="flex flex-wrap gap-2">
          <TextInput
            aria-label="Nombre de la puerta nueva"
            placeholder="Ej. Puerta norte"
            value={nombre}
            maxLength={60}
            onChange={(e) => setNombre(e.target.value)}
          />
          {!sesionId && (
            <select
              aria-label="Quién entra por la puerta nueva"
              value={publico}
              onChange={(e) => setPublico(e.target.value as DoorAudience)}
              className="rounded-md border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {(Object.keys(doorAudienceLabel) as DoorAudience[]).map((a) => (
                <option key={a} value={a}>
                  {doorAudienceLabel[a]}
                </option>
              ))}
            </select>
          )}
          {(sesiones ?? []).length > 0 && (
            <select
              aria-label="De qué es la puerta"
              value={sesionId}
              onChange={(e) => setSesionId(e.target.value)}
              className="rounded-md border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-800"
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
          )}
          <Button type="submit" disabled={!nombre.trim() || crear.isPending}>
            <Plus className="mr-1 h-4 w-4" /> Agregar puerta
          </Button>
        </form>
      )}
      {[crear.error, cambiar.error, borrar.error].map(
        (e, i) => e != null && <ErrorNote key={i} error={e} />,
      )}
    </Card>
  )
}
