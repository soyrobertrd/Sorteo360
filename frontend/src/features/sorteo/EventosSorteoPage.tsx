import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarDays, Plus } from 'lucide-react'
import { IconoEvento } from '@/components/icons/sorteo360'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { formatDate } from '@/lib/format'
import { useCrearEvento, useEventosConSorteos } from './eventosPadre'

/**
 * `/sorteo/eventos`: los eventos que agrupan sorteos. Los sorteos de un evento comparten su lista
 * de participantes y su check-in, y por defecto no repiten ganadores entre sí.
 */
export function EventosSorteoPage() {
  const navigate = useNavigate()
  const { data, isLoading, error } = useEventosConSorteos()
  const canWrite = useCan(ROLES.rafflesWrite).allowed
  const [creando, setCreando] = useState(false)

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Rifas en vivo', to: '/sorteo' }, { label: 'Eventos' }]} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-sans text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Eventos
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            Un evento reúne varios sorteos con la misma lista de participantes: se carga una vez, la
            entrada se registra una vez y quien gana en uno no vuelve a ganar en los demás.
          </p>
        </div>
        {canWrite && (
          <Button type="button" onClick={() => setCreando(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Nuevo evento
          </Button>
        )}
      </div>

      {error != null && <ErrorNote error={error} />}
      {isLoading ? (
        <Spinner label="Cargando eventos…" />
      ) : data && data.length === 0 ? (
        <Card className="border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
          Todavía no hay eventos. Crea uno para agrupar sus sorteos.
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map(({ evento, sorteos }) => (
            <li key={evento.id}>
              <Link
                to={`/sorteo/eventos/${evento.id}`}
                className="block h-full rounded-xl border border-slate-200 bg-card p-5 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-brand dark:border-slate-800"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-brand-deep dark:text-blue-300">
                    <IconoEvento size={20} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate font-bold text-slate-900 dark:text-white">
                      {evento.name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                      {formatDate(evento.startDate)}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">
                  {sorteos.length === 0
                    ? 'Sin sorteos todavía'
                    : sorteos.length === 1
                      ? '1 sorteo'
                      : `${sorteos.length} sorteos`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {creando && (
        <NuevoEventoModal
          onClose={() => setCreando(false)}
          onCreated={(id) => {
            setCreando(false)
            navigate(`/sorteo/eventos/${id}`)
          }}
        />
      )}
    </div>
  )
}

function NuevoEventoModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (id: string) => void
}) {
  const crear = useCrearEvento()
  const [form, setForm] = useState({
    name: '',
    fecha: new Date().toISOString().slice(0, 10),
    ciudad: '',
  })
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    crear.mutate(form, { onSuccess: onCreated })
  }
  return (
    <Modal title="Nuevo evento" onClose={onClose} width="sm:max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre del evento" required>
          <TextInput
            value={form.name}
            onChange={set('name')}
            placeholder="Ej. Fiesta de fin de año 2027"
            required
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Fecha" required>
            <TextInput type="date" value={form.fecha} onChange={set('fecha')} required />
          </Field>
          <Field label="Lugar">
            <TextInput value={form.ciudad} onChange={set('ciudad')} placeholder="Santo Domingo" />
          </Field>
        </div>
        {crear.error != null && <ErrorNote error={crear.error} />}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={crear.isPending || !form.name.trim()}>
            {crear.isPending ? 'Creando…' : 'Crear evento'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
