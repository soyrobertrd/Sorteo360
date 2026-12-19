import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { api } from '@/api'
import type { ContactInput, ContactResponse } from '@/api/types'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { MenuItem } from '@/components/ui/MenuItem'
import { RowActionMenu } from '@/components/ui/RowActionMenu'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { DataTable } from '@/components/ui/DataTable'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, Select, TextInput } from '@/components/ui/Field'
import { FileDropzone } from '@/components/ui/FileDropzone'
import { Modal } from '@/components/ui/Modal'
import { Pagination } from '@/components/ui/Pagination'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { useAllRaffles } from '@/features/sorteo/hooks'
import { parseParticipantMatrix, textoAMatriz } from '@/features/sorteo/participantFile'

const POR_PAGINA = 50
/** El tope de una importación en el servicio. */
const TANDA = 5000

const separar = (nombreCompleto: string) => {
  const [firstName = '', ...resto] = nombreCompleto.trim().split(/\s+/)
  return { firstName, lastName: resto.join(' ') }
}

/** Una persona de un archivo o de un padrón, como la pide Contactos. */
const comoContacto = (p: {
  fullName: string
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  phone?: string | null
  company?: string | null
}): ContactInput => ({
  ...(p.firstName ? { firstName: p.firstName, lastName: p.lastName } : separar(p.fullName)),
  email: p.email,
  phone: p.phone,
  company: p.company,
})

async function leerArchivo(file: File): Promise<unknown[][]> {
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (ext === 'csv' || ext === 'txt') return textoAMatriz(await file.text())
  const libro = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  const hoja = libro.Sheets[libro.SheetNames[0]]
  return hoja ? XLSX.utils.sheet_to_json<unknown[]>(hoja, { header: 1, defval: '' }) : []
}

