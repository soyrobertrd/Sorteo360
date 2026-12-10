import { useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IconoGanador } from '@/components/icons/sorteo360'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { TextInput } from '@/components/ui/Field'
import { DataTable, type Column } from '@/components/ui/DataTable'
import type { RaffleListItem } from '@/api/types'
import { formatDate } from '@/lib/format'
import { useRaffleList } from './hooks'
import { EstadoSorteoBadge } from './components/EstadoSorteoBadge'

/**
 * Los sorteos con al menos un ganador vivo, del evento más nuevo al más viejo (Decisión 15). Los
 * ganadores de cada uno están en la pestaña Ganadores de su detalle. Solo lectura.
 */
/** Los ganadores de un sorteo están en la pestaña Ganadores de su detalle. */
const verGanadores = (s: RaffleListItem) => `/sorteo/sorteos/${s.eventId}?tab=ganadores`

function Entregas({ sorteo }: { sorteo: RaffleListItem }) {
  const faltan = sorteo.drawnCount - sorteo.redeemedCount
  return faltan > 0 ? (
    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      {faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`}
    </span>
  ) : (
    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
      Todo entregado
    </span>
  )
}

export function HistorialGanadoresPage() {
  const navigate = useNavigate()
  const { data, isLoading, error } = useRaffleList()
  const [search, setSearch] = useState('')

  const sorteos = useMemo(() => data?.items ?? [], [data])
  const conGanadores = useMemo(
    () =>
      sorteos
        .filter((s) => s.drawnCount > 0)
        .sort((a, b) => b.eventStartDate.localeCompare(a.eventStartDate)),
    [sorteos],
  )
  const filtrados = useMemo(() => {
    const term = search.toLowerCase()
    return conGanadores.filter((s) => s.eventName.toLowerCase().includes(term))
  }, [conGanadores, search])

  const columns: Column<RaffleListItem>[] = [
    {
      key: 'evento',
      header: 'EVENTO',
      cell: (s) => (
        <span className="font-bold text-slate-900 dark:text-slate-100">{s.eventName}</span>
      ),
    },
    {
      key: 'fecha',
      header: 'FECHA DEL EVENTO',
      cell: (s) => <span className="text-slate-500">{formatDate(s.eventStartDate)}</span>,
    },
    { key: 'estado', header: 'ESTADO', cell: (s) => <EstadoSorteoBadge estado={s.state} /> },
    {
      key: 'ganadores',
      header: 'GANADORES',
      cell: (s) => (
        <span className="font-bold text-emerald-600 dark:text-emerald-400">
          {s.drawnCount}/{s.prizeCount}
        </span>
      ),
    },
    { key: 'entregas', header: 'ENTREGAS', cell: (s) => <Entregas sorteo={s} /> },
    {
      key: 'acciones',
      header: '',
      align: 'right',
      cell: (s) => (
        <Link to={verGanadores(s)} onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" className="text-xs font-semibold cursor-pointer">
            <IconoGanador className="w-3.5 h-3.5 mr-1" />
            Ver ganadores
          </Button>
        </Link>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header + Breadcrumbs */}
      <div className="space-y-2">
        <Breadcrumbs
          items={[
            { label: 'Inicio', to: '/app' },
            { label: 'Rifas en vivo', to: '/sorteo' },
            { label: 'Historial de ganadores' },
          ]}
        />
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100">
            Historial de Ganadores
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Los sorteos que ya tienen ganadores, del evento más reciente al más antiguo.
          </p>
        </div>
      </div>

      {/* Búsqueda */}
      <Card className="p-4 bg-white dark:bg-card border border-slate-200 dark:border-slate-800">
        <div className="w-full md:w-80">
          <TextInput
            aria-label="Buscar por evento"
            placeholder="Buscar por evento…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Card>

      {error != null && <ErrorNote error={error} />}
      {data && data.total > sorteos.length && (
        <p className="text-xs text-slate-500">
          Se revisan los {sorteos.length} sorteos de los eventos más recientes, de {data.total}.
        </p>
      )}

      {/* Tabla de Sorteos */}
      <Card className="overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
        {isLoading ? (
          <Spinner />
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {filtrados.map((s) => (
                <li key={s.raffleId}>
                  <Link to={verGanadores(s)} className="block space-y-2 p-4">
                    <span className="flex items-start justify-between gap-3">
                      <span className="font-bold">{s.eventName}</span>
                      <Entregas sorteo={s} />
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDate(s.eventStartDate)} · {s.drawnCount} de {s.prizeCount} premios
                    </span>
                  </Link>
                </li>
              ))}
              {filtrados.length === 0 && (
                <li className="p-8 text-center text-sm text-muted-foreground">
                  No hay sorteos con ganadores que coincidan con la búsqueda.
                </li>
              )}
            </ul>
            <div className="max-md:hidden">
              <DataTable<RaffleListItem>
                rows={filtrados}
                getRowKey={(s) => s.raffleId}
                onRowClick={(s) => navigate(verGanadores(s))}
                columns={columns}
                variant="default"
                className="rounded-none border-0 shadow-none"
                empty={
                  <div className="py-8 text-center text-slate-500">
                    <IconoGanador className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                    No hay sorteos con ganadores que coincidan con la búsqueda.
                  </div>
                }
              />
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
