import { Clock } from 'lucide-react'
import { useState } from 'react'
import type { RaffleEarlyBirdMode, RaffleResponse } from '@/api/types'
import { Card } from '@/components/ui/Card'
import type { RaffleChanges } from '../raffleRequest'

const CAMPO =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800'

/** El valor de un `datetime-local`: la hora del navegador, sin zona. */
function aLocal(iso: string | null | undefined): string {
  if (!iso) return ''
  const fecha = new Date(iso)
  return new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

/** Premia llegar a tiempo: hora de corte, y solo puntuales o boletos dobles. Solo en borrador. */
export function PuntualidadCard({
  sorteo,
  canEdit,
  onSave,
}: {
  sorteo: RaffleResponse
  canEdit: boolean
  onSave: (changes: RaffleChanges) => void
}) {
  const guardado = sorteo.earlyBirdMode ?? 'off'
  const [hora, setHora] = useState(aLocal(sorteo.earlyBirdUntil))

  const guardar = (modo: RaffleEarlyBirdMode, valor: string) => {
    if (modo === 'off') onSave({ earlyBirdMode: 'off', earlyBirdUntil: null })
    else if (valor) onSave({ earlyBirdMode: modo, earlyBirdUntil: new Date(valor).toISOString() })
  }

  return (
    <Card className="space-y-3 border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-card">
      <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
        <Clock className="h-5 w-5 text-brand" aria-hidden /> Puntualidad
      </h3>
      <label className="block space-y-1 text-sm">
        <span>Hora de corte (check-in hasta)</span>
        <input
          type="datetime-local"
          value={hora}
          disabled={!canEdit}
          onChange={(e) => setHora(e.target.value)}
          onBlur={() =>
            guardado !== 'off' && hora !== aLocal(sorteo.earlyBirdUntil) && guardar(guardado, hora)
          }
          className={CAMPO}
        />
      </label>
      <select
        aria-label="Premio a la puntualidad"
        value={guardado}
        disabled={!canEdit || (!hora && guardado === 'off')}
        onChange={(e) => guardar(e.target.value as RaffleEarlyBirdMode, hora)}
        className={CAMPO}
      >
        <option value="off">Sin regla</option>
        <option value="only">Solo participan los puntuales</option>
        <option value="double">Los puntuales tienen boletos dobles</option>
      </select>
    </Card>
  )
}
