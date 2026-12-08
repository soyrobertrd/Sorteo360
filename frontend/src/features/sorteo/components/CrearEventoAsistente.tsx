import { useState, type FormEvent } from 'react'
import type { EventoModulo } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/utils'
import type { DatosEvento, ExtrasEvento } from '../eventosPadre'
import { MODULOS, puertasIniciales, TIPOS_DE_EVENTO, tipoDeEvento } from '../tiposDeEvento'

const PASOS = ['Tipo', 'Datos', 'Qué vas a usar'] as const

/**
 * Crear un evento en tres pasos: el tipo (que propone qué usar), los datos y qué se activa, con
 * cuántas puertas y si los proveedores entran por la suya. Las puertas se crean de una vez.
 */
export function CrearEventoAsistente({
  pendiente,
  error,
  onCrear,
  onClose,
}: {
  pendiente: boolean
  error: unknown
  onCrear: (datos: DatosEvento, extras: ExtrasEvento) => void
  onClose: () => void
}) {
  const [paso, setPaso] = useState(0)
  const [tipo, setTipo] = useState(TIPOS_DE_EVENTO[0].type)
  const [datos, setDatos] = useState<DatosEvento>({
    name: '',
    fechaInicio: new Date().toISOString().slice(0, 10),
    horaInicio: '',
    fechaFin: '',
    horaFin: '',
    ciudad: '',
    descripcion: '',
  })
  const [enlace, setEnlace] = useState('')
  const [modulos, setModulos] = useState<EventoModulo[]>(TIPOS_DE_EVENTO[0].modulos)
  const [puertas, setPuertas] = useState(TIPOS_DE_EVENTO[0].puertas)
  const [proveedoresAparte, setProveedoresAparte] = useState(TIPOS_DE_EVENTO[0].proveedoresAparte)
  const actual = tipoDeEvento(tipo)

  const elegirTipo = (t: typeof tipo) => {
    const def = tipoDeEvento(t)
    setTipo(t)
    setModulos(def.modulos)
    setPuertas(def.puertas || 1)
    setProveedoresAparte(def.proveedoresAparte)
  }
  const set = (k: keyof DatosEvento) => (e: { target: { value: string } }) =>
    setDatos((d) => ({ ...d, [k]: e.target.value }))
  const alternar = (m: EventoModulo) =>
    setModulos((ms) => {
      if (ms.includes(m)) {
        const siguientes = ms.filter((x) => x !== m)
        return m === 'access' ? siguientes.filter((x) => x !== 'walk_ins') : siguientes
      }
      return [...ms, m]
    })

  const conEntrada = modulos.includes('access')
  const conProveedores = modulos.includes('vendors')
  const aparte = conEntrada && conProveedores && proveedoresAparte
  const nuevasPuertas = conEntrada ? puertasIniciales(puertas, aparte) : []
  const finAntes =
    datos.fechaFin !== '' &&
    (datos.fechaFin < datos.fechaInicio ||
      (datos.fechaFin === datos.fechaInicio &&
        datos.horaInicio !== '' &&
        datos.horaFin !== '' &&
        datos.horaFin <= datos.horaInicio))
  const datosListos = datos.name.trim() !== '' && datos.fechaInicio !== '' && !finAntes

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (paso < PASOS.length - 1) {
      if (paso === 1 && !datosListos) return
      setPaso(paso + 1)
      return
    }
    onCrear(datos, { type: tipo, modules: modulos, enlace, puertas: nuevasPuertas })
  }

  return (
    <Modal title="Nuevo evento" onClose={onClose} width="sm:max-w-2xl">
      <form onSubmit={submit} className="space-y-5">
        <ol aria-label="Pasos" className="flex gap-2 text-sm">
          {PASOS.map((p, i) => (
            <li
              key={p}
              aria-current={i === paso ? 'step' : undefined}
              className={cn(
                'flex-1 border-b-2 pb-1.5',
                i === paso
                  ? 'border-brand font-semibold text-slate-900 dark:text-white'
                  : i < paso
                    ? 'border-slate-400 text-slate-600 dark:text-slate-300'
                    : 'border-slate-200 text-slate-400 dark:border-slate-700',
              )}
            >
              {i + 1}. {p}
            </li>
          ))}
        </ol>

        {paso === 0 && (
          <fieldset>
            <legend className="mb-3 text-sm text-slate-600 dark:text-slate-300">
              El tipo propone qué usar; lo cambias en el último paso.
            </legend>
            <div className="grid max-h-[50vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
              {TIPOS_DE_EVENTO.map((t) => (
                <label
                  key={t.type}
                  className={cn(
                    'flex cursor-pointer gap-3 rounded-lg border p-3 text-sm transition-colors',
                    tipo === t.type
                      ? 'border-brand bg-brand/5'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-700',
                  )}
                >
                  <input
                    type="radio"
                    name="tipo"
                    value={t.type}
                    checked={tipo === t.type}
                    onChange={() => elegirTipo(t.type)}
                    className="mt-1"
                  />
                  <span>
                    <span className="block font-semibold text-slate-900 dark:text-white">
                      {t.nombre}
                    </span>
                    <span className="block text-slate-600 dark:text-slate-300">
                      {t.descripcion}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {paso === 1 && (
          <div className="space-y-4">
            <Field label="Nombre del evento" required>
              <TextInput
                value={datos.name}
                onChange={set('name')}
                placeholder={`Ej. ${actual.nombre} 2027`}
                required
                autoFocus
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Fecha de inicio" required>
                <TextInput
                  type="date"
                  value={datos.fechaInicio}
                  onChange={set('fechaInicio')}
                  required
                />
              </Field>
              <Field label="Hora de inicio">
                <TextInput type="time" value={datos.horaInicio} onChange={set('horaInicio')} />
              </Field>
              <Field label="Fecha de fin">
                <TextInput
                  type="date"
                  value={datos.fechaFin}
                  min={datos.fechaInicio}
                  onChange={set('fechaFin')}
                />
              </Field>
              <Field label="Hora de fin">
                <TextInput type="time" value={datos.horaFin} onChange={set('horaFin')} />
              </Field>
            </div>
            {finAntes && (
              <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                El fin tiene que ser después del inicio.
              </p>
            )}
            {actual.enLinea ? (
              <Field label="Enlace de la transmisión">
                <TextInput
                  type="url"
                  value={enlace}
                  onChange={(e) => setEnlace(e.target.value)}
                  placeholder="https://"
                />
              </Field>
            ) : (
              <Field label="Lugar">
                <TextInput
                  value={datos.ciudad}
                  onChange={set('ciudad')}
                  placeholder="Santo Domingo"
                />
              </Field>
            )}
            <Field label="Descripción">
              <TextArea rows={3} value={datos.descripcion} onChange={set('descripcion')} />
            </Field>
          </div>
        )}

        {paso === 2 && (
          <div className="space-y-4 text-sm">
            <fieldset className="space-y-2">
              <legend className="mb-1 text-slate-600 dark:text-slate-300">
                Siempre está la lista de participantes. ¿Qué más necesita{' '}
                {datos.name || 'el evento'}?
              </legend>
              {MODULOS.filter((m) => m.clave !== 'walk_ins').map((m) => (
                <label
                  key={m.clave}
                  className="flex gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={modulos.includes(m.clave)}
                    onChange={() => alternar(m.clave)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="block font-semibold text-slate-900 dark:text-white">
                      {m.nombre}
                    </span>
                    <span className="block text-slate-600 dark:text-slate-300">
                      {m.descripcion}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>

            {conEntrada && (
              <div className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-900">
                {(() => {
                  const walkIns = MODULOS.find((m) => m.clave === 'walk_ins')!
                  return (
                    <label className="flex gap-3 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950">
                      <input
                        type="checkbox"
                        checked={modulos.includes('walk_ins')}
                        onChange={() => alternar('walk_ins')}
                        className="mt-0.5"
                      />
                      <span>
                        <span className="block font-semibold text-slate-900 dark:text-white">
                          {walkIns.nombre}
                        </span>
                        <span className="block text-slate-600 dark:text-slate-300">
                          {walkIns.descripcion}
                        </span>
                      </span>
                    </label>
                  )
                })()}
                <Field label="Entradas para participantes">
                  <TextInput
                    type="number"
                    min={1}
                    max={10}
                    inputMode="numeric"
                    value={puertas}
                    onChange={(e) =>
                      setPuertas(Math.min(10, Math.max(1, Number(e.target.value) || 1)))
                    }
                    className="w-24"
                  />
                </Field>
                {conProveedores && (
                  <fieldset className="space-y-1">
                    <legend className="mb-1 font-semibold">Los proveedores entran por</legend>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="proveedores"
                        checked={proveedoresAparte}
                        onChange={() => setProveedoresAparte(true)}
                      />
                      Su propia puerta (la de participantes no los deja entrar)
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="proveedores"
                        checked={!proveedoresAparte}
                        onChange={() => setProveedoresAparte(false)}
                      />
                      Las mismas puertas que los participantes
                    </label>
                  </fieldset>
                )}
                <p className="text-slate-600 dark:text-slate-300">
                  Se crean: {nuevasPuertas.map((p) => p.name).join(', ')}. Las renombras o agregas
                  más en la pestaña Puertas.
                </p>
              </div>
            )}
          </div>
        )}

        {error != null && <ErrorNote error={error} />}
        <div className="flex justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            onClick={() => (paso === 0 ? onClose() : setPaso(paso - 1))}
          >
            {paso === 0 ? 'Cancelar' : 'Atrás'}
          </Button>
          <Button type="submit" disabled={pendiente || (paso === 1 && !datosListos)}>
            {paso < PASOS.length - 1 ? 'Siguiente' : pendiente ? 'Creando…' : 'Crear evento'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