/** Las personas a las que la cuenta puede invitar. */
export function ContactosPage() {
  const puedeEscribir = useCan(ROLES.campaignsWrite).allowed
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [abierto, setAbierto] = useState<'nuevo' | 'archivo' | 'evento' | null>(null)
  const [aBorrar, setABorrar] = useState<ContactResponse | null>(null)

  // La clave empieza como la del selector de campañas: un cambio aquí refresca también aquél.
  const lista = useQuery({
    queryKey: ['contactos', 'list', { search, page, pageSize: POR_PAGINA }],
    queryFn: () => api.listContacts({ search: search || undefined, page, pageSize: POR_PAGINA }),
  })
  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['contactos'] })

  const importar = useMutation({
    mutationFn: async (contactos: ContactInput[]) => {
      const total = { created: 0, updated: 0, skipped: 0 }
      for (let i = 0; i < contactos.length; i += TANDA) {
        const parte = await api.importContacts(contactos.slice(i, i + TANDA))
        total.created += parte.created
        total.updated += parte.updated
        total.skipped += parte.skipped
      }
      return total
    },
    onSuccess: ({ created, updated, skipped }) => {
      toast.success(
        `${created} contactos nuevos, ${updated} actualizados` +
          (skipped ? `, ${skipped} omitidos por falta de nombre o correo` : ''),
      )
      setAbierto(null)
    },
    onSettled: refrescar,
  })

  const marcar = useMutation({
    mutationFn: (c: ContactResponse) => api.setContactDoNotInvite(c.id, !c.doNotInvite),
    onSuccess: refrescar,
    onError: (e) => toast.error(e instanceof Error ? e.message : 'No se pudo guardar.'),
  })

  const borrar = useMutation({
    mutationFn: (id: string) => api.deleteContact(id),
    onSuccess: () => {
      setABorrar(null)
      void refrescar()
    },
  })

  const abrir = (cual: typeof abierto) => {
    importar.reset()
    setAbierto(cual)
  }

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Contactos"
        description="Las personas a las que puedes enviar invitaciones."
        actions={
          puedeEscribir && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => abrir('nuevo')}>Agregar contacto</Button>
              <RowActionMenu texto="Acciones" label="Acciones de contactos">
                <MenuItem onClick={() => abrir('evento')}>Traer de un evento</MenuItem>
                <MenuItem onClick={() => abrir('archivo')}>Importar Excel o CSV</MenuItem>
              </RowActionMenu>
            </div>
          )
        }
      />
      <TextInput
        type="search"
        aria-label="Buscar contactos"
        placeholder="Buscar por nombre, correo o empresa"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(1)
        }}
      />
      {lista.error != null && <ErrorNote error={lista.error} />}
      <DataTable
        rows={lista.data?.items ?? []}
        getRowKey={(c) => c.id}
        isLoading={lista.isLoading}
        empty={search ? 'Ningún contacto coincide.' : 'Todavía no hay contactos.'}
        columns={[
          { key: 'nombre', header: 'Nombre', cell: (c) => c.name },
          {
            key: 'correo',
            header: 'Correo',
            cellClassName:
              'max-sm:before:!hidden max-sm:!py-0 max-sm:!text-left max-sm:text-slate-500',
            cell: (c) => c.email ?? <span className="max-sm:hidden">—</span>,
          },
          {
            key: 'telefono',
            header: 'Teléfono',
            cellClassName:
              'max-sm:before:!hidden max-sm:!py-0 max-sm:!text-left max-sm:text-slate-500',
            cell: (c) => c.phone ?? <span className="max-sm:hidden">—</span>,
          },
          {
            key: 'empresa',
            header: 'Empresa',
            cellClassName:
              'max-sm:before:!hidden max-sm:!py-0 max-sm:!text-left max-sm:text-slate-500',
            cell: (c) =>
              c.companies?.map((e) => e.name).join(', ') || (
                <span className="max-sm:hidden">—</span>
              ),
          },
          {
            key: 'estado',
            header: 'Estado',
            cellClassName: 'max-sm:before:!hidden max-sm:float-left max-sm:!pt-2',
            cell: (c) =>
              c.suppressionReason === 'opted_out' ? (
                <Badge variant="rose">Se dio de baja</Badge>
              ) : c.doNotInvite ? (
                <Badge variant="amber">No invitar</Badge>
              ) : (
                <Badge variant="emerald">Se puede invitar</Badge>
              ),
          },
          {
            key: 'acciones',
            header: <span className="sr-only">Acciones</span>,
            align: 'right',
            hidden: !puedeEscribir,
            cell: (c) => (
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => marcar.mutate(c)}>
                  {c.doNotInvite ? 'Permitir invitar' : 'No invitar'}
                </Button>
                {c.suppressionReason !== 'opted_out' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      borrar.reset()
                      setABorrar(c)
                    }}
                  >
                    Borrar
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />
      <Pagination
        page={page}
        pageCount={Math.max(1, Math.ceil((lista.data?.totalCount ?? 0) / POR_PAGINA))}
        total={lista.data?.totalCount}
        onPageChange={setPage}
      />

      {abierto === 'nuevo' && (
        <NuevoContacto
          pending={importar.isPending}
          error={importar.error}
          onClose={() => setAbierto(null)}
          onSave={(contacto) => importar.mutate([contacto])}
        />
      )}
      {abierto === 'archivo' && (
        <DesdeArchivo
          pending={importar.isPending}
          error={importar.error}
          onClose={() => setAbierto(null)}
          onImport={(contactos) => importar.mutate(contactos)}
        />
      )}
      {abierto === 'evento' && (
        <DesdeEvento
          pending={importar.isPending}
          error={importar.error}
          onClose={() => setAbierto(null)}
          onImport={(contactos) => importar.mutate(contactos)}
        />
      )}
      {aBorrar && (
        <ConfirmDialog
          title="Borrar contacto"
          confirmLabel="Borrar"
          destructive
          pending={borrar.isPending}
          error={borrar.error}
          onConfirm={() => borrar.mutate(aBorrar.id)}
          onCancel={() => setABorrar(null)}
        >
          Se borrará a {aBorrar.name} de Contactos. Sus participaciones en eventos no cambian.
        </ConfirmDialog>
      )}
    </div>
  )
}

interface DialogoProps {
  pending: boolean
  error: unknown
  onClose: () => void
}

