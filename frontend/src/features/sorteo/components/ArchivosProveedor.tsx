import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Camera, FileText, Trash2, Upload } from 'lucide-react'
import type { VendorDocument, VendorStaffMember } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Field, TextInput } from '@/components/ui/Field'
import { FotoPremio } from './FotoPremio'
import { estadoDocumento, fechaCorta } from '../proveedores'

/** La foto de la persona, o sus iniciales; con `onSubir`, un botón para cambiarla. */
export function FotoPersona({
  persona,
  tamano = 'h-10 w-10',
  onSubir,
  subiendo,
}: {
  persona: Pick<VendorStaffMember, 'fullName' | 'photoUrl'>
  tamano?: string
  onSubir?: (file: File) => void
  subiendo?: boolean
}) {
  const iniciales = persona.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  const foto = persona.photoUrl ? (
    <FotoPremio
      src={persona.photoUrl}
      alt={`Foto de ${persona.fullName}`}
      className={`${tamano} shrink-0 rounded-lg object-cover`}
    />
  ) : (
    <span
      aria-hidden
      className={`${tamano} flex shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500 dark:bg-slate-800`}
    >
      {iniciales}
    </span>
  )
  if (!onSubir) return foto
  const elegir = (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (archivo) onSubir(archivo)
  }
  return (
    <span className="flex items-center gap-2">
      {foto}
      <label
        className={`inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold dark:border-slate-700 ${subiendo ? 'opacity-50' : ''}`}
      >
        <Camera className="h-3.5 w-3.5" aria-hidden />
        {persona.photoUrl ? 'Cambiar foto' : 'Subir foto'}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="user"
          className="sr-only"
          aria-label={`Foto de ${persona.fullName}`}
          disabled={subiendo}
          onChange={elegir}
        />
      </label>
    </span>
  )
}

/**
 * Documentos del proveedor (seguro, permisos, licencias): lista con su vencimiento y, con
 * `onSubir`, el formulario para agregar uno. `abrir` decide cómo se abre el archivo: con sesión
 * en la consola, por el enlace en el portal.
 */
export function DocumentosProveedor({
  documentos,
  abrir,
  onSubir,
  onBorrar,
  subiendo,
}: {
  documentos: VendorDocument[]
  abrir: (d: VendorDocument) => void
  onSubir?: (body: { name: string; expiresOn: string | null; file: File }) => void
  onBorrar?: (d: VendorDocument) => void
  subiendo?: boolean
}) {
  const [form, setForm] = useState<{ name: string; expiresOn: string; file: File | null }>({
    name: '',
    expiresOn: '',
    file: null,
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!form.file || !onSubir) return
    onSubir({ name: form.name.trim(), expiresOn: form.expiresOn || null, file: form.file })
    setForm({ name: '', expiresOn: '', file: null })
    ;(e.target as HTMLFormElement).reset()
  }
  return (
    <section aria-label="Documentos" className="space-y-2">
      <h4 className="text-sm font-semibold">Documentos</h4>
      {documentos.length === 0 ? (
        <p className="text-sm text-slate-500">Sin documentos.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {documentos.map((d) => {
            const estado = estadoDocumento(d.expiresOn)
            return (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => abrir(d)}
                  className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
                >
                  <FileText className="h-4 w-4" aria-hidden /> {d.name}
                </button>
                <span className="flex items-center gap-2 text-xs">
                  {d.expiresOn ? (
                    <span
                      className={
                        estado === 'vencido'
                          ? 'font-bold text-red-700 dark:text-red-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }
                    >
                      {estado === 'vencido' ? 'Vencido el' : 'Vence el'} {fechaCorta(d.expiresOn)}
                    </span>
                  ) : (
                    <span className="text-slate-500">Sin vencimiento</span>
                  )}
                  {onBorrar && (
                    <button
                      type="button"
                      aria-label={`Borrar ${d.name}`}
                      onClick={() => onBorrar(d)}
                      className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {onSubir && (
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Field label="Nombre del documento">
            <TextInput
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Póliza de seguro"
            />
          </Field>
          <Field label="Vence">
            <TextInput
              type="date"
              value={form.expiresOn}
              onChange={(e) => setForm((f) => ({ ...f, expiresOn: e.target.value }))}
            />
          </Field>
          <Field label="Archivo (PDF o imagen)">
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setForm((f) => ({ ...f, file: e.target.files?.[0] ?? null }))}
              className="text-sm"
            />
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={!form.file || subiendo}>
              <Upload className="mr-1 h-4 w-4" aria-hidden /> Subir documento
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
