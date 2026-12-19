import { Calendar, ChevronRight } from 'lucide-react'
import type { DoorEventResponse } from '@/api/types'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { formatDateRange } from '@/lib/format'

/**
 * Los eventos de entre ayer y mañana, para fijar el terminal a uno (spec convocatorias/10 §4).
 * Nunca hay uno elegido por defecto: quien toma el terminal lo elige a sabiendas.
 */
export function EventPicker({
  events,
  isLoading,
  error,
  currentId,
  onPick,
  onCancel,
}: {
  events: DoorEventResponse[] | undefined
  isLoading: boolean
  error: unknown
  currentId: string | null
  onPick: (event: DoorEventResponse) => void
  /** Solo si ya hay un evento elegido al que volver. */
  onCancel?: () => void
}) {
  return (
    <section className="space-y-4 px-1">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
            <Calendar className="h-5 w-5 text-brand" />
            Elige tu evento
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Escaneas con este celular; puedes cambiar luego.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            Volver
          </button>
        )}
      </div>
      {isLoading ? (
        <Spinner />
      ) : error != null ? (
        <ErrorNote error={error} />
      ) : !events?.length ? (
        <p className="text-xs text-slate-500 py-6 text-center">
          No hay eventos entre ayer y mañana. El terminal solo ofrece los eventos de estos días.
        </p>
      ) : (
        <ul className="space-y-2">
          {events.map((ev) => (
            <li key={ev.id}>
              <button
                type="button"
                onClick={() => onPick(ev)}
                className={`w-full text-left p-4 rounded-2xl bg-white shadow-sm flex items-center justify-between gap-2 cursor-pointer transition-shadow hover:shadow-md ${
                  ev.id === currentId ? 'ring-2 ring-brand' : ''
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-slate-900">{ev.name}</span>
                  <span className="block text-[11px] text-slate-500">
                    {formatDateRange(ev.startDate, ev.endDate)}
                    {ev.cities.length > 0 && ` • ${ev.cities.map((c) => c.name).join(', ')}`}
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
