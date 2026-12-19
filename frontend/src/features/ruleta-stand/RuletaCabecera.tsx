import { useNavigate } from 'react-router-dom'
import { ExternalLink, Smartphone } from 'lucide-react'
import type { PrizeWheel } from '@/api/types'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { MenuItem } from '@/components/ui/MenuItem'
import { RowActionMenu } from '@/components/ui/RowActionMenu'
import { Tabs } from '@/components/ui/Tabs'

const secundario =
  'inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50'

/** Cabecera común de configurar y seguir una ruleta: una acción principal y el resto en el menú. */
export function RuletaCabecera({
  eventId,
  wheel,
  activa,
  onToggle,
}: {
  eventId: string
  wheel: PrizeWheel | null
  activa: 'configurar' | 'seguimiento'
  onToggle: () => void
}) {
  const navigate = useNavigate()
  const sinPremios = !wheel?.segments.some(
    (s) => (s.category === 'strong' || s.category === 'promo') && s.remainingStock > 0,
  )
  return (
    <div className="space-y-2">
      <Breadcrumbs
        items={[
          { label: 'Eventos', to: '/eventos' },
          { label: 'Evento', to: `/eventos/${eventId}` },
          { label: 'Ruleta de stand' },
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {wheel?.name ?? 'Nueva ruleta'}
          </h1>
          {wheel && (
            <p
              className={`mt-1 inline-block rounded-md px-3 py-0.5 text-xs font-bold ${wheel.isOpen ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}
            >
              {wheel.isOpen ? 'Stand abierto' : 'Stand cerrado'}
            </p>
          )}
        </div>
        {wheel && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggle}
              disabled={wheel.isOpen || sinPremios}
              title={
                wheel.isOpen
                  ? 'El stand ya está abierto.'
                  : sinPremios
                    ? 'No quedan premios en inventario: agrega unidades y guarda.'
                    : 'Permite girar en este stand.'
              }
              className={`${secundario} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              Abrir stand
            </button>
            <button
              type="button"
              // En su propia ventana, como el proyector: se arrastra a la pantalla del stand.
              onClick={() =>
                window.open(`/ruleta/${wheel.id}`, 'sorteo360-ruleta', 'width=1366,height=768')
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-95"
            >
              <ExternalLink className="h-4 w-4" />
              Lanzar ruleta
            </button>
            <RowActionMenu texto="Acciones" label="Acciones del stand">
              <MenuItem onClick={() => navigate(`/ruleta/${wheel.id}/control`)}>
                <Smartphone className="h-4 w-4" /> Control móvil
              </MenuItem>
              {wheel.isOpen && <MenuItem onClick={onToggle}>Cerrar stand</MenuItem>}
            </RowActionMenu>
          </div>
        )}
      </div>
      {wheel && (
        <Tabs
          variant="underline"
          value={activa}
          onChange={(tab) =>
            navigate(
              tab === 'seguimiento'
                ? `/eventos/${eventId}/ruleta/${wheel.id}/seguimiento`
                : `/eventos/${eventId}/ruleta`,
            )
          }
          items={[
            { key: 'configurar', label: 'Configurar' },
            { key: 'seguimiento', label: 'Seguimiento' },
          ]}
        />
      )}
    </div>
  )
}
