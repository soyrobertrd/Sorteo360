import { IconoRuleta } from '@/components/icons/sorteo360'
import { Card } from '@/components/ui/Card'
import type { RaffleResponse } from '@/api/types'
import type { RaffleChanges } from '../raffleRequest'
import { muestraSeccion } from '../tiposDeSorteo'

interface ModalidadesSorteoCardProps {
  sorteo: RaffleResponse
  disabled: boolean
  title?: string
  onChange: (changes: RaffleChanges) => void
}

/**
 * Las tres modalidades opcionales del sorteo. Todas nacen apagadas: encenderlas solo muestra sus
 * campos en las rondas y los premios, y rigen desde el próximo premio sorteado.
 */
export function ModalidadesSorteoCard({
  sorteo,
  disabled,
  title,
  onChange,
}: ModalidadesSorteoCardProps) {
  return (
    <Card className="p-6 bg-white dark:bg-card border border-slate-200 dark:border-slate-800 space-y-4">
      <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        <IconoRuleta className="w-5 h-5 text-blue-600 dark:text-blue-400" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Modalidades de sorteo (opcionales)
        </h3>
      </div>

      <div className="space-y-4">
        {muestraSeccion(sorteo.kind, 'rondas') && (
          <label className="flex items-start gap-3 cursor-pointer" title={title}>
            <input
              type="checkbox"
              checked={sorteo.segmentedRounds ?? false}
              disabled={disabled}
              onChange={(e) => onChange({ segmentedRounds: e.target.checked })}
              className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <div>
              <span className="text-sm font-bold text-slate-900 dark:text-white block">
                Rondas por segmento
              </span>
              <span className="text-xs text-slate-500 block">
                Cada ronda puede limitar su tómbola a un departamento, ubicación o empresa del
                padrón (por ejemplo, «Ronda Región Norte»). Se configura al editar la ronda.
              </span>
            </div>
          </label>
        )}

        {muestraSeccion(sorteo.kind, 'suplentes') && (
          <div className="flex items-start gap-3" title={title}>
            <select
              aria-label="Suplentes por premio"
              value={sorteo.alternatesPerPrize ?? 0}
              disabled={disabled}
              onChange={(e) => onChange({ alternatesPerPrize: Number(e.target.value) })}
              className="mt-0.5 rounded-md border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value={0}>No</option>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
            <div>
              <span className="text-sm font-bold text-slate-900 dark:text-white block">
                Suplentes por premio
              </span>
              <span className="text-xs text-slate-500 block">
                Junto con el ganador salen sus suplentes. Si se anula al ganador, el siguiente
                sorteo del premio pasa al primer suplente que siga elegible, sin volver a girar.
              </span>
            </div>
          </div>
        )}

        <label className="flex items-start gap-3 cursor-pointer" title={title}>
          <input
            type="checkbox"
            checked={sorteo.groupPrizes ?? false}
            disabled={disabled}
            onChange={(e) => onChange({ groupPrizes: e.target.checked })}
            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
          <div>
            <span className="text-sm font-bold text-slate-900 dark:text-white block">
              Premios grupales
            </span>
            <span className="text-xs text-slate-500 block">
              Un premio puede ganarlo un departamento, ubicación o empresa completa (por ejemplo,
              «Cena para el equipo»). Cada grupo tiene la misma probabilidad y un integrante al azar
              lo recibe en su nombre. Se marca al crear el premio.
            </span>
          </div>
        </label>

        {sorteo.state === 'in_progress' && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Un cambio aplica desde el próximo premio sorteado.
          </p>
        )}
      </div>
    </Card>
  )
}
