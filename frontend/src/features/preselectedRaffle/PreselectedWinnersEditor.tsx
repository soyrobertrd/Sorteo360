import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Award,
  Building2,
  ImagePlus,
  Info,
  Link2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import {
  ALLOWED_PHOTO_MIME_TYPES,
  preselectedWinnersStore,
  validatePhotoFile,
  validateSafePhotoUrl,
} from './storage'
import type { PreselectedWinner } from './types'

export interface PreselectedWinnersEditorProps {
  eventId: string
  /** Lista controlada opcional; si se omite, el componente usa `preselectedWinnersStore`. */
  winners?: PreselectedWinner[]
  /** Callback al cambiar la lista de ganadores. */
  onChange?: (winners: PreselectedWinner[]) => void
}

type PhotoMode = 'upload' | 'url'

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('No se pudo leer la imagen seleccionada.'))
      }
    }
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'))
    reader.readAsDataURL(file)
  })
}

export function PreselectedWinnersEditor({
  eventId,
  winners: controlledWinners,
  onChange,
}: PreselectedWinnersEditorProps) {
  const [internalWinners, setInternalWinners] = useState<PreselectedWinner[]>(() =>
    preselectedWinnersStore.list(eventId),
  )
  const winners = controlledWinners ?? internalWinners

  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [prize, setPrize] = useState('')
  const [company, setCompany] = useState('')
  const [message, setMessage] = useState('')
  const [photoMode, setPhotoMode] = useState<PhotoMode>('upload')
  const [photoUrl, setPhotoUrl] = useState('')
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const syncWinners = (next: PreselectedWinner[]) => {
    if (!controlledWinners) {
      setInternalWinners(next)
    }
    onChange?.(next)
  }

  const resetForm = () => {
    setEditingId(null)
    setName('')
    setPrize('')
    setCompany('')
    setMessage('')
    setPhotoUrl('')
    setPhotoError(null)
    setFormError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const validation = validatePhotoFile(file)
    if (!validation.valid) {
      setPhotoError(validation.error)
      event.target.value = ''
      return
    }

    try {
      const dataUrl = await readFileAsDataUrl(file)
      const urlValidation = validateSafePhotoUrl(dataUrl)
      if (!urlValidation.valid) {
        setPhotoError(urlValidation.error)
        return
      }
      setPhotoError(null)
      setPhotoUrl(dataUrl)
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'No se pudo procesar la imagen.')
    }
  }

  const handlePhotoUrlChange = (value: string) => {
    setPhotoUrl(value)
    if (!value.trim()) {
      setPhotoError(null)
      return
    }
    const check = validateSafePhotoUrl(value)
    setPhotoError(check.valid ? null : check.error)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)

    if (!name.trim()) {
      setFormError('El nombre del ganador es obligatorio.')
      return
    }
    if (!prize.trim()) {
      setFormError('El premio es obligatorio.')
      return
    }
    if (photoUrl.trim()) {
      const check = validateSafePhotoUrl(photoUrl)
      if (!check.valid) {
        setPhotoError(check.error)
        return
      }
    }

    try {
      if (editingId) {
        preselectedWinnersStore.update(eventId, editingId, {
          name,
          prize,
          company,
          message,
          photoUrl,
        })
      } else {
        preselectedWinnersStore.create(eventId, {
          name,
          prize,
          company,
          message,
          photoUrl: photoUrl || undefined,
        })
      }
      syncWinners(preselectedWinnersStore.list(eventId))
      resetForm()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'No se pudo guardar el ganador.')
    }
  }

  const handleEdit = (winner: PreselectedWinner) => {
    setEditingId(winner.id)
    setName(winner.name)
    setPrize(winner.prize)
    setCompany(winner.company ?? '')
    setMessage(winner.message ?? '')
    setPhotoUrl(winner.photoUrl ?? '')
    setPhotoMode(winner.photoUrl?.startsWith('https://') ? 'url' : 'upload')
    setPhotoError(null)
    setFormError(null)
  }

  const handleDelete = (id: string) => {
    preselectedWinnersStore.remove(eventId, id)
    if (editingId === id) {
      resetForm()
    }
    syncWinners(preselectedWinnersStore.list(eventId))
  }

  const handleMove = (id: string, direction: 'up' | 'down') => {
    const next = preselectedWinnersStore.move(eventId, id, direction)
    syncWinners(next)
  }

  return (
    <section className="space-y-6" aria-label="Editor de ganadores preseleccionados">
      {/* Aviso explícito de transparencia */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-0.5 text-sm">
          <p className="font-semibold">Ganadores preseleccionados (no sorteo aleatorio)</p>
          <p className="text-amber-900/80 dark:text-amber-100/80">
            Esta lista define ganadores asignados previamente para su revelación controlada en
            pantalla. No ejecuta ninguna selección aleatoria.
          </p>
        </div>
      </div>

      {/* Formulario */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-sm"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--foreground)]">
            {editingId ? 'Editar ganador preseleccionado' : 'Agregar ganador preseleccionado'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
            >
              <X className="h-3.5 w-3.5" />
              Cancelar edición
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--foreground)]">Nombre completo *</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. María Pérez"
              required
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand-primary)]"
            />
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--foreground)]">Premio *</span>
            <input
              type="text"
              value={prize}
              onChange={(e) => setPrize(e.target.value)}
              placeholder="Ej. Reconocimiento Excelencia 2026"
              required
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand-primary)]"
            />
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--foreground)]">Empresa o departamento</span>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Ej. Innovación y Datos"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand-primary)]"
            />
          </label>

          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--foreground)]">Mensaje opcional</span>
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Ej. ¡Gracias por tu liderazgo!"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand-primary)]"
            />
          </label>
        </div>

        {/* Carga de foto */}
        <div className="space-y-3 rounded-lg border border-dashed border-[var(--border)] bg-[var(--muted)]/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-[var(--foreground)]">
              Foto del ganador (JPG, PNG o WebP, máx. 2 MB)
            </span>
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--card)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPhotoMode('upload')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  photoMode === 'upload'
                    ? 'bg-[var(--brand-primary)] text-[var(--primary-foreground)]'
                    : 'text-[var(--muted-foreground)]'
                }`}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Subir foto
              </button>
              <button
                type="button"
                onClick={() => setPhotoMode('url')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  photoMode === 'url'
                    ? 'bg-[var(--brand-primary)] text-[var(--primary-foreground)]'
                    : 'text-[var(--muted-foreground)]'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                URL https://
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {photoUrl && !photoError ? (
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <img
                  src={photoUrl}
                  alt={name || 'Vista previa de ganador'}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoUrl('')
                    setPhotoError(null)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  aria-label="Quitar foto"
                  className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-black"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)]">
                <ImagePlus className="h-6 w-6" />
              </div>
            )}

            <div className="flex-1 space-y-2">
              {photoMode === 'upload' ? (
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ALLOWED_PHOTO_MIME_TYPES.join(',')}
                  onChange={handleFileChange}
                  className="block w-full text-sm text-[var(--muted-foreground)] file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--brand-primary)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--primary-foreground)] hover:file:opacity-90"
                />
              ) : (
                <input
                  type="url"
                  value={photoUrl.startsWith('data:') ? '' : photoUrl}
                  onChange={(e) => handlePhotoUrlChange(e.target.value)}
                  placeholder="https://cdn.ejemplo.com/ganador.jpg"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-[var(--brand-primary)]"
                />
              )}
              {photoError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {photoError}
                </p>
              )}
            </div>
          </div>
        </div>

        {formError && (
          <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
            {formError}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={Boolean(photoError)}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand-primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editingId ? 'Guardar cambios' : 'Agregar ganador'}
          </button>
        </div>
      </form>

      {/* Lista ordenada */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">
            Orden de revelación ({winners.length})
          </h3>
        </div>

        {winners.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
            Aún no hay ganadores preseleccionados. Agrega el primero con el formulario de arriba.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {winners.map((winner, index) => (
              <li
                key={winner.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-sm sm:flex-nowrap"
              >
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--muted)] text-xs font-bold text-[var(--foreground)]">
                  #{index + 1}
                </span>

                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--muted)]">
                  {winner.photoUrl ? (
                    <img
                      src={winner.photoUrl}
                      alt={winner.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[var(--muted-foreground)]">
                      {getInitials(winner.name)}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                    {winner.name}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--muted-foreground)]">
                    <span className="inline-flex items-center gap-1">
                      <Award className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                      {winner.prize}
                    </span>
                    {winner.company && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        {winner.company}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMove(winner.id, 'up')}
                    disabled={index === 0}
                    aria-label={`Subir a ${winner.name}`}
                    className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(winner.id, 'down')}
                    disabled={index === winners.length - 1}
                    aria-label={`Bajar a ${winner.name}`}
                    className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(winner)}
                    aria-label={`Editar a ${winner.name}`}
                    className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(winner.id)}
                    aria-label={`Eliminar a ${winner.name}`}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
