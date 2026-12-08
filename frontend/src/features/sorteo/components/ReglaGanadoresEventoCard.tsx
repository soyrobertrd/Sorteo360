import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type { RaffleListItem } from '@/api/types'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { raffleKeys } from '../hooks'
import { toUpdateRaffleRequest } from '../raffleRequest'

export type EstadoVinculoEvento = 'todos' | 'ninguno' | 'mezclado' | 'vacio'

/** Resume si los sorteos de un evento están todos vinculados, ninguno o mezclado. */
export function estadoVinculoEvento(
  eventoId: string,
  sorteos: readonly Pick<RaffleListItem, 'linkedEventId'>[],
): EstadoVinculoEvento {
  if (sorteos.length === 0) return 'vacio'
  const vinculados = sorteos.filter((s) => s.linkedEventId === eventoId).length
  if (vinculados === sorteos.length) return 'todos'
  if (vinculados === 0) return 'ninguno'
  return 'mezclado'
}

const ETIQUETA_ESTADO: Record<Exclude<EstadoVinculoEvento, 'vacio'>, string> = {
  todos: 'Todos los sorteos están vinculados',
  ninguno: 'Ningún sorteo está vinculado',
  mezclado: 'Mezclado (unos sorteos están vinculados y otros no)',
}

interface ReglaGanadoresEventoCardProps {
  eventoId: string
  sorteos: RaffleListItem[]
  canWrite: boolean
}

/**
 * Regla por evento para decidir si la misma persona puede ganar en más de un sorteo del evento
 * (por ejemplo, salón A y salón B). Aplica `linkedEventId` a todos los sorteos en borrador.
 */
export function ReglaGanadoresEventoCard({
  eventoId,
  sorteos,
  canWrite,
}: ReglaGanadoresEventoCardProps) {
  const queryClient = useQueryClient()
  const [noCambiados, setNoCambiados] = useState<string[]>([])
  const estado = estadoVinculoEvento(eventoId, sorteos)

  const aplicar = useMutation({
    mutationFn: async (vincular: boolean) => {
      const linkedEventId = vincular ? eventoId : null
      const omitidos: string[] = []
      let actualizados = 0

      for (const s of sorteos) {
        if (s.state !== 'draft') {
          omitidos.push(s.eventName)
          continue
        }
        if ((s.linkedEventId ?? null) === linkedEventId) continue
        const actual = await api.getRaffle(s.eventId)
        await api.updateRaffle(s.eventId, toUpdateRaffleRequest(actual, { linkedEventId }))
        actualizados += 1
      }

      return { vincular, actualizados, omitidos }
    },
    onSuccess: async ({ vincular, actualizados, omitidos }) => {
      setNoCambiados(omitidos)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: raffleKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['eventos'] }),
      ])
      if (omitidos.length > 0 && actualizados > 0) {
        toast.warning(
          `Regla aplicada a ${actualizados} sorteo(s). No se pudieron cambiar porque no están en borrador: ${omitidos.join(', ')}.`,
        )
      } else if (omitidos.length > 0) {
        toast.warning(
          `No se pudo cambiar porque no están en borrador: ${omitidos.join(', ')}.`,
        )
      } else {
        toast.success(
          vincular
            ? 'Regla aplicada: quien gana en un sorteo no participa en los demás.'
            : 'Regla aplicada: la misma persona puede ganar en más de un sorteo.',
        )
      }
    },
  })

  if (estado === 'vacio') return null

  return (
    <Card className="space-y-3 border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-brand" aria-hidden />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Ganadores entre sorteos del evento
          </h2>
        </div>
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          {ETIQUETA_ESTADO[estado]}
        </span>
      </div>

      <fieldset disabled={!canWrite || aplicar.isPending} className="space-y-2">
        <legend className="sr-only">Regla de ganadores entre sorteos del evento</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors ${
              estado === 'todos'
                ? 'border-brand bg-brand/5'
                : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
            }`}
          >
            <input
              type="radio"
              name={`regla-ganadores-${eventoId}`}
              className="mt-0.5"
              checked={estado === 'todos'}
              onChange={() => aplicar.mutate(true)}
            />
            <span>
              <span className="block font-semibold text-slate-900 dark:text-white">
                Quien gana en un sorteo no participa en los demás (recomendado)
              </span>
              <span className="block text-xs text-slate-600 dark:text-slate-300">
                Aplica un premio por persona en todos los sorteos en borrador del evento.
              </span>
            </span>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors ${
              estado === 'ninguno'
                ? 'border-brand bg-brand/5'
                : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
            }`}
          >
            <input
              type="radio"
              name={`regla-ganadores-${eventoId}`}
              className="mt-0.5"
              checked={estado === 'ninguno'}
              onChange={() => aplicar.mutate(false)}
            />
            <span>
              <span className="block font-semibold text-slate-900 dark:text-white">
                Puede ganar en más de un sorteo
              </span>
              <span className="block text-xs text-slate-600 dark:text-slate-300">
                Cada sorteo corre por separado; quien gana en uno sigue en la tómbola de los demás.
              </span>
            </span>
          </label>
        </div>
      </fieldset>

      {noCambiados.length > 0 && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
        >
          Solo se cambia en sorteos en borrador. No se modificaron: {noCambiados.join(', ')}.
        </p>
      )}

      {aplicar.error != null && <ErrorNote error={aplicar.error} />}
    </Card>
  )
}