function NuevoContacto({
  pending,
  error,
  onClose,
  onSave,
}: DialogoProps & { onSave: (c: ContactInput) => void }) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
  })
  const campo = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }),
  })
  const guardar = (e: FormEvent) => {
    e.preventDefault()
    onSave(form)
  }

  return (
    <Modal title="Agregar contacto" onClose={onClose}>
      <form onSubmit={guardar} className="space-y-3">
        <Field label="Nombre">
          <TextInput required maxLength={200} {...campo('firstName')} />
        </Field>
        <Field label="Apellido">
          <TextInput maxLength={200} {...campo('lastName')} />
        </Field>
        <Field label="Correo">
          <TextInput required type="email" maxLength={320} {...campo('email')} />
        </Field>
        <Field label="Teléfono">
          <TextInput type="tel" maxLength={50} {...campo('phone')} />
        </Field>
        <Field label="Empresa">
          <TextInput maxLength={200} {...campo('company')} />
        </Field>
        <p className="text-xs text-slate-500">Si el correo ya existe, se actualizan sus datos.</p>
        {error != null && <ErrorNote error={error} />}
        <Button type="submit" disabled={pending}>
          Guardar
        </Button>
      </form>
    </Modal>
  )
}

function DesdeArchivo({
  pending,
  error,
  onClose,
  onImport,
}: DialogoProps & { onImport: (c: ContactInput[]) => void }) {
  const [leido, setLeido] = useState<{ contactos: ContactInput[]; problemas: number } | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)

  const leer = async (file: File) => {
    setLeido(null)
    setFallo(null)
    try {
      const { rows, problems } = parseParticipantMatrix(await leerArchivo(file))
      setLeido({
        contactos: rows.filter((r) => r.email).map(comoContacto),
        problemas: problems.length,
      })
    } catch {
      setFallo('No se pudo leer el archivo.')
    }
  }

  return (
    <Modal title="Importar contactos" onClose={onClose}>
      <div className="space-y-3">
        <FileDropzone
          accept=".xlsx,.xls,.csv,.txt"
          onFile={(f) => void leer(f)}
          title="Elige un Excel o CSV"
          hint="Columnas: Nombre, Apellido, Correo, Teléfono y Empresa."
        />
        {fallo && <p className="text-sm text-rose-600">{fallo}</p>}
        {leido && (
          <p role="status" className="text-sm">
            {leido.contactos.length} personas con correo listas para importar
            {leido.problemas > 0 && `; ${leido.problemas} avisos en el archivo`}.
          </p>
        )}
        {error != null && <ErrorNote error={error} />}
        <Button
          disabled={pending || !leido?.contactos.length}
          onClick={() => onImport(leido!.contactos)}
        >
          Importar
        </Button>
      </div>
    </Modal>
  )
}

function DesdeEvento({
  pending,
  error,
  onClose,
  onImport,
}: DialogoProps & { onImport: (c: ContactInput[]) => void }) {
  const sorteos = useAllRaffles()
  const [eventId, setEventId] = useState('')
  const padron = useQuery({
    queryKey: ['contactos', 'padron', eventId],
    queryFn: () => api.listRaffleParticipants(eventId),
    enabled: Boolean(eventId),
  })
  const conCorreo = (padron.data ?? []).filter((p) => p.email)
  const sinCorreo = (padron.data?.length ?? 0) - conCorreo.length

  return (
    <Modal title="Traer de un evento" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Evento">
          <Select value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">Elige un evento…</option>
            {(sorteos.data ?? []).map((s) => (
              <option key={s.eventId} value={s.eventId}>
                {s.eventName} · {s.eventStartDate}
              </option>
            ))}
          </Select>
        </Field>
        {padron.data && (
          <p role="status" className="text-sm">
            {conCorreo.length} participantes con correo
            {sinCorreo > 0 && `; ${sinCorreo} sin correo no se traen`}.
          </p>
        )}
        {(sorteos.error ?? padron.error ?? error) != null && (
          <ErrorNote error={sorteos.error ?? padron.error ?? error} />
        )}
        <Button
          disabled={pending || conCorreo.length === 0}
          onClick={() => onImport(conCorreo.map(comoContacto))}
        >
          Traer a Contactos
        </Button>
      </div>
    </Modal>
  )
}
