import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, LayoutGrid, Plus } from 'lucide-react'
import { IconoEvento } from '@/components/icons/sorteo360'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { TextInput } from '@/components/ui/Field'
import { useAbiertoPorParametro } from '@/lib/useAbiertoPorParametro'
import { sinAcentos } from '@/lib/utils'
import { CalendarioEventos } from './components/CalendarioEventos'
import { CrearEventoAsistente } from './components/CrearEventoAsistente'
import { PortadaMiniatura } from './components/PortadaEvento'
import { cuandoEs, useCrearEvento, useEventosConSorteos } from './eventosPadre'

/**
 * `/eventos`: los eventos, con sus sorteos, sesiones, puertas y proveedores. Los sorteos de un evento comparten su lista
 * de participantes y su check-in, y por defecto no repiten ganadores entre sí.
 */
export function EventosSorteoPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const vista: 'lista' | 'calendario' =
    searchParams.get('vista') === 'calendario' ? 'calendario' : 'lista'
  const setVista = (v: 'lista' | 'calendario') =>
    setSearchParams(v === 'calendario' ? { vista: 'calendario' } : {}, { replace: true })
  const { data, isLoading, error } = useEventosConSorteos()
  const canWrite = useCan(ROLES.rafflesWrite).allowed
  const [creando, abrirCrear, cerrarCrear] = useAbiertoPorParametro('nuevo')
  const [busqueda, setBusqueda] = useState('')
  const crear = useCrearEvento()

  // Los que vienen primero, el más cercano arriba; los pasados al final, del más reciente al más viejo.
  const hoy = new Date().toLocaleDateString('en-CA')
  const visibles = (data ?? [])
    .filter(({ evento }) => sinAcentos(evento.name).includes(sinAcentos(busqueda.trim())))
    .sort((a, b) => {
      const pa = a.evento.endDate < hoy
      const pb = b.evento.endDate < hoy
      if (pa !== pb) return pa ? 1 : -1
      return (pa ? -1 : 1) * a.evento.startDate.localeCompare(b.evento.startDate)
    })

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Eventos' }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-sans text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Eventos
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            La lista de participantes de un evento la usan todos sus sorteos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Vista de eventos"
            className="inline-flex rounded-lg border border-slate-200 bg-card p-0.5 dark:border-slate-800"
          >
            <button
              type="button"
              onClick={() => setVista('lista')}
              aria-pressed={vista === 'lista'}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                vista === 'lista'
                  ? 'bg-brand text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden /> Lista
            </button>
            <button
              type="button"
              onClick={() => setVista('calendario')}
              aria-pressed={vista === 'calendario'}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                vista === 'calendario'
                  ? 'bg-brand text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" aria-hidden /> Calendario
            </button>
          </div>
          {canWrite && (
            <Button type="button" onClick={abrirCrear} className="max-lg:hidden">
              <Plus className="mr-1.5 h-4 w-4" /> Nuevo evento
            </Button>
          )}
        </div>
      </div>

      {vista === 'lista' && (data?.length ?? 0) > 1 && (
        <TextInput
          type="search"
          aria-label="Buscar evento por nombre"
          placeholder="Buscar evento…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="sm:max-w-sm"
        />
      )}

      {error != null && <ErrorNote error={error} />}
      {isLoading ? (
        <Spinner label="Cargando eventos…" />
      ) : data && data.length === 0 ? (
        <Card className="border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
          Todavía no hay eventos. Crea el primero.
        </Card>
      ) : vista === 'calendario' ? (
        <CalendarioEventos items={data ?? []} />
      ) : (
        <div className="space-y-6">
          {visibles.length === 0 && (
            <p className="text-sm text-slate-500">Ningún evento coincide con la búsqueda.</p>
          )}
          {[
            { titulo: 'Próximos', grupo: visibles.filter(({ evento }) => evento.endDate >= hoy) },
            { titulo: 'Anteriores', grupo: visibles.filter(({ evento }) => evento.endDate < hoy) },
          ]
            .filter(({ grupo }) => grupo.length > 0)
            .map(({ titulo, grupo }) => (
              <section key={titulo} className="space-y-3">
                <h2 className="text-base font-bold">{titulo}</h2>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {grupo.map(({ evento, sorteos }) => (
                    <li key={evento.id}>
                      <Link
                        to={`/eventos/${evento.id}`}
                        className="block h-full overflow-hidden rounded-xl border border-slate-200 bg-card p-5 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-brand dark:border-slate-800"
                      >
                        <PortadaMiniatura cover={evento.cover} alt={`Portada de ${evento.name}`} />
                        <div className="flex items-start gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-brand-deep dark:text-blue-300">
                            <IconoEvento size={20} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate font-bold text-slate-900 dark:text-white">
                              {evento.name}
                            </h3>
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
              </section>
            ))}
        </div>
      )}

      {creando && (
        <CrearEventoAsistente
          pendiente={crear.isPending}
          error={crear.error}
          onClose={cerrarCrear}
          onCrear={(datos, extras) =>
            crear.mutate(
              { datos, extras },
              {
                onSuccess: (id) => {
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
