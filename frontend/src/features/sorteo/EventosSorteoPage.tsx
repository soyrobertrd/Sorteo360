import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarDays, Plus } from 'lucide-react'
import { IconoEvento } from '@/components/icons/sorteo360'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { CrearEventoAsistente } from './components/CrearEventoAsistente'
import { cuandoEs, useCrearEvento, useEventosConSorteos } from './eventosPadre'

/**
 * `/eventos`: los eventos, con sus sorteos, sesiones, puertas y proveedores. Los sorteos de un evento comparten su lista
 * de participantes y su check-in, y por defecto no repiten ganadores entre sí.
 */
export function EventosSorteoPage() {
  const navigate = useNavigate()
  const { data, isLoading, error } = useEventosConSorteos()
  const canWrite = useCan(ROLES.rafflesWrite).allowed
  const [creando, setCreando] = useState(false)
  const crear = useCrearEvento()

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Eventos' }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-sans text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Eventos
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            Cada evento tiene su lista de participantes, sus sesiones, las puertas de entrada, sus
            proveedores y sus sorteos. La lista se carga una vez y la usan todos los sorteos.
          </p>
        </div>
        {canWrite && (
          <Button type="button" onClick={() => setCreando(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Nuevo evento
          </Button>
        )}
      </div>

      {error != null && <ErrorNote error={error} />}
      {isLoading ? (
        <Spinner label="Cargando eventos…" />
      ) : data && data.length === 0 ? (
        <Card className="border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
          Todavía no hay eventos. Crea el primero.
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map(({ evento, sorteos }) => (
            <li key={evento.id}>
              <Link
                to={`/eventos/${evento.id}`}
                className="block h-full rounded-xl border border-slate-200 bg-card p-5 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-brand dark:border-slate-800"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-brand-deep dark:text-blue-300">
                    <IconoEvento size={20} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate font-bold text-slate-900 dark:text-white">
                      {evento.name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                      {cuandoEs(evento)}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">
                  {sorteos.length === 0
                    ? 'Sin sorteos todavía'
                    : sorteos.length === 1
                      ? '1 sorteo'
                      : `${sorteos.length} sorteos`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {creando && (
        <CrearEventoAsistente
          pendiente={crear.isPending}
          error={crear.error}
          onClose={() => setCreando(false)}
          onCrear={(datos, extras) =>
            crear.mutate(
              { datos, extras },
              {
                onSuccess: (id) => {
                  setCreando(false)
                  navigate(`/eventos/${id}`)
                },
              },
            )
          }
        />
      )}
    </div>
  )
}
