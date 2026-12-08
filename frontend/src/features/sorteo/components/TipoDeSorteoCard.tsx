import type { RaffleKind, RaffleResponse, UpdateRaffleRequest } from '@/api/types'
import { Card } from '@/components/ui/Card'
import { TIPOS_DE_SORTEO, tipoDeSorteo } from '../tiposDeSorteo'

/**
 * El tipo de sorteo, arriba de la configuración: cambiarlo aplica su configuración de partida y
 * decide qué secciones de abajo se muestran. Se cambia solo en borrador: al iniciar, el bombo se
 * congela con las reglas que tenía.
 */
export function TipoDeSorteoCard({
  sorteo,
  canEdit,
  onSave,
}: {
  sorteo: RaffleResponse
  canEdit: boolean
  onSave: (cambios: Partial<UpdateRaffleRequest>) => void
}) {
  const actual = tipoDeSorteo(sorteo.kind)
  const editable = canEdit && sorteo.state === 'draft'
  return (
    <Card className="space-y-3 border border-slate-200 p-5 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Tipo de sorteo</h3>
        <select
          aria-label="Tipo de sorteo"
          value={sorteo.kind ?? ''}
          disabled={!editable}
          onChange={(e) => {
            const t = tipoDeSorteo(e.target.value)
            if (t) onSave({ kind: t.kind as RaffleKind, ...t.ajustes })
          }}
          className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          {!actual && <option value="">Personalizado</option>}
          {TIPOS_DE_SORTEO.map((t) => (
            <option key={t.kind} value={t.kind}>
              {t.nombre}
            </option>
          ))}
        </select>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {actual
          ? `${actual.descripcion} Participan: ${actual.participan.toLowerCase()}.`
          : 'Sin tipo: se muestran todas las opciones. Elegir uno aplica su configuración.'}
      </p>
      {!editable && canEdit && (
        <p className="text-xs text-slate-500">El tipo se cambia con el sorteo en borrador.</p>
      )}
    </Card>
  )
}
