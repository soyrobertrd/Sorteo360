import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Check, Download, ImagePlus, QrCode, Search, X } from 'lucide-react'
import jsPDF from 'jspdf'
import { api } from '@/api'
import { getBrandPalette, hexToRgb } from '@/lib/branding'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { PARTICIPANT_TYPES, type Invitado, type ParticipantType } from '../mockParticipants'
import {
  GAFETE,
  OPCIONES_INICIALES,
  dibujarGafete,
  lineasCabecera,
  recortarPortada,
  type OpcionesGafete,
} from './gafetes'

interface BadgesGeneratorModalProps {
  /** ID del evento para descargar el PDF oficial con QR escaneable desde el backend (`badges.pdf`). */
  eventId?: string
  eventoNombre: string
  invitados: Invitado[]
  isOpen: boolean
  onClose: () => void
  /** Fecha del evento ya formateada; el organizador puede cambiarla. */
  fecha?: string
  /** Lugar del evento; el organizador puede escribirlo o cambiarlo. */
  ubicacion?: string
}

// Cada tipo de invitado toma un tono de la marca, en el orden de `PARTICIPANT_TYPES`.
function colorDelTipo(tipo: string): [number, number, number] {
  const paleta = getBrandPalette()
  const i = Math.max(0, PARTICIPANT_TYPES.indexOf(tipo as ParticipantType))
  return hexToRgb(paleta[i % paleta.length])
}

const PASOS = ['A quién', 'Diseño', 'Descargar']
const MAX_PORTADA_BYTES = 5 * 1024 * 1024

