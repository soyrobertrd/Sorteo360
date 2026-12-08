import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, Plus, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { formatDate } from '@/lib/format'
import { EstadoSorteoBadge } from './components/EstadoSorteoBadge'
import { NuevoSorteoModal } from './components/NuevoSorteoModal'
import { ConexionesCard } from './components/ConexionesCard'
import { PuertasCard } from './components/PuertasCard'
import { ProveedoresCard } from './components/ProveedoresCard'
import { SesionesCard } from './components/SesionesCard'
import { useBorrarEvento, useEventosConSorteos } from './eventosPadre'

/** `/sorteo/eventos/:id`: un evento y sus sorteos. */
export function EventoSorteoDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, error } = useEventosConSorteos()
  const canWrite = useCan(ROLES.rafflesWrite).allowed
  const canDelete = useCan(ROLES.eventsDelete).allowed
  const borrar = useBorrarEvento()
  const [nuevoSorteo, setNuevoSorteo] = useState(false)
  const [confirmarBorrado, setConfirmarBorrado] = useState(false)

  if (isLoading) return <Spinner label="Cargando evento…" />
  const actual = data?.find((d) => d.evento.id === id)
  if (error != null || !actual) {
    return (
      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { label: 'Rifas en vivo', to: '/sorteo' },
            { label: 'Eventos', to: '/sorteo/eventos' },
          ]}
        />
        {error != null ? <ErrorNote error={error} /> : <p>Ese evento no existe.</p>}
      </div>
    )
  }
  const { evento, sorteos } = actual

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Rifas en vivo', to: '/sorteo' },
          { label: 'Eventos', to: '/sorteo/eventos' },
          { label: evento.name },
        ]}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-sans text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {evento.name}
          </h1>
          <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
            <CalendarDays className="h-4 w-4" aria-hidden /> {formatDate(evento.startDate)}
          </p>
        </div>
        <div className="flex gap-2">
          {canDelete && sorteos.length === 0 && (
            <Button type="button" variant="outline" onClick={() => setConfirmarBorrado(true)}>
              <Trash2 className="mr-1.5 h-4 w-4" /> Eliminar evento
            </Button>
          )}
          {canWrite && (
            <Button type="button" onClick={() => setNuevoSorteo(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Nuevo sorteo
            </Button>
          )}
        </div>
      </div>

      <Card className="flex items-start gap-3 border border-slate-200 p-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">
        <Users className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
        <p>
          Los sorteos de este evento comparten la lista de participantes y su entrada: cárgala desde
          la pestaña Participantes de cualquiera de ellos. Quien gana en uno no entra a los demás,
          salvo que lo desactives en el sorteo («Un premio por persona en todo el evento»).
        </p>
      </Card>

      <SesionesCard eventId={evento.id} canEdit={canWrite} />
      <PuertasCard eventId={evento.id} canEdit={canWrite} />
      {canWrite && <ConexionesCard eventId={evento.id} />}
      {canWrite && <ProveedoresCard eventId={evento.id} />}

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
                    {s.prizeCount} premios · {s.drawnCount} ganadores · {s.redeemedCount} entregados
                  </p>
                </div>
                <EstadoSorteoBadge estado={s.state} />
              </li>
            ))}
          </ul>
        )}
      </Card>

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
                navigate('/sorteo/eventos')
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
