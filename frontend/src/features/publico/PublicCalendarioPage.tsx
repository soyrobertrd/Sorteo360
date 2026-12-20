import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Spinner, ErrorNote } from '@/components/ui/Feedback'
import { EVENTO_TYPES, eventoTypeLabel } from '@/lib/labels'
import { formatDateRange } from '@/lib/format'
import type { EventoType, PublicEvento } from '@/api/types'
import { usePublicEventos } from './hooks'
import { PublicNav } from './PublicNav'

const MONTH_NAMES = [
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

const DAYS_OF_WEEK = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/** Vista pública de solo lectura del calendario interno (`eventos/CalendarioPage.tsx`),
 * sin creación de eventos ni gating de permisos. Lee la misma cartelera que
 * `PublicEventosListPage`, que ya viene recortada a lo público y vigente. */
export function PublicCalendarioPage() {
  const navigate = useNavigate()
  const today = new Date()
  const [currentYear, setCurrentYear] = useState(today.getFullYear())
  const [currentMonth, setCurrentMonth] = useState(today.getMonth())
  const [filterType, setFilterType] = useState<EventoType | ''>('')

  const { data, isLoading, error } = usePublicEventos()
  const eventosVigentes = data ?? []

  if (isLoading) return <Spinner label="Cargando calendario de eventos..." />
  if (error) return <ErrorNote error={error} />

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11)
      setCurrentYear((y) => y - 1)
    } else {
      setCurrentMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0)
      setCurrentYear((y) => y + 1)
    } else {
      setCurrentMonth((m) => m + 1)
    }
  }

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate()
  const firstDayIndex = (new Date(currentYear, currentMonth, 1).getDay() + 6) % 7

  const filteredEventos = eventosVigentes.filter((e) => !filterType || e.type === filterType)

  const eventsByDay: Record<number, PublicEvento[]> = {}
  for (let day = 1; day <= daysInMonth; day++) {
    const currentDateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    eventsByDay[day] = filteredEventos.filter(
      (e) => e.startDate <= currentDateStr && currentDateStr <= (e.endDate || e.startDate),
    )
  }

  const monthStart = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`
  const monthEnd = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`
  const monthEvents = filteredEventos.filter(
    (e) => e.startDate <= monthEnd && (e.endDate || e.startDate) >= monthStart,
  )

  return (
    <div className="space-y-6 pb-8">
      <PublicNav />

      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              {MONTH_NAMES[currentMonth]} {currentYear}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">Los eventos abiertos, por mes.</p>
          </div>

          <select
            aria-label="Tipo de evento"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as EventoType | '')}
            className="cursor-pointer rounded-full bg-white px-4 py-2 text-xs font-bold shadow-sm focus:outline-none focus:ring-2 focus:ring-brand dark:bg-slate-900"
          >
            <option value="">Todos los tipos</option>
            {EVENTO_TYPES.map((t) => (
              <option key={t} value={t}>
                {eventoTypeLabel[t]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <Card className="space-y-4 rounded-3xl border-0 bg-white p-6 shadow-lg dark:bg-slate-900 lg:col-span-3">
            <div className="flex items-center justify-between pb-2">
              <p className="text-sm font-semibold text-muted-foreground">
                {monthEvents.length} eventos vigentes este mes
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const now = new Date()
                    setCurrentMonth(now.getMonth())
                    setCurrentYear(now.getFullYear())
                  }}
                  className="cursor-pointer rounded-full border-0 bg-slate-100 text-xs font-bold hover:bg-slate-200 dark:bg-slate-800"
                >
                  Hoy
                </Button>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handlePrevMonth}
                    aria-label="Mes anterior"
                    className="h-8 w-8 cursor-pointer rounded-full border-0 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800"
                  >
                    <ChevronLeft size={16} />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleNextMonth}
                    aria-label="Mes siguiente"
                    className="h-8 w-8 cursor-pointer rounded-full border-0 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800"
                  >
                    <ChevronRight size={16} />
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-7 text-center font-sans text-xs font-bold text-slate-400">
              {DAYS_OF_WEEK.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {Array.from({ length: firstDayIndex }).map((_, idx) => (
                <div key={`empty-${idx}`} className="min-h-22.5 p-2" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1
                const dayEvents = eventsByDay[dayNum] ?? []
                const isToday =
                  dayNum === today.getDate() &&
                  currentMonth === today.getMonth() &&
                  currentYear === today.getFullYear()

                return (
                  <div
                    key={`day-${dayNum}`}
                    className={`min-h-25 flex min-w-0 flex-col justify-between rounded-2xl p-1 transition sm:p-2 ${
                      dayEvents.length > 0
                        ? 'bg-brand-night text-white'
                        : isToday
                          ? 'bg-brand/10 ring-2 ring-brand'
                          : 'bg-stone-100 dark:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                          isToday
                            ? 'bg-brand-accent text-brand-night'
                            : dayEvents.length > 0
                              ? 'text-white'
                              : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {dayNum}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="text-[10px] font-bold text-brand-accent">
                          {dayEvents.length}{' '}
                          <span className="max-sm:sr-only">
                            {dayEvents.length === 1 ? 'evento' : 'eventos'}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 space-y-1 overflow-y-auto max-h-18.75">
                      {dayEvents.map((evt) => (
                        <button
                          type="button"
                          key={evt.id}
                          onClick={() => navigate(`/publico/eventos/${evt.id}`)}
                          title={`${evt.name} (${eventoTypeLabel[evt.type]})`}
                          className="block w-full cursor-pointer truncate rounded-lg bg-white/15 px-1.5 py-1 text-left text-[11px] font-bold text-white hover:bg-white/25"
                        >
                          {evt.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          <div className="space-y-6">
            <Card className="rounded-3xl border-0 bg-white p-5 shadow-lg dark:bg-slate-900">
              <h3 className="font-sans text-base font-bold text-slate-900 dark:text-white mb-3">
                Eventos de {MONTH_NAMES[currentMonth]}
              </h3>

              {monthEvents.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center font-medium">
                  No hay eventos vigentes en este mes.
                </p>
              ) : (
                <div className="max-h-125 space-y-3 overflow-y-auto pr-1">
                  {monthEvents.map((evt) => (
                    <div key={evt.id} className="rounded-2xl bg-stone-100 p-4 dark:bg-slate-800/60">
                      <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-brand dark:bg-slate-900 dark:text-brand-accent">
                        {formatDateRange(evt.startDate, evt.endDate)}
                      </span>
                      <h4 className="mt-2 font-sans text-sm font-bold text-slate-900 dark:text-white">
                        {evt.name}
                      </h4>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {eventoTypeLabel[evt.type]}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        className="mt-3 rounded-full"
                        onClick={() => navigate(`/publico/eventos/${evt.id}`)}
                      >
                        Registrarme
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
