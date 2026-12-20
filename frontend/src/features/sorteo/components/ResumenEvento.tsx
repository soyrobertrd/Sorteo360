import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Circle } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type { EventoDetail, EventoModulo, RaffleListItem } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote } from '@/components/ui/Feedback'
import { TextArea } from '@/components/ui/Field'
import { errorMessage } from '@/lib/errorMessage'
import { eventoStatusLabel, eventoTypeLabel } from '@/lib/labels'
import { useModulosEvento } from '../eventosPadre'
import { MODULOS, usaModulo } from '../tiposDeEvento'
import { PortadaEventoCard } from './PortadaEvento'

export type PestanaEvento =
  'resumen' | 'participantes' | 'sorteos' | 'sesiones' | 'puertas' | 'proveedores' | 'conexiones'

interface Paso {
  texto: string
  detalle: string
  listo: boolean
  pestana: PestanaEvento
}

/**
 * La pestaña Resumen: qué falta para tener el evento listo (según lo que usa), su estado con las
 * acciones de siempre (iniciar, cerrar, cancelar) y qué módulos usa, para activar o quitar.
 */
export function ResumenEvento({
  evento,
  sorteos,
  canWrite,
  irA,
}: {
  evento: EventoDetail
  sorteos: RaffleListItem[]
  canWrite: boolean
  irA: (p: PestanaEvento) => void
}) {
  const modulos = evento.modules
  const usa = (m: EventoModulo) => usaModulo(modulos, m)
  const { data: participantes } = useQuery({
    queryKey: ['eventos', evento.id, 'participantes'],
    queryFn: () => api.listRaffleParticipants(evento.id),
  })
  const { data: puertas } = useQuery({
    queryKey: ['puertas', evento.id],
    queryFn: () => api.listDoors(evento.id),
    enabled: usa('access'),
  })
  const { data: sesiones } = useQuery({
    queryKey: ['sesiones', evento.id],
    queryFn: () => api.listSessions(evento.id),
    enabled: usa('sessions'),
  })
  const { data: proveedores } = useQuery({
    queryKey: ['proveedores', evento.id],
    queryFn: () => api.listVendors(evento.id),
    enabled: usa('vendors') && canWrite,
  })
  const { data: entrada } = useQuery({
    queryKey: ['puertas', evento.id, 'resumen'],
    queryFn: () => api.doorSummary(evento.id),
    enabled: usa('access'),
  })

  const n = participantes?.length ?? 0
  const pasos: Paso[] = [
    {
      texto: 'Cargar la lista de participantes',
      detalle: n > 0 ? `${n} en la lista` : 'Por Excel, a mano, por API o por conexión',
      listo: n > 0,
      pestana: 'participantes',
    },
    ...(usa('sessions')
      ? [
          {
            texto: 'Crear las sesiones y abrir la inscripción',
            detalle:
              (sesiones?.length ?? 0) > 0
                ? `${sesiones!.length} sesiones`
                : 'Charlas, salas y cupos',
            listo: (sesiones?.length ?? 0) > 0,
            pestana: 'sesiones' as const,
          },
        ]
      : []),
    ...(usa('access')
      ? [
          {
            texto: 'Preparar las puertas de entrada',
            detalle:
              (puertas?.length ?? 0) > 0
                ? `${puertas!.length} puertas · ${entrada?.checkedIn ?? 0} entradas registradas`
                : 'Una o varias, para participantes y proveedores',
            listo: (puertas?.length ?? 0) > 0,
            pestana: 'puertas' as const,
          },
        ]
      : []),
    ...(usa('vendors') && canWrite
      ? [
          {
            texto: 'Invitar a los proveedores',
            detalle:
              (proveedores?.length ?? 0) > 0
                ? `${proveedores!.length} proveedores · ${proveedores!.reduce((s, v) => s + v.approved, 0)} personas aprobadas`
                : 'Cada uno registra a su personal con su enlace',
            listo: (proveedores?.length ?? 0) > 0,
            pestana: 'proveedores' as const,
          },
        ]
      : []),
    ...(usa('raffles')
      ? [
          {
            texto: 'Crear los sorteos y sus premios',
            detalle:
              sorteos.length > 0
                ? `${sorteos.length} sorteos · ${sorteos.reduce((s, r) => s + r.prizeCount, 0)} premios`
                : 'Elige el tipo: entre asistentes, premio mayor, rondas…',
            listo: sorteos.length > 0 && sorteos.every((r) => r.prizeCount > 0),
            pestana: 'sorteos' as const,
          },
        ]
      : []),
  ]
  const hechos = pasos.filter((p) => p.listo).length

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="border border-slate-200 p-5 dark:border-slate-800">
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Preparación</h2>
          <span className="text-sm text-slate-500 tabular-nums">
            {hechos} de {pasos.length} listos
          </span>
        </div>
        <ol className="divide-y divide-slate-100 dark:divide-slate-800">
          {pasos.map((p) => (
            <li key={p.texto} className="flex items-center gap-3 py-3">
              {p.listo ? (
                <Check className="h-5 w-5 shrink-0 text-emerald-600" aria-label="Listo" />
              ) : (
                <Circle className="h-5 w-5 shrink-0 text-slate-300" aria-label="Pendiente" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-white">{p.texto}</p>
                <p className="text-sm text-slate-500">{p.detalle}</p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => irA(p.pestana)}>
                {p.listo ? 'Ver' : 'Empezar'}
              </Button>
            </li>
          ))}
        </ol>
      </Card>

      <div className="space-y-6">
        <PortadaEventoCard
          eventId={evento.id}
          eventName={evento.name}
          images={evento.images}
          canWrite={canWrite}
        />
        <EstadoEvento evento={evento} canWrite={canWrite} />
        {canWrite && <ModulosEvento evento={evento} />}
      </div>
    </div>
  )
}

