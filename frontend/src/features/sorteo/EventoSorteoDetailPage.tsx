import { Encabezado } from '@/components/ui/Encabezado'
import { Badge } from '@/components/ui/Badge'
import { eventoStatusLabel, eventoTypeLabel } from '@/lib/labels'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { MenuItem } from '@/components/ui/MenuItem'
import { RowActionMenu } from '@/components/ui/RowActionMenu'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Tabs } from '@/components/ui/Tabs'
import { EstadoSorteoBadge } from './components/EstadoSorteoBadge'
import { EventoModal } from './components/EventoModal'
import { NuevoSorteoModal } from './components/NuevoSorteoModal'
import { useFeatureSwitches } from '@/features/admin/hooks'
import {
  estiloClasicoActivo,
  FACTURAS_KEY,
  RULETA_PREMIOS_KEY,
} from '@/features/admin/featureSwitches'
import { ConexionesCard } from './components/ConexionesCard'
import { PuertasCard } from './components/PuertasCard'
import { ProveedoresCard } from './components/ProveedoresCard'
import { SesionesCard } from './components/SesionesCard'
import { ParticipantesTable } from './components/ParticipantesTable'
import { ReglaGanadoresEventoCard } from './components/ReglaGanadoresEventoCard'
import { ResumenEvento, type PestanaEvento } from './components/ResumenEvento'
import { usaModulo } from './tiposDeEvento'
import { cuandoEs, useBorrarEvento, useEditarEvento, useEventosConSorteos } from './eventosPadre'

type Pestana = PestanaEvento

/**
 * `/eventos/:id`: el evento con una pestaña por cosa que se prepara: sus sorteos, las sesiones
 * con inscripción, las puertas de entrada, los proveedores y las conexiones con el sistema del
 * cliente. La pestaña va en `?tab=` para poder enlazarla.
 */
