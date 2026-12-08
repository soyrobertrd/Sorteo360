import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plug } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type {
  ConnectorAuth,
  ConnectorInput,
  ConnectorKind,
  ConnectorTestResult,
  EventConnector,
} from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, Select, TextInput } from '@/components/ui/Field'
import { errorMessage } from '@/lib/errorMessage'

const TEXTOS: Record<ConnectorKind, { titulo: string; ayuda: string; url: string }> = {
  lookup: {
    titulo: 'Consulta por código',
    ayuda:
      'Cuando la puerta lee un código que no está en la lista, pregunta aquí y, si el sistema del cliente conoce a la persona, la agrega y la deja entrar.',
    url: 'https://sistema.cliente.do/api/personas/{id}',
  },
  roster_url: {
    titulo: 'Lista por enlace',
    ayuda:
      'Trae la lista completa (JSON o CSV) desde un enlace y la suma a la del evento, sin borrar a nadie.',
    url: 'https://sistema.cliente.do/exportes/empleados.csv',
  },
}

const AUTH: { valor: ConnectorAuth; etiqueta: string }[] = [
  { valor: 'none', etiqueta: 'Sin credenciales' },
  { valor: 'api_key', etiqueta: 'API key en una cabecera' },
  { valor: 'bearer', etiqueta: 'Token Bearer' },
  { valor: 'basic', etiqueta: 'Usuario y contraseña (usuario:clave)' },
]

const CAMPOS = [
  ['listPath', 'Dónde está la lista', 'data.empleados (vacío: la raíz)'],
  ['name', 'Nombre', 'nombre_completo'],
  ['id', 'ID', 'cedula'],
  ['email', 'Correo', 'correo'],
  ['department', 'Departamento', 'area'],
  ['location', 'Ubicación', 'sucursal'],
  ['company', 'Empresa', 'empresa'],
] as const

type Formulario = Omit<ConnectorInput, 'secret' | 'mapping' | 'intervalMinutes'> & {
  secret: string
  intervalMinutes: string
  mapping: Record<(typeof CAMPOS)[number][0], string>
}

const vacio = (c?: EventConnector): Formulario => ({
  urlTemplate: c?.urlTemplate ?? '',
  authType: c?.authType ?? 'none',
  authHeaderName: c?.authHeaderName ?? '',
  secret: '',
  intervalMinutes: c?.intervalMinutes?.toString() ?? '',
  mapping: {
    listPath: c?.mapping.listPath ?? '',
    name: c?.mapping.name ?? '',
    id: c?.mapping.id ?? '',
    email: c?.mapping.email ?? '',
    department: c?.mapping.department ?? '',
    location: c?.mapping.location ?? '',
    company: c?.mapping.company ?? '',
  },
})

const nulo = (s: string) => s.trim() || null

/**
 * Las conexiones del evento con el sistema del cliente, sin programar: dónde preguntar, con qué
 * credencial y dónde está cada dato en la respuesta. El secreto se escribe pero nunca se muestra.
 */
export function ConexionesCard({ eventId }: { eventId: string }) {
  const { data: conexiones } = useQuery({
    queryKey: ['conexiones', eventId],
    queryFn: () => api.listConnectors(eventId),
  })
  return (
    <Card className="space-y-4 border border-slate-200 p-5 dark:border-slate-800">
      <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
        <Plug className="h-5 w-5 text-brand" aria-hidden /> Conexión con el sistema del cliente
      </h3>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        Para recibir avisos del sistema del cliente (altas, entradas) usa los webhooks del padrón.
      </p>
      {(['lookup', 'roster_url'] as const).map((kind) => (
        <Conexion
          key={`${kind}-${conexiones?.find((c) => c.kind === kind)?.id ?? 'nueva'}`}
          eventId={eventId}
          kind={kind}
          actual={conexiones?.find((c) => c.kind === kind)}
        />
      ))}
    </Card>
  )
}