/** El estado de siempre (del módulo de eventos anterior): planificado, en curso, cerrado o cancelado. */
function EstadoEvento({ evento, canWrite }: { evento: EventoDetail; canWrite: boolean }) {
  const queryClient = useQueryClient()
  const [cancelando, setCancelando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['eventos'] })
  const accion = useMutation({
    mutationFn: (a: 'iniciar' | 'cerrar' | 'cancelar') =>
      a === 'iniciar'
        ? api.iniciarEvento(evento.id)
        : a === 'cerrar'
          ? api.cerrarEvento(evento.id)
          : api.cancelarEvento(evento.id, motivo.trim()),
    onSuccess: (_, a) => {
      setCancelando(false)
      toast.success(
        a === 'iniciar'
          ? 'Evento en curso.'
          : a === 'cerrar'
            ? 'Evento cerrado.'
            : 'Evento cancelado.',
      )
      void refrescar()
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
  return (
    <Card className="space-y-3 border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Estado</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">Tipo</dt>
        <dd className="text-slate-900 dark:text-white">
          {eventoTypeLabel[evento.type] ?? evento.type}
        </dd>
        <dt className="text-slate-500">Estado</dt>
        <dd className="text-slate-900 dark:text-white">{eventoStatusLabel[evento.status]}</dd>
        {evento.externalUrl && (
          <>
            <dt className="text-slate-500">En línea</dt>
            <dd className="truncate">
              <a
                href={evento.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand underline"
              >
                {evento.externalUrl}
              </a>
            </dd>
          </>
        )}
      </dl>
      {canWrite && (
        <div className="flex flex-wrap gap-2">
          {evento.status === 'planning' && (
            <Button
              type="button"
              size="sm"
              disabled={accion.isPending}
              onClick={() => accion.mutate('iniciar')}
            >
              Iniciar evento
            </Button>
          )}
          {evento.status === 'in_progress' && (
            <Button
              type="button"
              size="sm"
              disabled={accion.isPending}
              onClick={() => accion.mutate('cerrar')}
            >
              Cerrar evento
            </Button>
          )}
          {(evento.status === 'planning' || evento.status === 'in_progress') && (
            <Button type="button" size="sm" variant="outline" onClick={() => setCancelando(true)}>
              Cancelar evento
            </Button>
          )}
        </div>
      )}
      {cancelando && (
        <ConfirmDialog
          title={`Cancelar ${evento.name}`}
          confirmLabel="Cancelar evento"
          destructive
          pending={accion.isPending}
          error={accion.error}
          onConfirm={() => motivo.trim() && accion.mutate('cancelar')}
          onCancel={() => setCancelando(false)}
        >
          <label className="block space-y-1 text-sm">
            <span>Motivo (queda en el historial)</span>
            <TextArea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </label>
        </ConfirmDialog>
      )}
    </Card>
  )
}

/** Qué usa el evento: quitar uno esconde su pestaña sin borrar lo que ya se cargó. */
function ModulosEvento({ evento }: { evento: EventoDetail }) {
  const guardar = useModulosEvento(evento.id)
  const actuales: EventoModulo[] =
    evento.modules ?? MODULOS.map((m) => m.clave).filter((c) => c !== 'walk_ins')
  const alternar = (m: EventoModulo) =>
    guardar.mutate(actuales.includes(m) ? actuales.filter((x) => x !== m) : [...actuales, m])
  return (
    <Card className="space-y-3 border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
        Qué usa este evento
      </h2>
      <p className="text-sm text-slate-500">
        Quitar algo esconde su pestaña; lo que ya cargaste se conserva.
      </p>
      <ul className="space-y-2 text-sm">
        {MODULOS.map((m) => (
          <li key={m.clave}>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={actuales.includes(m.clave)}
                disabled={guardar.isPending}
                onChange={() => alternar(m.clave)}
              />
              {m.nombre}
            </label>
          </li>
        ))}
      </ul>
      {guardar.error != null && <ErrorNote error={guardar.error} />}
    </Card>
  )
}