export function EventoSorteoDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, error } = useEventosConSorteos()
  const canWrite = useCan(ROLES.rafflesWrite).allowed
  const canDelete = useCan(ROLES.eventsDelete).allowed
  const borrar = useBorrarEvento()
  const [nuevoSorteo, setNuevoSorteo] = useState(false)
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)
  const [editando, setEditando] = useState(false)
  const editar = useEditarEvento(id)
  const { data: detalle } = useQuery({
    queryKey: ['eventos', 'detalle', id],
    queryFn: () => api.getEvento(id),
    enabled: Boolean(id),
  })
  const [searchParams, setSearchParams] = useSearchParams()
  const { stored: storedSwitches } = useFeatureSwitches()
  const ruletaHabilitada = estiloClasicoActivo(storedSwitches, RULETA_PREMIOS_KEY)
  const conFacturas = estiloClasicoActivo(storedSwitches, FACTURAS_KEY)
  const modulos = detalle?.modules
  // Las pestañas salen de lo que el evento usa; Resumen y Participantes están siempre.
  const visibles: { key: Pestana; label: string }[] = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'participantes', label: 'Participantes' },
    ...(usaModulo(modulos, 'sessions') ? [{ key: 'sesiones' as const, label: 'Sesiones' }] : []),
    ...(usaModulo(modulos, 'access') ? [{ key: 'puertas' as const, label: 'Puertas' }] : []),
    ...(usaModulo(modulos, 'vendors') && canWrite
      ? [{ key: 'proveedores' as const, label: 'Proveedores' }]
      : []),
    ...(usaModulo(modulos, 'raffles') ? [{ key: 'sorteos' as const, label: 'Sorteos' }] : []),
    ...(usaModulo(modulos, 'connectors') && canWrite
      ? [{ key: 'conexiones' as const, label: 'Conexiones' }]
      : []),
  ]
  const pedida = searchParams.get('tab')
  const tab: Pestana = visibles.find((v) => v.key === pedida)?.key ?? 'resumen'
  const setTab = (t: Pestana) => setSearchParams({ tab: t }, { replace: true })

  if (isLoading) return <Spinner label="Cargando evento…" />
  const actual = data?.find((d) => d.evento.id === id)
  if (error != null || !actual) {
    return (
      <div className="space-y-4">
        <Breadcrumbs items={[{ label: 'Eventos', to: '/eventos' }]} />
        {error != null ? <ErrorNote error={error} /> : <p>Ese evento no existe.</p>}
      </div>
    )
  }
  const { evento, sorteos } = actual

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Eventos', to: '/eventos' }, { label: evento.name }]} />
      <Encabezado
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            {evento.name}
            {detalle && <Badge variant="slate">{eventoStatusLabel[detalle.status]}</Badge>}
          </span>
        }
        descripcion={
          <>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {detalle && <span>{eventoTypeLabel[detalle.type]}</span>}
              <span className="flex items-center gap-1">
                <CalendarDays className="h-4 w-4" aria-hidden /> {cuandoEs(evento)}
              </span>
              {evento.cities?.[0] && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" aria-hidden /> {evento.cities[0].name}
                </span>
              )}
            </p>
            {detalle?.description && (
              <p className="mt-2 whitespace-pre-line">{detalle.description}</p>
            )}
          </>
        }
        acciones={
          <>
            {canWrite && usaModulo(modulos, 'raffles') && (
              <Button type="button" onClick={() => setNuevoSorteo(true)}>
                <Plus className="mr-1.5 h-4 w-4" /> Nuevo sorteo
              </Button>
            )}
            {(canWrite ||
              (canDelete && sorteos.length === 0) ||
              conFacturas ||
              ruletaHabilitada) && (
              <RowActionMenu texto="Acciones" label="Acciones del evento">
                {canWrite && (
                  <MenuItem onClick={() => setEditando(true)}>
                    <Pencil className="h-4 w-4" /> Editar
                  </MenuItem>
                )}
                {conFacturas && (
                  <MenuItem onClick={() => navigate(`/eventos/${evento.id}/facturas`)}>
                    Facturas
                  </MenuItem>
                )}
                {ruletaHabilitada && (
                  <MenuItem onClick={() => navigate(`/eventos/${evento.id}/ruleta`)}>
                    Ruleta de stand
                  </MenuItem>
                )}
                {canDelete && sorteos.length === 0 && (
                  <MenuItem tone="danger" onClick={() => setConfirmarBorrado(true)}>
                    <Trash2 className="h-4 w-4" /> Eliminar evento
                  </MenuItem>
                )}
              </RowActionMenu>
            )}
          </>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        variant="underline"
        items={visibles.map((v) =>
          v.key === 'sorteos' ? { ...v, label: `Sorteos (${sorteos.length})` } : v,
        )}
      />

      {tab === 'resumen' && detalle && (
        <ResumenEvento evento={detalle} sorteos={sorteos} canWrite={canWrite} irA={setTab} />
      )}
      {tab === 'participantes' && <ParticipantesTable eventId={evento.id} />}

      {tab === 'sesiones' && <SesionesCard eventId={evento.id} canEdit={canWrite} />}
      {tab === 'puertas' && <PuertasCard eventId={evento.id} canEdit={canWrite} />}
      {tab === 'proveedores' && canWrite && <ProveedoresCard eventId={evento.id} />}
      {tab === 'conexiones' && canWrite && <ConexionesCard eventId={evento.id} />}

      {tab === 'sorteos' && (
        <>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Todos los sorteos usan la lista de la pestaña Participantes.
          </p>
          <ReglaGanadoresEventoCard eventoId={evento.id} sorteos={sorteos} canWrite={canWrite} />
          <Card className="overflow-hidden border border-slate-200 dark:border-slate-800">
            {sorteos.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                Este evento no tiene sorteos todavía.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {sorteos.map((s) => (
                  <li
                    key={s.eventId}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/sorteo/sorteos/${s.eventId}`}
                        className="font-semibold text-slate-900 hover:text-brand dark:text-white"
                      >
                        {s.eventName}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {s.prizeCount} premios · {s.drawnCount} ganadores · {s.redeemedCount}{' '}
                        entregados
                      </p>
                    </div>
                    <EstadoSorteoBadge estado={s.state} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      {editando && (
        <EventoModal
          titulo="Editar evento"
          inicial={{
            name: evento.name,
            fechaInicio: evento.startDate,
            horaInicio: evento.startTime?.slice(0, 5) ?? '',
            fechaFin: evento.endDate,
            horaFin: evento.endTime?.slice(0, 5) ?? '',
            ciudad: '',
            descripcion: detalle?.description ?? '',
          }}
          conLugar={false}
          pendiente={editar.isPending}
          error={editar.error}
          textoBoton="Guardar cambios"
          onClose={() => setEditando(false)}
          onGuardar={(d) =>
            editar.mutate(d, {
              onSuccess: () => {
                setEditando(false)
                toast.success('Evento guardado.')
              },
            })
          }
        />
      )}

      {nuevoSorteo && (
        <NuevoSorteoModal
          eventoPadreId={evento.id}
          onClose={() => setNuevoSorteo(false)}
          onCreated={(eventId) => {
            setNuevoSorteo(false)
            navigate(`/sorteo/sorteos/${eventId}`)
          }}
        />
      )}
      {confirmarBorrado && (
        <ConfirmDialog
          title="Eliminar evento"
          confirmLabel="Eliminar"
          destructive
          pending={borrar.isPending}
          error={borrar.error}
          onConfirm={() =>
            borrar.mutate(evento.id, {
              onSuccess: () => {
                toast.success('Evento eliminado.')
                navigate('/eventos')
              },
            })
          }
          onCancel={() => setConfirmarBorrado(false)}
        >
          <p>
            Se eliminará <strong>{evento.name}</strong>, que no tiene sorteos.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
