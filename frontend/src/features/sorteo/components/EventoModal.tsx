import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import type { DatosEvento } from '../eventosPadre'

/**
 * El formulario del evento: crear (con lugar) o editar. Nombre y fecha de inicio son obligatorios;
 * la fecha de fin vale lo mismo que la de inicio si se deja vacía, y las horas son opcionales.
 */
export function EventoModal({
  titulo,
  inicial,
  conLugar,
  pendiente,
  error,
  textoBoton,
  onGuardar,
  onClose,
}: {
  titulo: string
  inicial: DatosEvento
  /** El lugar solo se pide al crear: después vive en la ciudad del evento. */
  conLugar: boolean
  pendiente: boolean
  error: unknown
  textoBoton: string
  onGuardar: (d: DatosEvento) => void
  onClose: () => void
}) {
  const [form, setForm] = useState(inicial)
  const set = (k: keyof DatosEvento) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const finAntes =
    form.fechaFin !== '' &&
    (form.fechaFin < form.fechaInicio ||
      (form.fechaFin === form.fechaInicio &&
        form.horaInicio !== '' &&
        form.horaFin !== '' &&
        form.horaFin <= form.horaInicio))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onGuardar(form)
  }
  return (
    <Modal title={titulo} onClose={onClose} width="sm:max-w-lg">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre del evento" required>
          <TextInput
            value={form.name}
            onChange={set('name')}
            placeholder="Ej. Fiesta de fin de año 2027"
            required
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha de inicio" required>
            <TextInput
              type="date"
              value={form.fechaInicio}
              onChange={set('fechaInicio')}
              required
            />
          </Field>
          <Field label="Hora de inicio">
            <TextInput type="time" value={form.horaInicio} onChange={set('horaInicio')} />
          </Field>
          <Field label="Fecha de fin">
            <TextInput
              type="date"
              value={form.fechaFin}
              min={form.fechaInicio}
              onChange={set('fechaFin')}
            />
          </Field>
          <Field label="Hora de fin">
            <TextInput type="time" value={form.horaFin} onChange={set('horaFin')} />
          </Field>
        </div>
        {finAntes && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            El fin tiene que ser después del inicio.
          </p>
        )}
        {conLugar && (
          <Field label="Lugar">
            <TextInput value={form.ciudad} onChange={set('ciudad')} placeholder="Santo Domingo" />
          </Field>
        )}
        <Field label="Descripción">
          <TextArea
            rows={3}
            value={form.descripcion}
            onChange={set('descripcion')}
            placeholder="Lo que tiene que saber quien se inscribe o trabaja en el evento."
          />
        </Field>
        {error != null && <ErrorNote error={error} />}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={pendiente || !form.name.trim() || finAntes}>
            {pendiente ? 'Guardando…' : textoBoton}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
