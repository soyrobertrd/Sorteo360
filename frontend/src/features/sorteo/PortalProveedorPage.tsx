import { Button } from '@/components/ui/Button'
import { EnlaceNoDisponible } from '@/components/ui/PaginaPublica'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { Download, Plus, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type { VendorDocument, VendorStaffInput } from '@/api/types'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { MenuMovil } from '@/components/ui/MenuMovil'
import { errorMessage } from '@/lib/errorMessage'
import { formatDateTime } from '@/lib/format'
import { vendorStaffStatusLabel, vendorStatusLabel } from '@/lib/labels'
import { DocumentosProveedor, FotoPersona } from './components/ArchivosProveedor'
import { CredencialesProveedor } from './components/CredencialesProveedor'
import { filasDeHoja } from './proveedores'

const COLUMNAS = ['Nombre', 'ID', 'Cargo', 'Teléfono', 'Placa'] as const

const filaVacia = (): VendorStaffInput => ({
  fullName: '',
  idNumber: '',
  position: null,
  phone: null,
  plate: null,
})

/**
 * `/proveedores/:token`: el portal del proveedor, sin cuenta y pensado para el teléfono. Registra a
 * su personal a mano o con un Excel, lo corrige hasta la fecha límite y lo envía para aprobación.
 * Aprobado, descarga aquí sus credenciales.
 */
export function PortalProveedorPage() {
  const { token = '' } = useParams<{ token: string }>()
  const queryClient = useQueryClient()
  const {
    data: portal,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['portal-proveedor', token],
    queryFn: () => api.getVendorPortal(token),
    retry: false,
  })
  const [filas, setFilas] = useState<VendorStaffInput[]>([])
  // Fotos y documentos van aparte de `portal`: refrescarlo pisaría la lista que se está editando.
  const [fotos, setFotos] = useState<Record<string, string | null>>({})
  const [docs, setDocs] = useState<VendorDocument[]>([])
  const [docABorrar, setDocABorrar] = useState<VendorDocument | null>(null)
  useEffect(() => {
    if (portal) setDocs(portal.documents)
    if (portal)
      setFilas(
        portal.staff
          .filter((s) => s.status === 'pending' || s.status === 'approved')
          .map((s) => ({
            fullName: s.fullName,
            idNumber: s.idNumber ?? '',
            position: s.position,
            phone: s.phone,
            plate: s.plate,
          })),
      )
  }, [portal])
  const guardar = useMutation({
    mutationFn: (submit: boolean) => api.saveVendorPortal(token, filas, submit),
    onSuccess: (r, submit) => {
      queryClient.setQueryData(['portal-proveedor', token], r)
      toast.success(submit ? 'Lista enviada para aprobación.' : 'Lista guardada.')
    },
  })

  const foto = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      api.setVendorPortalPhoto(token, id, file),
    onSuccess: (s) => {
      setFotos((f) => ({ ...f, [s.id]: s.photoUrl }))
      toast.success(`Foto de ${s.fullName} guardada.`)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
  const subirDoc = useMutation({
    mutationFn: (body: { name: string; expiresOn: string | null; file: File }) =>
      api.addVendorPortalDocument(token, body),
    onSuccess: (d) => {
      setDocs((ds) => [...ds, d])
      toast.success('Documento subido.')
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
  const borrarDoc = useMutation({
    mutationFn: (d: VendorDocument) => api.deleteVendorPortalDocument(token, d.id),
    onSuccess: (_, d) => {
      setDocs((ds) => ds.filter((x) => x.id !== d.id))
      setDocABorrar(null)
    },
  })

  if (isLoading) return <Spinner label="Abriendo el portal…" />
  if (error != null || !portal)
    return (
      <EnlaceNoDisponible titulo="Portal de proveedores">
        <ErrorNote error={error} />
      </EnlaceNoDisponible>
    )

  const cambiar = (i: number, k: keyof VendorStaffInput) => (e: ChangeEvent<HTMLInputElement>) =>
    setFilas((fs) =>
      fs.map((f, j) =>
        j === i
          ? {
              ...f,
              [k]: k === 'fullName' || k === 'idNumber' ? e.target.value : e.target.value || null,
            }
          : f,
      ),
    )
  const plantilla = async () => {
    const XLSX = await import('xlsx')
    const libro = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([[...COLUMNAS]]), 'Personal')
    XLSX.writeFile(libro, 'plantilla-personal.xlsx')
  }
  const importar = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    if (archivo.size > 2 * 1024 * 1024) {
      toast.error('El archivo pasa de 2 MB.')
      return
    }
    const XLSX = await import('xlsx')
    const libro = XLSX.read(await archivo.arrayBuffer())
    const hoja = libro.Sheets[libro.SheetNames[0]]
    const nuevas = filasDeHoja(XLSX.utils.sheet_to_json<Record<string, unknown>>(hoja))
    if (nuevas.length === 0) {
      toast.error('No encontramos filas con Nombre e ID.')
      return
    }
    setFilas(nuevas)
    toast.success(`${nuevas.length} personas leídas. Revisa y guarda.`)
  }
  const guardadaDe = (id: string) =>
    id.trim() ? portal.staff.find((s) => (s.idNumber ?? '').trim() === id.trim()) : undefined
  const estadoDe = (id: string) => guardadaDe(id)?.status
  const personal = portal.staff.map((s) => (s.id in fotos ? { ...s, photoUrl: fotos[s.id] } : s))

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1 rounded-3xl bg-brand-night p-6 text-white shadow-lg sm:p-8 print:bg-transparent print:p-0 print:text-black print:shadow-none">
        <div className="float-right -mt-3 -mr-3 print:hidden">
          <MenuMovil />
        </div>
        <p className="text-sm font-semibold text-brand-accent print:text-black">
          {portal.eventName}
        </p>
        <h1 className="text-3xl font-black tracking-tight">{portal.vendorName}</h1>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="rounded-full bg-brand-accent px-3 py-0.5 text-xs font-extrabold text-brand-night print:bg-transparent print:p-0 print:text-black">
            {vendorStatusLabel[portal.status]}
          </span>
          <span>hasta {portal.maxStaff} personas</span>
          {portal.registrationDeadline &&
            ` · registro abierto hasta ${formatDateTime(portal.registrationDeadline)}`}
        </p>
        {portal.vendorWindowIds.length > 0 && (
          <ul className="text-sm opacity-80">
            {portal.windows
              .filter((w) => portal.vendorWindowIds.includes(w.id))
              .map((w) => (
                <li key={w.id}>
                  {w.name}: {formatDateTime(w.startsAt)} a {formatDateTime(w.endsAt)}
                </li>
              ))}
          </ul>
        )}
      </header>

      {portal.status === 'approved' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 print:hidden">
            <h2 className="text-lg font-bold">Credenciales</h2>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-brand px-3 py-2 text-sm font-bold text-(--brand-primary-contrast)"
            >
              Imprimir o guardar PDF
            </button>
          </div>
          <CredencialesProveedor
            evento={portal.eventName}
            proveedor={portal.vendorName}
            personal={personal}
            franjas={portal.windows}
            franjasProveedor={portal.vendorWindowIds}
          />
        </section>
      )}

      <section className="space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Personal</h2>
          {portal.editable && (
            <div className="flex flex-wrap gap-2 text-sm">
              <button
                type="button"
                onClick={plantilla}
                className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-2 font-semibold shadow-sm"
              >
                <Download className="h-4 w-4" aria-hidden /> Plantilla Excel
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-card px-3 py-2 font-semibold shadow-sm">
                <Upload className="h-4 w-4" aria-hidden /> Cargar Excel
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="sr-only"
                  onChange={(e) => void importar(e)}
                />
              </label>
            </div>
          )}
        </div>
        {!portal.editable && (
          <p className="text-sm text-muted-foreground">
            El registro está cerrado. Para cambios, escribe al organizador.
          </p>
        )}
        <ul className="space-y-3">
          {filas.map((f, i) => {
            const estado = estadoDe(f.idNumber)
            const guardada = guardadaDe(f.idNumber)
            return (
              <li
                key={i}
                className="grid grid-cols-2 gap-2 rounded-2xl bg-card p-4 shadow-sm sm:grid-cols-6"
              >
                <input
                  aria-label={`Nombre ${i + 1}`}
                  placeholder="Nombre completo"
                  value={f.fullName}
                  disabled={!portal.editable}
                  onChange={cambiar(i, 'fullName')}
                  className="col-span-2 rounded-xl bg-slate-100 px-3 py-2 disabled:opacity-60 dark:bg-slate-800"
                />
                <input
                  aria-label={`ID ${i + 1}`}
                  placeholder="Cédula o pasaporte"
                  value={f.idNumber}
                  disabled={!portal.editable}
                  onChange={cambiar(i, 'idNumber')}
                  className="rounded-xl bg-slate-100 px-3 py-2 disabled:opacity-60 dark:bg-slate-800"
                />
                <input
                  aria-label={`Cargo ${i + 1}`}
                  placeholder="Cargo"
                  value={f.position ?? ''}
                  disabled={!portal.editable}
                  onChange={cambiar(i, 'position')}
                  className="rounded-xl bg-slate-100 px-3 py-2 disabled:opacity-60 dark:bg-slate-800"
                />
                <input
                  aria-label={`Placa ${i + 1}`}
                  placeholder="Placa"
                  value={f.plate ?? ''}
                  disabled={!portal.editable}
                  onChange={cambiar(i, 'plate')}
                  className="rounded-xl bg-slate-100 px-3 py-2 disabled:opacity-60 dark:bg-slate-800"
                />
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span>{estado ? vendorStaffStatusLabel[estado] : 'Nueva'}</span>
                  {portal.editable && estado !== 'approved' && (
                    <button
                      type="button"
                      aria-label={`Quitar fila ${i + 1}`}
                      onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))}
                      className="rounded p-1 hover:bg-muted"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
                {guardada && (
                  <div className="col-span-2 sm:col-span-6">
                    <FotoPersona
                      persona={{
                        fullName: guardada.fullName,
                        photoUrl: guardada.id in fotos ? fotos[guardada.id] : guardada.photoUrl,
                      }}
                      subiendo={foto.isPending}
                      onSubir={(file) => foto.mutate({ id: guardada.id, file })}
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        {filas.some((f) => !guardadaDe(f.idNumber)) && (
          <p className="text-xs text-muted-foreground">
            Guarda la lista para poder subir la foto de cada persona.
          </p>
        )}
        {portal.editable && (
          <>
            <button
              type="button"
              disabled={filas.length >= portal.maxStaff}
              onClick={() => setFilas((fs) => [...fs, filaVacia()])}
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand disabled:opacity-50 dark:text-brand-accent"
            >
              <Plus className="h-4 w-4" aria-hidden /> Agregar persona
            </button>
            {guardar.error != null && <ErrorNote error={guardar.error} />}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={guardar.isPending}
                onClick={() => guardar.mutate(false)}
                className="rounded-full px-5 font-bold"
              >
                Guardar
              </Button>
              <Button
                type="button"
                disabled={guardar.isPending || filas.length === 0}
                onClick={() => guardar.mutate(true)}
                className="rounded-full px-5 font-bold"
              >
                Enviar para aprobación
              </Button>
            </div>
          </>
        )}
      </section>

      <section className="space-y-2 rounded-3xl bg-card p-5 shadow-sm print:hidden">
        <p className="text-sm text-muted-foreground">
          Sube aquí lo que pida el organizador: póliza de seguro, permisos o licencias, con su fecha
          de vencimiento.
        </p>
        <DocumentosProveedor
          documentos={docs}
          abrir={(d) => {
            if (d.url && (/^https?:\/\//i.test(d.url) || d.url.startsWith('/'))) {
              window.open(d.url, '_blank', 'noopener,noreferrer')
            }
          }}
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
            El organizador deja de verlo.
          </ConfirmDialog>
        )}
      </section>
    </main>
  )
}