export function BadgesGeneratorModal({
  eventId,
  eventoNombre,
  invitados,
  isOpen,
  onClose,
  fecha = '',
  ubicacion = '',
}: BadgesGeneratorModalProps) {
  const [generandoPdf, setGenerandoPdf] = useState(false)
  const [descargandoOficial, setDescargandoOficial] = useState(false)
  const [opciones, setOpciones] = useState<OpcionesGafete>({
    ...OPCIONES_INICIALES,
    fecha,
    ubicacion,
  })
  const [excluidos, setExcluidos] = useState<Set<string>>(new Set())
  const [busqueda, setBusqueda] = useState('')
  const [paso, setPaso] = useState<1 | 2 | 3>(1)
  const archivo = useRef<HTMLInputElement>(null)

  const set = <K extends keyof OpcionesGafete>(k: K, v: OpcionesGafete[K]) =>
    setOpciones((o) => ({ ...o, [k]: v }))

  const elegidos = useMemo(
    () => invitados.filter((i) => !excluidos.has(i.id)),
    [invitados, excluidos],
  )
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return q
      ? invitados.filter((i) => `${i.nombre} ${i.empresa} ${i.tipo}`.toLowerCase().includes(q))
      : invitados
  }, [invitados, busqueda])

  const alternar = (id: string) =>
    setExcluidos((prev) => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const cargarPortada = (f: File | undefined) => {
    if (!f) return
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type) || f.size > MAX_PORTADA_BYTES) {
      toast.error('Usa una imagen PNG, JPG o WebP de máximo 5 MB.')
      return
    }
    const lector = new FileReader()
    lector.onload = () => {
      recortarPortada(String(lector.result), GAFETE.w, GAFETE.cabecera)
        .then((p) => set('portada', p))
        .catch(() => toast.error('No se pudo leer la imagen.'))
    }
    lector.readAsDataURL(f)
  }

  const descargarOficial = async () => {
    if (!eventId) return
    setDescargandoOficial(true)
    try {
      const blob = await api.getRaffleBadgesPdf(eventId)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Gafetes_Oficial_${eventoNombre.replace(/\s+/g, '_')}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('PDF oficial de gafetes descargado.')
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo descargar el PDF oficial desde el servidor.'
      toast.error(msg)
    } finally {
      setDescargandoOficial(false)
    }
  }

  const descargar = () => {
    setGenerandoPdf(true)
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const marginX = 12
      const marginY = 15
      const gap = 10
      elegidos.forEach((inv, index) => {
        const enHoja = index % 4
        if (index > 0 && enHoja === 0) doc.addPage()
        const x = marginX + (enHoja % 2) * (GAFETE.w + gap)
        const y = marginY + Math.floor(enHoja / 2) * (GAFETE.h + 12)
        dibujarGafete(
          doc,
          x,
          y,
          {
            nombre: inv.nombre,
            empresa: inv.empresa,
            tipo: inv.tipo,
            codigo: inv.id,
            etiquetaId: inv.boleto ? `BOLETO ${inv.boleto}` : `ID: ${inv.id.toUpperCase()}`,
          },
          eventoNombre,
          opciones,
          colorDelTipo(inv.tipo),
        )
        // Guía de corte
        doc.setDrawColor(226, 232, 240)
        doc.rect(x - 1, y - 1, GAFETE.w + 2, GAFETE.h + 2)
      })
      doc.save(`Gafetes_${eventoNombre.replace(/\s+/g, '_')}.pdf`)
    } catch (err) {
      console.error('Error generando gafetes PDF:', err)
      toast.error('Ocurrió un error al compilar los gafetes en PDF.')
    } finally {
      setGenerandoPdf(false)
    }
  }

  if (!isOpen) return null

  const muestra = elegidos[0] ?? invitados[0]
  const lineas = lineasCabecera(eventoNombre, opciones)
  const [r, g, b] = colorDelTipo(muestra?.tipo ?? '')

  const interruptores: [keyof OpcionesGafete, string][] = [
    ['mostrarEvento', 'Nombre del evento'],
    ['mostrarFecha', 'Fecha'],
    ['mostrarUbicacion', 'Ubicación'],
    ['mostrarTipo', 'Tipo de pase'],
    ['mostrarEmpresa', 'Empresa'],
    ['mostrarId', 'Código o boleto'],
  ]
  const campo =
    'w-full rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand dark:bg-slate-800 dark:text-white'

  return (
    <Modal title="Gafetes con QR" onClose={onClose} width="sm:max-w-5xl">
      <ol className="mb-6 flex items-center" aria-label="Pasos">
        {PASOS.map((nombre, i) => {
          const n = i + 1
          const activo = paso === n
          const hecho = paso > n
          return (
            <li
              key={nombre}
              aria-current={activo ? 'step' : undefined}
              className="flex flex-1 items-center last:flex-none"
            >
              <span className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    activo || hecho
                      ? 'bg-brand text-[var(--brand-primary-contrast)]'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                  } ${activo ? 'ring-4 ring-brand/20' : ''}`}
                >
                  {hecho ? <Check size={14} strokeWidth={3} /> : n}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    activo ? 'text-slate-900 dark:text-white' : 'text-slate-500'
                  }`}
                >
                  {nombre}
                </span>
              </span>
              {n < PASOS.length && (
                <span
                  className={`mx-3 h-0.5 flex-1 rounded-full ${
                    hecho ? 'bg-brand' : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              )}
            </li>
          )
        })}
      </ol>
      <div className="grid gap-6 text-xs lg:grid-cols-[1fr_240px]">
        {paso === 1 && (
          <section className="space-y-3">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre, empresa o tipo"
                aria-label="Buscar asistente"
                className={`${campo} pl-9`}
              />
            </div>
            <div className="flex items-center justify-between text-slate-500">
              <span>
                {elegidos.length} de {invitados.length} seleccionados
              </span>
              <span className="flex gap-3 font-semibold text-brand">
                <button type="button" onClick={() => setExcluidos(new Set())}>
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setExcluidos(new Set(invitados.map((i) => i.id)))}
                >
                  Ninguno
                </button>
              </span>
            </div>
            <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {visibles.map((i) => (
                <li key={i.id}>
                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors ${
                      excluidos.has(i.id)
                        ? 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
                        : 'border-brand/30 bg-brand/5'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--brand-primary)]"
                      checked={!excluidos.has(i.id)}
                      onChange={() => alternar(i.id)}
                    />
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: `rgb(${colorDelTipo(i.tipo).join(' ')})` }}
                    >
                      {i.nombre.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {i.nombre}
                      </span>
                      <span className="block truncate text-slate-500">
                        {i.tipo}
                        {i.empresa ? ` · ${i.empresa}` : ''}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
              {visibles.length === 0 && (
                <li className="py-4 text-center text-slate-500">Nadie coincide con la búsqueda.</li>
              )}
            </ul>
          </section>
        )}

        {paso === 2 && (
          <section className="space-y-4">
            <div>
              <span className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-300">
                Portada o fondo de la cabecera
              </span>
              <input
                ref={archivo}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label="Subir portada"
                onChange={(e) => {
                  cargarPortada(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="gap-1.5 rounded-full"
                  onClick={() => archivo.current?.click()}
                >
                  <ImagePlus size={14} />
                  {opciones.portada ? 'Cambiar imagen' : 'Subir imagen'}
                </Button>
                {opciones.portada && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1 rounded-full"
                    onClick={() => set('portada', null)}
                  >
                    <X size={14} />
                    Quitar
                  </Button>
                )}
              </div>
              <p className="mt-1 text-slate-500">PNG, JPG o WebP de hasta 5 MB. Se recorta sola.</p>
            </div>

            <div>
              <span className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-300">
                Qué mostrar
              </span>
              <div className="flex flex-wrap gap-2">
                {interruptores.map(([k, etiqueta]) => {
                  const on = opciones[k] as boolean
                  return (
                    <label
                      key={k}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold transition-colors focus-within:ring-2 focus-within:ring-brand ${
                        on
                          ? 'border-brand bg-brand/10 text-brand'
                          : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={(e) => set(k, e.target.checked as never)}
                      />
                      {on && <Check size={12} strokeWidth={3} />}
                      {etiqueta}
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Fecha
                </span>
                <input
                  value={opciones.fecha}
                  onChange={(e) => set('fecha', e.target.value)}
                  placeholder="Ej.: 18 de diciembre de 2026"
                  className={campo}
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Ubicación
                </span>
                <input
                  value={opciones.ubicacion}
                  onChange={(e) => set('ubicacion', e.target.value)}
                  placeholder="Ej.: Hotel Embajador, Santo Domingo"
                  className={campo}
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                  Línea extra (opcional)
                </span>
                <input
                  value={opciones.linea}
                  onChange={(e) => set('linea', e.target.value)}
                  maxLength={60}
                  placeholder="Ej.: Salón Bávaro"
                  className={campo}
                />
              </label>
            </div>
          </section>
        )}

        {paso === 3 && (
          <section className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
            <p className="text-base font-bold text-slate-900 dark:text-white">Todo listo</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-brand/10 p-4">
                <p className="text-3xl font-black text-brand">{elegidos.length}</p>
                <p className="text-xs text-slate-500">
                  {elegidos.length === 1 ? 'gafete' : 'gafetes'} de 88 × 125 mm
                </p>
              </div>
              <div className="rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">
                <p className="text-3xl font-black text-slate-900 dark:text-white">
                  {Math.ceil(elegidos.length / 4)}
                </p>
                <p className="text-xs text-slate-500">
                  {Math.ceil(elegidos.length / 4) === 1 ? 'hoja' : 'hojas'} A4, con guía de corte
                </p>
              </div>
            </div>
            <p className="text-slate-500">
              {opciones.portada ? 'Con portada. ' : 'Sin portada. '}Revisa la vista previa y
              descarga el PDF.
            </p>
            {eventId && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <p className="font-semibold text-slate-900 dark:text-white">
                  PDF oficial del servidor (QR escaneable)
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Descarga todos los participantes del padrón directamente desde el backend (
                  <code className="font-mono">badges.pdf</code>).
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={descargandoOficial}
                  onClick={() => void descargarOficial()}
                  className="mt-2 gap-1.5 rounded-full"
                >
                  <Download className="h-3.5 w-3.5" />
                  {descargandoOficial
                    ? 'Descargando PDF oficial…'
                    : 'Descargar PDF oficial (backend)'}
                </Button>
              </div>
            )}
          </section>
        )}

        <section className="rounded-2xl bg-slate-100 p-4 dark:bg-slate-800/60 lg:self-start">
          <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Vista previa</h4>
          <div className="mx-auto max-w-55select-none overflow-hidden rounded-2xl bg-white text-center text-slate-900 shadow-xl">
            <div
              className="relative flex flex-col items-center justify-center bg-slate-900 px-3 py-4 text-white"
              style={{
                aspectRatio: `${GAFETE.w} / ${GAFETE.cabecera}`,
                backgroundImage: opciones.portada ? `url(${opciones.portada})` : undefined,
                backgroundSize: 'cover',
              }}
            >
              {opciones.portada && <span className="absolute inset-0 bg-slate-900/50" />}
              <span className="relative space-y-0.5">
                {lineas.map((t, i) => (
                  <span
                    key={i}
                    className={
                      i === 0 && opciones.mostrarEvento
                        ? 'block text-xs font-extrabold leading-tight'
                        : 'block text-xs opacity-90'
                    }
                  >
                    {t}
                  </span>
                ))}
              </span>
            </div>
            {opciones.mostrarTipo && (
              <div
                className="py-1 text-xs font-bold uppercase text-white"
                style={{ backgroundColor: `rgb(${r} ${g} ${b})` }}
              >
                {muestra?.tipo ?? 'Invitado General'}
              </div>
            )}
            <div className="px-3 pb-3 pt-3">
              <p className="text-sm font-black leading-tight">
                {muestra?.nombre ?? 'Nombre del asistente'}
              </p>
              {opciones.mostrarEmpresa && (
                <p className="text-xs text-slate-500">{muestra?.empresa || 'Empresa'}</p>
              )}
              <div className="mx-auto mt-2 flex h-16 w-16 items-center justify-center rounded-xl bg-slate-50">
                <QrCode className="h-12 w-12 text-slate-900" />
              </div>
              {opciones.mostrarId && (
                <p className="mt-1 break-all font-mono text-xs leading-tight text-slate-400">
                  {muestra ? `ID: ${muestra.id.toUpperCase()}` : 'ID'}
                </p>
              )}
            </div>
          </div>
          <p className="mt-2 text-slate-500">Gafete de 88 × 125 mm, 4 por hoja A4.</p>
        </section>
      </div>

      <div className="mt-5 flex justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <Button
          type="button"
          variant="ghost"
          className="rounded-full"
          onClick={() => (paso === 1 ? onClose() : setPaso((paso - 1) as 1 | 2))}
        >
          {paso === 1 ? 'Cancelar' : 'Atrás'}
        </Button>
        {paso < 3 ? (
          <Button
            type="button"
            className="rounded-full px-6 font-bold"
            disabled={paso === 1 && elegidos.length === 0}
            onClick={() => setPaso((paso + 1) as 2 | 3)}
          >
            Siguiente
          </Button>
        ) : (
          <Button
            type="button"
            onClick={descargar}
            disabled={generandoPdf || elegidos.length === 0}
            className="gap-1.5 rounded-full px-6 font-bold"
          >
            <Download className="h-4 w-4" />
            {generandoPdf
              ? 'Generando PDF…'
              : `Descargar ${elegidos.length} ${elegidos.length === 1 ? 'gafete' : 'gafetes'} en PDF`}
          </Button>
        )}
      </div>
    </Modal>
  )
}
