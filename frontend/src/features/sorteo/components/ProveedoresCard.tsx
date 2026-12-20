import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Download, Mail, Printer, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type {
  EventVendor,
  VendorDocument,
  VendorInput,
  VendorStaffMember,
  VendorWindow,
} from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote, WarningNote } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'
import { errorMessage } from '@/lib/errorMessage'
import { exportSheetsToExcel } from '@/lib/exportUtils'
import { formatDateTime } from '@/lib/format'
import { vendorAccessResultLabel, vendorStaffStatusLabel, vendorStatusLabel } from '@/lib/labels'
import { horasTrabajadas, horasYMinutos } from '../proveedores'
import { DocumentosProveedor, FotoPersona } from './ArchivosProveedor'

const enlacePortal = (token: string) => `${window.location.origin}/proveedores/${token}`

const copiar = (texto: string) =>
  navigator.clipboard
    .writeText(texto)
    .then(() => toast.success('Enlace copiado.'))
    .catch(() => toast.error('No se pudo copiar: selecciónalo a mano.'))

/**
 * Proveedores del evento: banquete, sonido, montaje. Se registran en su portal, el organizador los
 * aprueba y entran por las puertas de sus franjas. Viven aparte del padrón: nunca caen en un sorteo.
 */
export function ProveedoresCard({ eventId }: { eventId: string }) {
  const queryClient = useQueryClient()
  const { data: proveedores } = useQuery({
    queryKey: ['proveedores', eventId],
    queryFn: () => api.listVendors(eventId),
  })
  const { data: franjas } = useQuery({
    queryKey: ['franjas', eventId],
    queryFn: () => api.listVendorWindows(eventId),
  })
  const { data: adentro } = useQuery({
    queryKey: ['proveedores-adentro', eventId],
    queryFn: () => api.vendorsInside(eventId),
    refetchInterval: 15_000,
  })
  // `correo`: a dónde salió el enlace, o null si hay que mandarlo a mano.
  const [enlace, setEnlace] = useState<{
    nombre: string
    token: string
    correo: string | null
  } | null>(null)
  const [abierto, setAbierto] = useState<string | null>(null)
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['proveedores', eventId] })

  const exportar = useMutation({
    mutationFn: () => api.vendorAccessLog(eventId),
    onSuccess: (filas) => {
      const horas = horasTrabajadas(filas)
      const porProveedor = new Map<string, { personas: number; minutos: number }>()
      for (const h of horas) {
        const p = porProveedor.get(h.vendorName) ?? { personas: 0, minutos: 0 }
        porProveedor.set(h.vendorName, { personas: p.personas + 1, minutos: p.minutos + h.minutos })
      }
      exportSheetsToExcel('accesos-proveedores', [
        {
          name: 'Accesos',
          headers: [
            'Hora',
            'Proveedor',
            'Persona',
            'Movimiento',
            'Puerta',
            'Resultado',
            'Nota',
            'Registró',
          ],
          rows: filas.map((r) => [
            formatDateTime(r.at),
            r.vendorName,
            r.staffName,
            r.direction === 'in' ? 'Entrada' : 'Salida',
            r.doorName ?? '',
            vendorAccessResultLabel[r.result],
            r.note ?? '',
            r.byName ?? '',
          ]),
        },
        {
          name: 'Horas por persona',
          headers: ['Proveedor', 'Persona', 'Horas', 'Minutos', 'Sigue adentro'],
          rows: horas.map((h) => [
            h.vendorName,
            h.staffName,
            horasYMinutos(h.minutos),
            h.minutos,
            h.adentro ? 'Sí' : '',
          ]),
        },
        {
          name: 'Horas por proveedor',
          headers: ['Proveedor', 'Personas', 'Horas', 'Minutos'],
          rows: [...porProveedor].map(([nombre, p]) => [
            nombre,
            p.personas,
            horasYMinutos(p.minutos),
            p.minutos,
          ]),
        },
      ])
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const totalAdentro = (adentro ?? []).reduce((n, r) => n + r.people.length, 0)
  const fueraDeFranja = (adentro ?? []).filter((r) => r.outsideWindow.length > 0)

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand/20 bg-brand/10 text-brand dark:border-brand/30 dark:bg-brand/15 dark:text-brand-accent">
            <Truck className="h-5 w-5 stroke-[1.9]" aria-hidden />
          </span>
          <div className="space-y-0.5">
            <h3 className="font-sans text-base font-bold tracking-tight text-foreground">
              Proveedores
            </h3>
            <p className="text-xs text-muted-foreground">
              Quienes trabajan en el evento. No entran a los sorteos. Sus IDs, teléfonos y placas se
              borran 90 días después del evento.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-xl"
          disabled={exportar.isPending}
          onClick={() => exportar.mutate()}
        >
          <Download className="mr-1.5 h-4 w-4" aria-hidden /> Exportar accesos y horas
        </Button>
      </div>

      <section
        aria-label="Adentro ahora"
        className="rounded-xl border border-slate-200/80 bg-slate-50/75 px-4 py-3.5 text-sm text-foreground dark:border-slate-800 dark:bg-slate-800/40"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-semibold">
            <span
              aria-hidden
              className={`h-2 w-2 rounded-full ${
                totalAdentro > 0 ? 'animate-pulse bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            />
            Adentro ahora: <span className="tabular-nums">{totalAdentro}</span>
          </p>
        </div>
        {(adentro ?? []).map((r) => (
          <p key={r.vendorId} className="mt-1.5 pl-4 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{r.vendorName}:</span>{' '}
            {r.people.join(', ')}
          </p>
        ))}
      </section>

      {fueraDeFranja.length > 0 && (
        <WarningNote>
          <p className="font-bold">Siguen adentro fuera de su franja:</p>
          {fueraDeFranja.map((r) => (
            <p key={r.vendorId}>
              {r.vendorName}: {r.outsideWindow.join(', ')}
            </p>
          ))}
        </WarningNote>
      )}

      <Franjas eventId={eventId} />

      {enlace && (
        <div
          role="status"
          className="space-y-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40"
        >
          <p className="font-semibold">
            {enlace.correo
              ? `Enlace del portal de ${enlace.nombre} enviado a ${enlace.correo}. También puedes copiarlo: solo se muestra ahora.`
              : `Enlace del portal de ${enlace.nombre}. Envíaselo: solo se muestra ahora.`}
          </p>
          <div className="flex gap-2">
            <TextInput readOnly aria-label="Enlace del portal" value={enlacePortal(enlace.token)} />
            <Button
              type="button"
              variant="outline"
              onClick={() => void copiar(enlacePortal(enlace.token))}
            >
              <Copy className="h-4 w-4" aria-hidden />
              <span className="sr-only">Copiar enlace</span>
            </Button>
          </div>
        </div>
      )}

      {(proveedores ?? []).length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {proveedores!.map((v) => (
            <li key={v.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-foreground">{v.name}</span>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      {vendorStatusLabel[v.status]}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {v.serviceType ? `${v.serviceType} · ` : ''}
                    {v.approved} aprobadas de {v.maxStaff} · {v.inside} adentro
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-expanded={abierto === v.id}
                  onClick={() => setAbierto((a) => (a === v.id ? null : v.id))}
                >
                  {abierto === v.id ? 'Cerrar' : 'Ver personal'}
                </Button>
              </div>
              {abierto === v.id && (
                <DetalleProveedor
                  eventId={eventId}
                  proveedor={v}
                  franjas={franjas ?? []}
                  onEnlace={(token, correo) => setEnlace({ nombre: v.name, token, correo })}
                  onCambio={refrescar}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <NuevoProveedor
        eventId={eventId}
        franjas={franjas ?? []}
        onCreado={(nombre, token, correo) => {
          setEnlace({ nombre, token, correo })
          void refrescar()
        }}
      />
    </Card>
  )
}

const local = (iso: string) => formatDateTime(iso)

const ARCHIVO = /^\/v1\/files\/([0-9a-f-]{36})\/content$/i

/** `/v1/files/…` pide sesión: se baja como blob y se abre en otra pestaña. */
async function abrirArchivo(url: string) {
  const id = ARCHIVO.exec(url)?.[1]
  if (!id && !/^https?:\/\//i.test(url) && !url.startsWith('/')) {
    toast.error('URL de archivo no válida')
    return
  }
  const pestana = window.open('', '_blank', 'noopener,noreferrer')
  if (pestana) pestana.opener = null
  try {
    const destino = id ? await api.getFileContentUrl(id) : url
    if (pestana) pestana.location.href = destino
    else window.location.href = destino
    if (destino.startsWith('blob:')) {
      window.setTimeout(() => URL.revokeObjectURL(destino), 60_000)
    }
  } catch (e) {
    pestana?.close()
    toast.error(errorMessage(e))
  }
}

function Franjas({ eventId }: { eventId: string }) {
  const queryClient = useQueryClient()
  const { data: franjas } = useQuery({
    queryKey: ['franjas', eventId],
    queryFn: () => api.listVendorWindows(eventId),
  })
  const { data: puertas } = useQuery({
    queryKey: ['puertas', eventId],
    queryFn: () => api.listDoors(eventId),
  })
  const [form, setForm] = useState({ name: '', desde: '', hasta: '', doorIds: [] as string[] })
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['franjas', eventId] })
  const crear = useMutation({
    mutationFn: () =>
      api.createVendorWindow(eventId, {
        name: form.name.trim(),
        startsAt: new Date(form.desde).toISOString(),
        endsAt: new Date(form.hasta).toISOString(),
        doorIds: form.doorIds,
      }),
    onSuccess: () => {
      setForm((f) => ({ ...f, name: '' }))
      void refrescar()
    },
  })
  const borrar = useMutation({
    mutationFn: (id: string) => api.deleteVendorWindow(eventId, id),
    onSettled: refrescar,
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    crear.mutate()
  }
  const nombrePuerta = (id: string) => puertas?.find((p) => p.id === id)?.name ?? '?'

  return (
    <section aria-label="Franjas de acceso" className="space-y-2">
      <h4 className="text-sm font-semibold">Franjas de acceso</h4>
      {(franjas ?? []).map((w) => (
        <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            <span className="font-semibold">{w.name}</span>{' '}
            <span className="text-xs text-slate-500">
              {local(w.startsAt)} a {local(w.endsAt)} ·{' '}
              {w.doorIds.length === 0
                ? 'todas las puertas'
                : w.doorIds.map(nombrePuerta).join(', ')}
            </span>
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => borrar.mutate(w.id)}>
            Quitar
          </Button>
        </div>
      ))}
      <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Field label="Franja">
          <TextInput
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Montaje"
          />
        </Field>
        <Field label="Inicio de la franja">
          <TextInput
            type="datetime-local"
            value={form.desde}
            onChange={(e) => setForm((f) => ({ ...f, desde: e.target.value }))}
          />
        </Field>
        <Field label="Fin de la franja">
          <TextInput
            type="datetime-local"
            value={form.hasta}
            onChange={(e) => setForm((f) => ({ ...f, hasta: e.target.value }))}
          />
        </Field>
        <div className="flex items-end">
          <Button
            type="submit"
            disabled={!form.name.trim() || !form.desde || !form.hasta || crear.isPending}
          >
            Agregar franja
          </Button>
        </div>
        {(puertas ?? []).length > 0 && (
          <fieldset className="flex flex-wrap gap-3 text-sm sm:col-span-4">
            <legend className="mb-1 text-xs text-slate-600 dark:text-slate-300">
              Puertas de la franja (ninguna marcada: todas)
            </legend>
            {puertas!.map((p) => (
              <label key={p.id} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.doorIds.includes(p.id)}
                  onChange={() =>
                    setForm((f) => ({
                      ...f,
                      doorIds: f.doorIds.includes(p.id)
                        ? f.doorIds.filter((x) => x !== p.id)
                        : [...f.doorIds, p.id],
                    }))
                  }
                />
                {p.name}
              </label>
            ))}
          </fieldset>
        )}
      </form>
      {crear.error != null && <ErrorNote error={crear.error} />}
    </section>
  )
}

const vacio: VendorInput = {
  name: '',
  taxId: null,
  serviceType: null,
  contactName: null,
  contactPhone: null,
  contactEmail: null,
  notes: null,
  maxStaff: 20,
  registrationDeadline: null,
  windowIds: [],
}

function NuevoProveedor({
  eventId,
  franjas,
  onCreado,
}: {
  eventId: string
  franjas: { id: string; name: string }[]
  onCreado: (nombre: string, token: string, correo: string | null) => void
}) {
  const [form, setForm] = useState({ ...vacio, fecha: '' })
  const [enviarCorreo, setEnviarCorreo] = useState(true)
  const conCorreo = !!form.contactEmail?.trim()
  const crear = useMutation({
    mutationFn: () => {
      const { fecha, ...body } = form
      return api.createVendor(
        eventId,
        {
          ...body,
          // La fecha límite cierra al final de ese día, en la hora del equipo.
          registrationDeadline: fecha ? new Date(`${fecha}T23:59`).toISOString() : null,
        },
        conCorreo && enviarCorreo,
      )
    },
    onSuccess: ({ vendor, portalToken, emailed }) => {
      if (conCorreo && enviarCorreo && !emailed)
        toast.error('No se pudo enviar el correo. Copia el enlace y envíaselo.')
      setForm({ ...vacio, fecha: '' })
      onCreado(vendor.name, portalToken, emailed ? vendor.contactEmail : null)
    },
  })
  const texto =
    (k: 'name' | 'serviceType' | 'contactName' | 'contactEmail' | 'contactPhone') =>
    (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [k]: k === 'name' ? e.target.value : e.target.value || null }))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    crear.mutate()
  }
  return (
    <form onSubmit={submit} aria-label="Nuevo proveedor" className="space-y-3">
      <h4 className="text-sm font-semibold">Nuevo proveedor</h4>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Empresa" required>
          <TextInput value={form.name} onChange={texto('name')} placeholder="Banquetes Caribe" />
        </Field>
        <Field label="Servicio">
          <TextInput
            value={form.serviceType ?? ''}
            onChange={texto('serviceType')}
            placeholder="Banquete"
          />
        </Field>
        <Field label="Contacto">
          <TextInput value={form.contactName ?? ''} onChange={texto('contactName')} />
        </Field>
        <Field label="Correo del contacto">
          <TextInput
            type="email"
            value={form.contactEmail ?? ''}
            onChange={texto('contactEmail')}
          />
        </Field>
        <Field label="Teléfono del contacto">
          <TextInput type="tel" value={form.contactPhone ?? ''} onChange={texto('contactPhone')} />
        </Field>
        <Field label="Máximo de personas">
          <TextInput
            type="number"
            min={1}
            max={500}
            value={form.maxStaff}
            onChange={(e) => setForm((f) => ({ ...f, maxStaff: Number(e.target.value) }))}
          />
        </Field>
        <Field label="Fecha límite del registro">
          <TextInput
            type="date"
            value={form.fecha}
            onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))}
          />
        </Field>
      </div>
      {franjas.length > 0 && (
        <fieldset className="flex flex-wrap gap-3 text-sm">
          <legend className="mb-1 text-xs text-slate-600 dark:text-slate-300">
            Franjas del proveedor
          </legend>
          {franjas.map((w) => (
            <label key={w.id} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={form.windowIds.includes(w.id)}
                onChange={() =>
                  setForm((f) => ({
                    ...f,
                    windowIds: f.windowIds.includes(w.id)
                      ? f.windowIds.filter((x) => x !== w.id)
                      : [...f.windowIds, w.id],
                  }))
                }
              />
              {w.name}
            </label>
          ))}
        </fieldset>
      )}
      {conCorreo && (
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={enviarCorreo}
            onChange={(e) => setEnviarCorreo(e.target.checked)}
          />
          Enviar el enlace del portal al correo del contacto
        </label>
      )}
      {crear.error != null && <ErrorNote error={crear.error} />}
      <Button type="submit" disabled={!form.name.trim() || crear.isPending}>
        Agregar proveedor
      </Button>
    </form>
  )
}

function DetalleProveedor({
  eventId,
  proveedor,
  franjas,
  onEnlace,
  onCambio,
}: {
  eventId: string
  proveedor: EventVendor
  franjas: VendorWindow[]
  onEnlace: (token: string, correo: string | null) => void
  onCambio: () => void
}) {
  const queryClient = useQueryClient()
  const clave = ['personal-proveedor', eventId, proveedor.id]
  const { data: personal } = useQuery({
    queryKey: clave,
    queryFn: () => api.listVendorStaff(eventId, proveedor.id),
  })
  const refrescar = () => {
    void queryClient.invalidateQueries({ queryKey: clave })
    onCambio()
  }
  const decidir = useMutation({
    mutationFn: (status: 'approved' | 'rejected') =>
      api.decideVendor(eventId, proveedor.id, status),
    onSuccess: refrescar,
    onError: (e) => toast.error(errorMessage(e)),
  })
  const decidirPersona = useMutation({
    mutationFn: ({ s, status }: { s: VendorStaffMember; status: VendorStaffMember['status'] }) =>
      api.decideVendorStaff(eventId, proveedor.id, s.id, status),
    onSuccess: refrescar,
    onError: (e) => toast.error(errorMessage(e)),
  })
  const correo = proveedor.contactEmail?.trim() || null
  const franjasPersona = useMutation({
    mutationFn: ({ s, ids }: { s: VendorStaffMember; ids: string[] }) =>
      api.setVendorStaffWindows(eventId, proveedor.id, s.id, ids),
    onSuccess: refrescar,
    onError: (e) => toast.error(errorMessage(e)),
  })
  const enlace = useMutation({
    mutationFn: (enviar: boolean) => api.regenerateVendorLink(eventId, proveedor.id, enviar),
    onSuccess: (r, enviar) => {
      if (enviar && !r.emailed)
        toast.error('No se pudo enviar el correo. Copia el enlace y envíaselo.')
      onEnlace(r.portalToken, r.emailed ? correo : null)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
  const foto = useMutation({
    mutationFn: ({ s, file }: { s: VendorStaffMember; file: File }) =>
      api.setVendorStaffPhoto(eventId, proveedor.id, s.id, file),
    onSuccess: refrescar,
    onError: (e) => toast.error(errorMessage(e)),
  })
  const claveDocs = ['documentos-proveedor', eventId, proveedor.id]
  const { data: documentos } = useQuery({
    queryKey: claveDocs,
    queryFn: () => api.listVendorDocuments(eventId, proveedor.id),
  })
  const subirDoc = useMutation({
    mutationFn: (body: { name: string; expiresOn: string | null; file: File }) =>
      api.addVendorDocument(eventId, proveedor.id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claveDocs }),
    onError: (e) => toast.error(errorMessage(e)),
  })
  const [docABorrar, setDocABorrar] = useState<VendorDocument | null>(null)
  const borrarDoc = useMutation({
    mutationFn: (d: VendorDocument) => api.deleteVendorDocument(eventId, proveedor.id, d.id),
    onSuccess: () => {
      setDocABorrar(null)
      void queryClient.invalidateQueries({ queryKey: claveDocs })
    },
  })
  const [confirmarBorrar, setConfirmarBorrar] = useState(false)
  const borrar = useMutation({
    mutationFn: () => api.deleteVendor(eventId, proveedor.id),
    onSuccess: () => {
      setConfirmarBorrar(false)
      onCambio()
    },
  })

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap gap-2">
        {proveedor.status !== 'approved' && (
          <Button type="button" size="sm" onClick={() => decidir.mutate('approved')}>
            Aprobar proveedor
          </Button>
        )}
        {proveedor.status !== 'rejected' && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => decidir.mutate('rejected')}
          >
            Rechazar
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={enlace.isPending}
          onClick={() => enlace.mutate(false)}
        >
          Enlace nuevo
        </Button>
        {correo && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={enlace.isPending}
            title={`Genera un enlace nuevo y lo envía a ${correo}; el anterior deja de servir.`}
            onClick={() => enlace.mutate(true)}
          >
            <Mail className="mr-1 h-4 w-4" aria-hidden /> Enviar enlace por correo
          </Button>
        )}
        <a
          href={`/credenciales/${eventId}/${proveedor.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold dark:border-slate-700"
        >
          <Printer className="h-4 w-4" aria-hidden /> Credenciales
        </a>
        <Button type="button" size="sm" variant="outline" onClick={() => setConfirmarBorrar(true)}>
          Borrar proveedor
        </Button>
      </div>
      {confirmarBorrar && (
        <ConfirmDialog
          title={`Borrar ${proveedor.name}`}
          confirmLabel="Borrar proveedor"
          destructive
          pending={borrar.isPending}
          error={borrar.error}
          onConfirm={() => borrar.mutate()}
          onCancel={() => setConfirmarBorrar(false)}
        >
          Se borran su personal y su historial de entradas y salidas.
        </ConfirmDialog>
      )}
      <DocumentosProveedor
        documentos={documentos ?? []}
        abrir={(d) => void abrirArchivo(d.url)}
        onSubir={(body) => subirDoc.mutate(body)}
        onBorrar={setDocABorrar}
        subiendo={subirDoc.isPending}
      />
      {docABorrar && (
        <ConfirmDialog
          title={`Borrar ${docABorrar.name}`}
          confirmLabel="Borrar documento"
          destructive
          pending={borrarDoc.isPending}
          error={borrarDoc.error}
          onConfirm={() => borrarDoc.mutate(docABorrar)}
          onCancel={() => setDocABorrar(null)}
        >
          El proveedor tendrá que volver a subirlo si hace falta.
        </ConfirmDialog>
      )}
      {(personal ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Todavía no registró a su personal en el portal.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Foto</th>
                <th className="px-3 py-2 font-medium">Nombre</th>
                <th className="px-3 py-2 font-medium">ID</th>
                <th className="px-3 py-2 font-medium">Cargo</th>
                <th className="px-3 py-2 font-medium">Placa</th>
                <th className="px-3 py-2 font-medium">Franjas</th>
                <th className="px-3 py-2 font-medium">Estado</th>
                <th className="px-3 py-2 font-medium">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {personal!.map((s) => (
                <tr key={s.id}>
                  <td className="px-3 py-2">
                    <FotoPersona
                      persona={s}
                      subiendo={foto.isPending}
                      onSubir={(file) => foto.mutate({ s, file })}
                    />
                  </td>
                  <td className="px-3 py-2 font-medium text-foreground">{s.fullName}</td>
                  <td className="px-3 py-2 text-muted-foreground">{s.idNumber ?? '-'}</td>
                  <td className="px-3 py-2 text-muted-foreground">{s.position ?? ''}</td>
                  <td className="px-3 py-2 text-muted-foreground">{s.plate ?? ''}</td>
                  <td className="px-3 py-2">
                    <FranjasPersona
                      persona={s}
                      franjas={franjas}
                      franjasProveedor={proveedor.windowIds}
                      onGuardar={(ids) => franjasPersona.mutate({ s, ids })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                      {vendorStaffStatusLabel[s.status]}
                    </span>
                  </td>
                  <td className="space-x-1 px-3 py-2 text-right">
                    {s.status !== 'approved' && s.status !== 'revoked' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => decidirPersona.mutate({ s, status: 'approved' })}
                      >
                        Aprobar
                      </Button>
                    )}
                    {s.status === 'approved' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => decidirPersona.mutate({ s, status: 'revoked' })}
                      >
                        Revocar
                      </Button>
                    ) : (
                      s.status === 'pending' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => decidirPersona.mutate({ s, status: 'rejected' })}
                        >
                          Rechazar
                        </Button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/**
 * Las franjas de una persona: por omisión las de su proveedor; marcar alguna le da las suyas
 * (por ejemplo, solo el montaje). Sin ninguna marcada vuelve a las del proveedor.
 */
function FranjasPersona({
  persona,
  franjas,
  franjasProveedor,
  onGuardar,
}: {
  persona: VendorStaffMember
  franjas: VendorWindow[]
  franjasProveedor: string[]
  onGuardar: (ids: string[]) => void
}) {
  const propias = persona.windowIds?.length ? persona.windowIds : null
  const vigentes = propias ?? franjasProveedor
  const nombres = franjas.filter((w) => vigentes.includes(w.id)).map((w) => w.name)
  const resumen = `${nombres.join(', ') || 'Sin franjas'}${propias ? '' : ' (del proveedor)'}`
  if (franjas.length === 0) return <span className="text-xs text-slate-500">{resumen}</span>
  return (
    <details className="text-xs">
      <summary className="cursor-pointer" aria-label={`Franjas de ${persona.fullName}`}>
        {resumen}
      </summary>
      <div className="mt-1 flex flex-col gap-1">
        {franjas.map((w) => (
          <label key={w.id} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={(propias ?? []).includes(w.id)}
              onChange={() => {
                const actual = propias ?? []
                onGuardar(
                  actual.includes(w.id) ? actual.filter((x) => x !== w.id) : [...actual, w.id],
                )
              }}
            />
            {w.name}
          </label>
        ))}
      </div>
    </details>
  )
}
