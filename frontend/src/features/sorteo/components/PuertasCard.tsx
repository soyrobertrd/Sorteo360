import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DoorOpen, ExternalLink, Plus, Settings2, Trash2 } from 'lucide-react'
import { api } from '@/api'
import type { DoorAudience, DoorConfigInput, EventDoor } from '@/api/types'
import { doorAudienceLabel } from '@/lib/labels'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'

const puertasKey = (eventId: string) => ['puertas', eventId] as const

function toLocalInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function toIsoOrNull(localVal: string): string | null {
  if (!localVal.trim()) return null
  const d = new Date(localVal)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function parseTypes(raw: string): string[] | null {
  const list = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  return list.length > 0 ? Array.from(new Set(list)) : null
}

function formatDoorMeta(d: EventDoor): string[] {
  const parts: string[] = []
  if (d.capacity != null) parts.push(`Aforo máx. ${d.capacity}`)
  if (d.opensAt || d.closesAt) {
    const fmt = (iso: string) =>
      new Date(iso).toLocaleString('es-DO', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    parts.push(
      `Horario: ${d.opensAt ? fmt(d.opensAt) : '…'} – ${d.closesAt ? fmt(d.closesAt) : '…'}`,
    )
  }
  if (d.allowedAttendeeTypes && d.allowedAttendeeTypes.length > 0) {
    parts.push(`Tipos: ${d.allowedAttendeeTypes.join(', ')}`)
  }
  return parts
}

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
  const [capacidad, setCapacidad] = useState('')
  const [abreA, setAbreA] = useState('')
  const [cierraA, setCierraA] = useState('')
  const [tiposPermitidos, setTiposPermitidos] = useState('')
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [editCap, setEditCap] = useState('')
  const [editAbre, setEditAbre] = useState('')
  const [editCierra, setEditCierra] = useState('')
  const [editTipos, setEditTipos] = useState('')

  const { data: sesiones } = useQuery({
    queryKey: ['sesiones', eventId],
    queryFn: () => api.listSessions(eventId),
  })
  const nombreSesion = new Map((sesiones ?? []).map((x) => [x.id, x.name]))
  const refrescar = () => queryClient.invalidateQueries({ queryKey: puertasKey(eventId) })
  const crear = useMutation({
    mutationFn: () => {
      const capNum = capacidad.trim() ? Number(capacidad) : null
      const config: DoorConfigInput = {
        capacity: capNum && Number.isFinite(capNum) && capNum > 0 ? Math.floor(capNum) : null,
        opensAt: toIsoOrNull(abreA),
        closesAt: toIsoOrNull(cierraA),
        allowedAttendeeTypes: parseTypes(tiposPermitidos),
      }
      return api.createDoor(eventId, nombre.trim(), sesionId || null, publico, config)
    },
    onSuccess: () => {
      setNombre('')
      setCapacidad('')
      setAbreA('')
      setCierraA('')
      setTiposPermitidos('')
      void refrescar()
    },
  })
  const cambiar = useMutation({
    mutationFn: ({
      id,
      name,
      active,
      audience,
      config,
    }: {
      id: string
      name: string
      active: boolean
      audience?: DoorAudience
      config?: DoorConfigInput
    }) => api.updateDoor(eventId, id, name, active, audience, config),
    onSuccess: () => setEditandoId(null),
    onSettled: refrescar,
  })
  const abrirEdicion = (d: EventDoor) => {
    if (editandoId === d.id) {
      setEditandoId(null)
      return
    }
    setEditandoId(d.id)
    setEditCap(d.capacity != null ? String(d.capacity) : '')
    setEditAbre(toLocalInput(d.opensAt))
    setEditCierra(toLocalInput(d.closesAt))
    setEditTipos((d.allowedAttendeeTypes ?? []).join(', '))
  }
  const borrar = useMutation({
    mutationFn: (id: string) => api.deleteDoor(eventId, id),
    onSettled: refrescar,
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (nombre.trim()) crear.mutate()
  }
  const porPuerta = new Map((resumen?.byDoor ?? []).map((r) => [r.label, r.count]))

  const pctEntrada =
    resumen && resumen.registered > 0
      ? Math.min(100, Math.round((resumen.checkedIn / resumen.registered) * 100))
      : 0

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-brand dark:border-brand/30 dark:bg-brand/15 dark:text-brand-accent">
            <DoorOpen className="h-5 w-5 stroke-[1.9]" aria-hidden />
          </span>
          <div className="space-y-0.5">
            <h3 className="font-sans text-base font-bold tracking-tight text-foreground">
              Puertas y entrada
            </h3>
            <p className="text-xs text-muted-foreground">
              Varias puertas funcionan a la vez; la primera entrada de cada persona es la que
              cuenta.
            </p>
          </div>
        </div>
        <a
          href={`/puerta/${eventId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-brand/25 bg-brand/8 px-3.5 py-2 text-xs font-semibold text-brand-deep transition-colors hover:bg-brand/15 dark:border-brand/30 dark:bg-brand/15 dark:text-brand-accent"
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Abrir la puerta
        </a>
      </div>

      {resumen && (
        <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/75 px-4 py-3.5 text-sm text-foreground dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Entraron <strong className="font-bold tabular-nums">{resumen.checkedIn}</strong> de{' '}
              <span className="tabular-nums">{resumen.registered}</span>
              {resumen.currentlyInside != null && (
                <span className="text-muted-foreground">
                  {' '}
                  · <strong className="tabular-nums">{resumen.currentlyInside}</strong> dentro ahora
                </span>
              )}
              .
            </span>
            <span className="rounded-md bg-brand/10 px-2.5 py-0.5 text-xs font-bold tabular-nums text-brand-deep dark:text-brand-accent">
              {pctEntrada}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/70">
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-500"
              style={{ width: `${pctEntrada}%` }}
            />
          </div>
          {resumen.byOperator.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Registraron: {resumen.byOperator.map((o) => `${o.label} (${o.count})`).join(', ')}.
            </p>
          )}
        </div>
      )}

      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 bg-white text-sm dark:divide-slate-800/80 dark:border-slate-800 dark:bg-slate-900/60">
        {(puertas ?? []).map((d) => {
          const meta = formatDoorMeta(d)
          const editando = editandoId === d.id
          return (
            <li
              key={d.id}
              className="space-y-3 px-4 py-3.5 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      aria-hidden
                      className={`h-2 w-2 rounded-full ${
                        d.active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span
                      className={
                        d.active
                          ? 'font-semibold text-foreground'
                          : 'font-semibold text-foreground line-through opacity-60'
                      }
                    >
                      {d.name}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {porPuerta.get(d.name) ?? 0} entradas
                    </span>
                  </div>
                  <p className="pl-4 text-xs text-muted-foreground">
                    {d.sessionId ? (nombreSesion.get(d.sessionId) ?? 'sesión') : 'Entrada general'}
                    {!canEdit && ` · ${doorAudienceLabel[d.audience ?? 'all']}`}
                    {meta.length > 0 && ` · ${meta.join(' · ')}`}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex flex-wrap items-center gap-2">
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
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-label={`Configurar reglas de ${d.name}`}
                      onClick={() => abrirEdicion(d)}
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                    </Button>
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
              </div>

              {canEdit && editando && (
                <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-4">
                  <Field label="Aforo máx. (opcional)">
                    <TextInput
                      type="number"
                      min={1}
                      placeholder="Sin límite"
                      aria-label={`Aforo de ${d.name}`}
                      value={editCap}
                      onChange={(e) => setEditCap(e.target.value)}
                    />
                  </Field>
                  <Field label="Abre">
                    <TextInput
                      type="datetime-local"
                      aria-label={`Apertura de ${d.name}`}
                      value={editAbre}
                      onChange={(e) => setEditAbre(e.target.value)}
                    />
                  </Field>
                  <Field label="Cierra">
                    <TextInput
                      type="datetime-local"
                      aria-label={`Cierre de ${d.name}`}
                      value={editCierra}
                      onChange={(e) => setEditCierra(e.target.value)}
                    />
                  </Field>
                  <Field label="Tipos permitidos (coma)">
                    <TextInput
                      placeholder="general, vip, prensa"
                      aria-label={`Tipos permitidos en ${d.name}`}
                      value={editTipos}
                      onChange={(e) => setEditTipos(e.target.value)}
                    />
                  </Field>
                  <div className="flex items-center gap-2 sm:col-span-4">
                    <Button
                      type="button"
                      size="sm"
                      disabled={cambiar.isPending}
                      onClick={() => {
                        const capNum = editCap.trim() ? Number(editCap) : null
                        cambiar.mutate({
                          id: d.id,
                          name: d.name,
                          active: d.active,
                          audience: d.audience,
                          config: {
                            capacity:
                              capNum && Number.isFinite(capNum) && capNum > 0
                                ? Math.floor(capNum)
                                : null,
                            opensAt: toIsoOrNull(editAbre),
                            closesAt: toIsoOrNull(editCierra),
                            allowedAttendeeTypes: parseTypes(editTipos),
                          },
                        })
                      }}
                    >
                      Guardar reglas
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditandoId(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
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
          <div className="grid grid-cols-1 gap-3 sm:col-span-4 sm:grid-cols-4">
            <Field label="Aforo máx. (opcional)">
              <TextInput
                type="number"
                min={1}
                placeholder="Sin límite"
                aria-label="Aforo máximo de la puerta nueva"
                value={capacidad}
                onChange={(e) => setCapacidad(e.target.value)}
              />
            </Field>
            <Field label="Abre (opcional)">
              <TextInput
                type="datetime-local"
                aria-label="Hora de apertura de la puerta nueva"
                value={abreA}
                onChange={(e) => setAbreA(e.target.value)}
              />
            </Field>
            <Field label="Cierra (opcional)">
              <TextInput
                type="datetime-local"
                aria-label="Hora de cierre de la puerta nueva"
                value={cierraA}
                onChange={(e) => setCierraA(e.target.value)}
              />
            </Field>
            <Field label="Tipos permitidos (coma)">
              <TextInput
                placeholder="general, vip, prensa"
                aria-label="Tipos permitidos en la puerta nueva"
                value={tiposPermitidos}
                onChange={(e) => setTiposPermitidos(e.target.value)}
              />
            </Field>
          </div>
        </form>
      )}
      {[crear.error, cambiar.error, borrar.error].map(
        (e, i) => e != null && <ErrorNote key={i} error={e} />,
      )}
    </Card>
  )
}
