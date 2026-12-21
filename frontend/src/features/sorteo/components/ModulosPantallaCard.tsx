import { LayoutPanelTop } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Switch } from '@/components/ui/Switch'
import { conModulo, conTexto, moduloVisible, PANTALLAS, type DisenoPantalla } from '../diseno'
import { DisenoDeClienteSelector } from './DisenoDeClienteSelector'
import type { PantallaPropia } from '../pantallasEmpresa/registro'

const INPUT =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'

/**
 * Qué muestra cada pantalla del sorteo (proyector, segunda pantalla del premio) y qué dicen sus
 * textos. Sirve igual para la plantilla de la empresa y para un sorteo suelto.
 */
export function ModulosPantallaCard({
  diseno,
  canEdit,
  onChange,
  onUsarPlantilla,
  onAplicarCliente,
  pantallaPropia,
}: {
  diseno: DisenoPantalla
  canEdit: boolean
  onChange: (cambio: DisenoPantalla) => void
  /** En un sorteo: copia la plantilla de la empresa encima de su diseño. */
  onUsarPlantilla?: () => void
  /** Solo para el soporte de la plataforma: copia al sorteo el diseño de un cliente. */
  onAplicarCliente?: (displaySettings: Record<string, unknown>) => void
  /** La pantalla a la medida que la plataforma le asignó a la empresa, si tiene una. */
  pantallaPropia?: {
    definicion: PantallaPropia
    activa: boolean
    onToggle: (activa: boolean) => void
  }
}) {
  return (
    <Card className="space-y-4 border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-card">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <LayoutPanelTop className="h-5 w-5 text-brand" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Módulos de las pantallas
        </h3>
      </div>

      {onUsarPlantilla && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>
            La plantilla de la empresa se copia al crear el sorteo; cambiarla después no lo mueve.
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canEdit}
            onClick={onUsarPlantilla}
          >
            Usar el diseño de la empresa
          </Button>
        </div>
      )}

      {onAplicarCliente && (
        <DisenoDeClienteSelector canEdit={canEdit} onAplicar={onAplicarCliente} />
      )}

      {pantallaPropia && (
        <Switch
          checked={pantallaPropia.activa}
          onChange={pantallaPropia.onToggle}
          label={`Usar la pantalla a la medida: ${pantallaPropia.definicion.etiqueta}`}
          description="Diseñada para tu empresa. Respeta los módulos y textos de abajo."
          className={canEdit ? '' : 'pointer-events-none opacity-60'}
        />
      )}

      {PANTALLAS.map((p) => (
        <fieldset key={p.tipo} className="space-y-3" disabled={!canEdit}>
          <legend className="text-sm font-bold text-slate-900 dark:text-white">{p.etiqueta}</legend>
          <p className="text-xs text-slate-600 dark:text-slate-300">{p.descripcion}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {p.modulos.map((m) => (
              <Switch
                key={m.id}
                checked={moduloVisible(diseno, p.tipo, m.id)}
                onChange={(visible) => onChange(conModulo(diseno, p.tipo, m.id, visible))}
                label={m.etiqueta}
              />
            ))}
          </div>
          {p.textos.map((t) => (
            <Field key={t.id} label={t.etiqueta}>
              <input
                type="text"
                className={INPUT}
                maxLength={120}
                placeholder={t.porDefecto}
                defaultValue={diseno.modulos?.[p.tipo]?.textos?.[t.id] ?? ''}
                onBlur={(e) => {
                  if (e.target.value !== (diseno.modulos?.[p.tipo]?.textos?.[t.id] ?? ''))
                    onChange(conTexto(diseno, p.tipo, t.id, e.target.value))
                }}
              />
            </Field>
          ))}
        </fieldset>
      ))}
    </Card>
  )
}