function Conexion({
  eventId,
  kind,
  actual,
}: {
  eventId: string
  kind: ConnectorKind
  actual?: EventConnector
}) {
  const queryClient = useQueryClient()
  const [abierta, setAbierta] = useState(false)
  const [form, setForm] = useState<Formulario>(() => vacio(actual))
  const [muestra, setMuestra] = useState('')
  const [prueba, setPrueba] = useState<ConnectorTestResult | null>(null)
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['conexiones', eventId] })
  const texto = TEXTOS[kind]

  const guardar = useMutation({
    mutationFn: () =>
      api.saveConnector(eventId, kind, {
        urlTemplate: form.urlTemplate.trim(),
        authType: form.authType,
        authHeaderName: form.authType === 'api_key' ? nulo(form.authHeaderName ?? '') : null,
        // Vacío en el formulario = no tocar el guardado; "Quitar credencial" lo borra.
        secret: form.authType === 'none' ? '' : form.secret ? form.secret : null,
        mapping: {
          listPath: nulo(form.mapping.listPath),
          name: form.mapping.name.trim(),
          id: nulo(form.mapping.id),
          email: nulo(form.mapping.email),
          department: nulo(form.mapping.department),
          location: nulo(form.mapping.location),
          company: nulo(form.mapping.company),
        },
        intervalMinutes: form.intervalMinutes ? Number(form.intervalMinutes) : null,
      }),
    onSuccess: () => {
      toast.success('Conexión guardada.')
      void refrescar()
    },
  })
  const probar = useMutation({
    mutationFn: () => api.testConnector(eventId, kind, muestra.trim() || undefined),
    onSuccess: setPrueba,
    onError: (e) => toast.error(errorMessage(e)),
  })
  const traer = useMutation({
    mutationFn: () => api.syncConnectorRoster(eventId),
    onSuccess: (r) => {
      toast.success(`Lista traída: ${r.imported} nuevas, ${r.updated} actualizadas.`)
      void queryClient.invalidateQueries()
    },
    onError: (e) => {
      toast.error(errorMessage(e))
      void refrescar()
    },
  })
  const quitar = useMutation({
    mutationFn: () => api.deleteConnector(eventId, kind),
    onSuccess: () => {
      toast.success('Conexión quitada.')
      setForm(vacio())
      void refrescar()
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    guardar.mutate()
  }
  const setMap = (k: keyof Formulario['mapping']) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, mapping: { ...f.mapping, [k]: e.target.value } }))

  return (
    <section className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-semibold text-slate-900 dark:text-white">{texto.titulo}</h4>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {actual
              ? `Configurada${actual.hasSecret ? ' · con credencial guardada' : ''}${
                  actual.lastStatus ? ` · última vez: ${actual.lastStatus}` : ''
                }`
              : 'Sin configurar'}
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => setAbierta((a) => !a)}>
          {abierta ? 'Cerrar' : actual ? 'Editar' : 'Configurar'}
        </Button>
      </div>
      {abierta && (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">{texto.ayuda}</p>
          <Field
            label="Dirección (https)"
            required
            hint={
              kind === 'lookup' ? '{id} se reemplaza por el código leído en la puerta.' : undefined
            }
          >
            <TextInput
              value={form.urlTemplate}
              onChange={(e) => setForm((f) => ({ ...f, urlTemplate: e.target.value }))}
              placeholder={texto.url}
              inputMode="url"
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Credencial">
              <Select
                value={form.authType}
                onChange={(e) =>
                  setForm((f) => ({ ...f, authType: e.target.value as ConnectorAuth }))
                }
              >
                {AUTH.map((a) => (
                  <option key={a.valor} value={a.valor}>
                    {a.etiqueta}
                  </option>
                ))}
              </Select>
            </Field>
            {form.authType === 'api_key' && (
              <Field label="Cabecera">
                <TextInput
                  value={form.authHeaderName ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, authHeaderName: e.target.value }))}
                  placeholder="X-Api-Key"
                />
              </Field>
            )}
            {form.authType !== 'none' && (
              <Field
                label="Secreto"
                hint={actual?.hasSecret ? 'Vacío conserva el guardado.' : 'Se guarda cifrado.'}
              >
                <TextInput
                  type="password"
                  autoComplete="new-password"
                  value={form.secret}
                  onChange={(e) => setForm((f) => ({ ...f, secret: e.target.value }))}
                />
              </Field>
            )}
          </div>
          <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <legend className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              Dónde está cada dato (ruta JSON con puntos o columna del CSV)
            </legend>
            {CAMPOS.map(([k, etiqueta, ejemplo]) => (
              <Field key={k} label={etiqueta} required={k === 'name'}>
                <TextInput value={form.mapping[k]} onChange={setMap(k)} placeholder={ejemplo} />
              </Field>
            ))}
          </fieldset>
          {kind === 'roster_url' && (
            <Field label="Traerla sola cada (minutos)" hint="De 15 a 1440. Vacío: solo a mano.">
              <TextInput
                type="number"
                min={15}
                max={1440}
                value={form.intervalMinutes}
                onChange={(e) => setForm((f) => ({ ...f, intervalMinutes: e.target.value }))}
              />
            </Field>
          )}
          {guardar.error != null && <ErrorNote error={guardar.error} />}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="submit"
              disabled={!form.urlTemplate.trim() || !form.mapping.name.trim() || guardar.isPending}
            >
              {guardar.isPending ? 'Guardando…' : 'Guardar conexión'}
            </Button>
            {actual && (
              <>
                {kind === 'lookup' && (
                  <TextInput
                    aria-label="Código de prueba"
                    className="w-40"
                    value={muestra}
                    onChange={(e) => setMuestra(e.target.value)}
                    placeholder="Código de prueba"
                  />
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={probar.isPending}
                  onClick={() => probar.mutate()}
                >
                  {probar.isPending ? 'Probando…' : 'Probar conexión'}
                </Button>
                {kind === 'roster_url' && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={traer.isPending}
                    onClick={() => traer.mutate()}
                  >
                    {traer.isPending ? 'Trayendo…' : 'Traer ahora'}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={quitar.isPending}
                  onClick={() => quitar.mutate()}
                >
                  Quitar conexión
                </Button>
              </>
            )}
          </div>
          {prueba && <ResultadoPrueba prueba={prueba} />}
        </form>
      )}
    </section>
  )
}

function ResultadoPrueba({ prueba }: { prueba: ConnectorTestResult }) {
  return (
    <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-900" role="status">
      {prueba.error ? (
        <p className="font-semibold text-rose-700 dark:text-rose-300">{prueba.error}</p>
      ) : (
        <p className="font-semibold">
          Respondió {prueba.httpStatus}. Se entienden {prueba.people.length} persona(s)
          {prueba.people.length > 0 &&
            `: ${prueba.people
              .slice(0, 5)
              .map((p) => p.fullName)
              .join(', ')}`}
          .
        </p>
      )}
      {prueba.rawPreview && (
        <pre className="max-h-48 overflow-auto rounded bg-white p-2 text-xs dark:bg-slate-950">
          {prueba.rawPreview}
        </pre>
      )}
    </div>
  )
}
