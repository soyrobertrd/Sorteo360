import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { api } from '@/api'
import type { RaffleEligibilityMode, RaffleResponse } from '@/api/types'
import { Card } from '@/components/ui/Card'
import type { RaffleChanges } from '../raffleRequest'

const MODOS: { valor: RaffleEligibilityMode; etiqueta: string }[] = [
  { valor: 'event', etiqueta: 'La regla del evento (todo el padrón o quien entró)' },
  { valor: 'sessions_checked_in', etiqueta: 'Quien entró a ciertas sesiones' },
  { valor: 'sessions_registered', etiqueta: 'Inscritos en ciertas sesiones' },
  { valor: 'doors', etiqueta: 'Quien entró por ciertas puertas' },
]

/**
 * Quiénes participan en este sorteo cuando el evento tiene sesiones o puertas: por ejemplo, el
 * sorteo de una conferencia solo entre quienes entraron a ella. Rige desde el próximo giro.
 */
export function QuienesParticipanCard({
  sorteo,
  canEdit,
  onSave,
}: {
  sorteo: RaffleResponse
  canEdit: boolean
  onSave: (changes: RaffleChanges) => void
}) {
  const modo: RaffleEligibilityMode = sorteo.eligibilityMode ?? 'event'
  const elegidos = new Set(sorteo.eligibilityIds ?? [])
  const { data: sesiones } = useQuery({
    queryKey: ['sesiones', sorteo.eventId],
    queryFn: () => api.listSessions(sorteo.eventId),
  })
  const { data: puertas } = useQuery({
    queryKey: ['puertas', sorteo.eventId],
    queryFn: () => api.listDoors(sorteo.eventId),
  })
  const opciones =
    modo === 'doors'
      ? (puertas ?? []).map((d) => ({ id: d.id, nombre: d.name }))
      : modo === 'event'
        ? []
        : (sesiones ?? []).filter((x) => !x.cancelled).map((x) => ({ id: x.id, nombre: x.name }))
  if ((sesiones ?? []).length === 0 && (puertas ?? []).length === 0 && modo === 'event') return null

  const cambiarModo = (nuevo: RaffleEligibilityMode) => {
    if (nuevo === 'event') {
      onSave({ eligibilityMode: 'event', eligibilityIds: [] })
      return
    }
    // El servicio pide al menos una: arranca con la primera, y se ajusta con las casillas.
    const primera = nuevo === 'doors' ? puertas?.[0]?.id : sesiones?.find((x) => !x.cancelled)?.id
    if (primera) onSave({ eligibilityMode: nuevo, eligibilityIds: [primera] })
  }

  const alternar = (id: string) => {
    const siguiente = new Set(elegidos)
    if (siguiente.has(id)) siguiente.delete(id)
    else siguiente.add(id)
    if (siguiente.size > 0) onSave({ eligibilityMode: modo, eligibilityIds: [...siguiente] })
  }

  return (
    <Card className="space-y-3 border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-card">
      <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
        <Users className="h-5 w-5 text-brand" aria-hidden /> Quiénes participan
      </h3>
      <select
        aria-label="Quiénes participan"
        value={modo}
        disabled={!canEdit}
        onChange={(e) => cambiarModo(e.target.value as RaffleEligibilityMode)}
        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
      >
        {MODOS.map((m) => (
          <option key={m.valor} value={m.valor}>
            {m.etiqueta}
          </option>
        ))}
      </select>
      {opciones.length > 0 && (
        <fieldset className="space-y-1.5 text-sm">
          <legend className="sr-only">{modo === 'doors' ? 'Puertas' : 'Sesiones'}</legend>
          {opciones.map((o) => (
            <label key={o.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={elegidos.has(o.id)}
                onChange={() => alternar(o.id)}
              />
              {o.nombre}
            </label>
          ))}
        </fieldset>
      )}
    </Card>
  )
}
