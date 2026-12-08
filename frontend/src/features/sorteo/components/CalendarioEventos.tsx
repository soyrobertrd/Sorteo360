import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { eventoStatusLabel } from '@/lib/labels'
import { cuandoEs, type EventoConSorteos } from '../eventosPadre'

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

function isoDay(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Vista de calendario mensual para `/eventos`: muestra los eventos en su rango de fechas,
 * permite saltar entre meses y abrir cualquier evento en su ficha.
 */
export function CalendarioEventos({ items }: { items: readonly EventoConSorteos[] }) {
  const hoy = new Date()
  const hoyIso = isoDay(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  const [anio, setAnio] = useState(hoy.getFullYear())
  const [mes, setMes] = useState(hoy.getMonth())

  const anterior = () => {
    if (mes === 0) {
      setMes(11)
      setAnio((y) => y - 1)
    } else {
      setMes((m) => m - 1)
    }
  }

  const siguiente = () => {
    if (mes === 11) {
      setMes(0)
      setAnio((y) => y + 1)
    } else {
      setMes((m) => m + 1)
    }
  }

  const irAHoy = () => {
    setAnio(hoy.getFullYear())
    setMes(hoy.getMonth())
  }

  const diasEnMes = new Date(anio, mes + 1, 0).getDate()
  // Lunes = 0 .. Domingo = 6
  const primerDia = (new Date(anio, mes, 1).getDay() + 6) % 7
  const inicioMesIso = isoDay(anio, mes, 1)
  const finMesIso = isoDay(anio, mes, diasEnMes)

  const eventosPorDia: Record<number, EventoConSorteos[]> = {}
  for (let dia = 1; dia <= diasEnMes; dia++) {
    const fecha = isoDay(anio, mes, dia)
    eventosPorDia[dia] = items.filter(({ evento }) => {
      const fin = evento.endDate || evento.startDate
      return evento.startDate <= fecha && fecha <= fin
    })
  }

  const eventosDelMes = items
    .filter(({ evento }) => {
      const fin = evento.endDate || evento.startDate
      return evento.startDate <= finMesIso && fin >= inicioMesIso
    })
    .sort((a, b) => a.evento.startDate.localeCompare(b.evento.startDate))

  const mesTieneEventos = (idx: number) => {
    const dMax = new Date(anio, idx + 1, 0).getDate()
    const iIso = isoDay(anio, idx, 1)
    const fIso = isoDay(anio, idx, dMax)
    return items.some(({ evento }) => {
      const fin = evento.endDate || evento.startDate
      return evento.startDate <= fIso && fin >= iIso
    })
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <Card className="min-w-0 space-y-4 border border-slate-200 p-5 lg:col-span-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-brand" aria-hidden />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {MESES[mes]} {anio}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={irAHoy}>
              Hoy
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={anterior}
              aria-label="Mes anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={siguiente}
              aria-label="Mes siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
          {MESES.map((nombre, idx) => {
            const activo = idx === mes
            const conEventos = mesTieneEventos(idx)
            return (
              <button
                key={nombre}
                type="button"
                onClick={() => setMes(idx)}
                className={`relative rounded-lg px-1.5 py-1.5 text-center text-xs font-medium transition-colors ${
                  activo
                    ? 'bg-brand text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {nombre.slice(0, 3)}
                {conEventos && (
                  <span
                    className={`mx-auto mt-0.5 block h-1 w-1 rounded-full ${
                      activo ? 'bg-white' : 'bg-brand'
                    }`}
                  />
                )}
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
          {DIAS_SEMANA.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: primerDia }).map((_, i) => (
            <div
              key={`vacio-${i}`}
              className="min-h-20 rounded-lg bg-slate-50/50 dark:bg-slate-900/30"
            />
          ))}

          {Array.from({ length: diasEnMes }, (_, i) => i + 1).map((dia) => {
            const fecha = isoDay(anio, mes, dia)
            const esHoy = fecha === hoyIso
            const delDia = eventosPorDia[dia] ?? []
            return (
              <div
                key={dia}
                className={`flex min-h-20 flex-col gap-1 rounded-lg border p-1.5 ${
                  esHoy
                    ? 'border-brand bg-brand/5 dark:bg-brand/10'
                    : 'border-slate-200/80 bg-card dark:border-slate-800'
                }`}
              >
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    esHoy ? 'text-brand' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {dia}
                </span>
                <div className="flex flex-col gap-1">
                  {delDia.slice(0, 2).map(({ evento }) => (
                    <Link
                      key={evento.id}
                      to={`/eventos/${evento.id}`}
                      title={evento.name}
                      className="truncate rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-brand-deep transition-colors hover:bg-brand hover:text-white dark:text-blue-200"
                    >
                      {evento.name}
                    </Link>
                  ))}
                  {delDia.length > 2 && (
                    <span className="px-1 text-[10px] text-slate-500">
                      +{delDia.length - 2} más
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      <Card className="border border-slate-200 p-5 dark:border-slate-800">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Eventos en {MESES[mes]}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {eventosDelMes.length === 0
            ? 'Sin eventos programados este mes.'
            : eventosDelMes.length === 1
              ? '1 evento programado'
              : `${eventosDelMes.length} eventos programados`}
        </p>

        {eventosDelMes.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {eventosDelMes.map(({ evento, sorteos }) => (
              <li key={evento.id} className="py-3 first:pt-0 last:pb-0">
                <Link
                  to={`/eventos/${evento.id}`}
                  className="group block rounded-lg focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-brand dark:text-white">
                    {evento.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{cuandoEs(evento)}</p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <span>{eventoStatusLabel[evento.status]}</span>
                    <span>·</span>
                    <span>
                      {sorteos.length === 0
                        ? 'Sin sorteos'
                        : sorteos.length === 1
                          ? '1 sorteo'
                          : `${sorteos.length} sorteos`}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
