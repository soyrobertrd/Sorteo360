import { useState } from 'react'
import { Layers } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'
import { fieldError } from '@/lib/fieldErrors'
import { RAFFLE_GROUP_FIELDS, raffleGroupFieldLabel } from '@/lib/labels'
import type { RaffleGroupField } from '@/api/types'

/** El segmento de la ronda: solo entran a su tómbola quienes tienen ese valor en ese campo. */
export interface SegmentoRonda {
  field: RaffleGroupField
  value: string
}

interface ConfigurarRondaModalProps {
  numeroRonda: number
  initialNombre?: string
  initialDescripcion?: string
  /** Con la opción de rondas por segmento encendida se ofrece el segmento. */
  conSegmento?: boolean
  initialSegmento?: SegmentoRonda | null
  saving?: boolean
  error?: unknown
  onClose: () => void
  onSave: (nombre: string, descripcion?: string, segmento?: SegmentoRonda | null) => void
}

export function ConfigurarRondaModal({
  numeroRonda,
  initialNombre,
  initialDescripcion,
  conSegmento = false,
  initialSegmento,
  saving = false,
  error,
  onClose,
  onSave,
}: ConfigurarRondaModalProps) {
  const [nombre, setNombre] = useState(initialNombre || `Ronda ${numeroRonda}`)
  const [descripcion, setDescripcion] = useState(initialDescripcion || '')
  const [campo, setCampo] = useState<RaffleGroupField | ''>(initialSegmento?.field ?? '')
  const [valor, setValor] = useState(initialSegmento?.value ?? '')

  const handleSave = () => {
    if (!nombre.trim()) return
    // Apagada la opción, el segmento guardado se conserva tal cual.
    const segmento = conSegmento
      ? campo
        ? { field: campo, value: valor.trim() }
        : null
      : initialSegmento
    onSave(nombre.trim(), descripcion.trim() || undefined, segmento)
  }

  return (
    <Modal title={`Configurar Ronda ${numeroRonda}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Nombre de la ronda *" error={fieldError(error, 'Name')}>
          <TextInput
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder={`Ej: Ronda ${numeroRonda} — Premios de Bienvenida`}
          />
        </Field>

        <Field label="Descripción de la ronda (opcional)" error={fieldError(error, 'Description')}>
          <TextInput
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Ej: Sorteo de kits institucionales y obsequios a los primeros registrados."
          />
        </Field>

        {conSegmento && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field
              label="Segmento de la tómbola"
              error={fieldError(error, 'SegmentField')}
              hint="Solo participan en esta ronda quienes tengan este dato en el padrón."
            >
              <select
                value={campo}
                onChange={(e) => setCampo(e.target.value as RaffleGroupField | '')}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">Todo el padrón</option>
                {RAFFLE_GROUP_FIELDS.map((f) => (
                  <option key={f} value={f}>
                    {raffleGroupFieldLabel[f]}
                  </option>
                ))}
              </select>
            </Field>
            {campo && (
              <Field label="Valor *" error={fieldError(error, 'SegmentValue')}>
                <TextInput
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  maxLength={200}
                  placeholder="Ej: Región Norte"
                />
              </Field>
            )}
          </div>
        )}

        {error != null && <ErrorNote error={error} />}

        <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || (conSegmento && campo !== '' && !valor.trim())}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
          >
            <Layers className="w-4 h-4 mr-1" />
            Guardar Ronda
          </Button>
        </div>
      </div>
    </Modal>
  )
}
