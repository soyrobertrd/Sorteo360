import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type { EventoImage } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { errorMessage } from '@/lib/errorMessage'

const MAX_BYTES = 10 * 1024 * 1024

/** Descarga la URL de contenido de una imagen del evento y libera el blob al cambiar o desmontar. */
function usePortadaUrl(cover: EventoImage | null | undefined): string | null {
  const storedFileId = cover && !cover.missing ? cover.storedFileId : null
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!storedFileId) {
      setUrl(null)
      return
    }
    let cancelled = false
    let objectUrl: string | null = null
    api
      .getFileContentUrl(storedFileId)
      .then((loaded) => {
        if (cancelled) {
          if (loaded.startsWith('blob:')) URL.revokeObjectURL(loaded)
          return
        }
        objectUrl = loaded
        setUrl(loaded)
      })
      .catch(() => {
        if (!cancelled) setUrl(null)
      })
    return () => {
      cancelled = true
      if (objectUrl && objectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [storedFileId])

  return url
}

/** Miniatura de portada para las tarjetas de `/eventos`. No ocupa espacio si el evento no tiene portada. */
export function PortadaMiniatura({
  cover,
  alt,
}: {
  cover: EventoImage | null | undefined
  alt: string
}) {
  const url = usePortadaUrl(cover)
  if (!url) return null
  return (
    <div className="-mx-5 -mt-5 mb-4 overflow-hidden rounded-t-xl border-b border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
      <img src={url} alt={alt} className="h-32 w-full object-cover" loading="lazy" />
    </div>
  )
}

/** Tarjeta de portada en la ficha del evento: muestra la imagen actual y permite subir o quitar. */
export function PortadaEventoCard({
  eventId,
  eventName,
  images,
  canWrite,
}: {
  eventId: string
  eventName: string
  images: EventoImage[] | null | undefined
  canWrite: boolean
}) {
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [confirmandoQuitar, setConfirmandoQuitar] = useState(false)
  const cover = images?.find((img) => img.kind === 'Cover' && !img.missing) ?? null
  const url = usePortadaUrl(cover)

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ['eventos'] })
  }

  const subir = useMutation({
    mutationFn: (file: File) => api.uploadEventoImage(eventId, file, 'Cover'),
    onSuccess: () => {
      invalidar()
      toast.success('Portada actualizada')
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const quitar = useMutation({
    mutationFn: (imageId: string) => api.deleteEventoImage(eventId, imageId),
    onSuccess: () => {
      setConfirmandoQuitar(false)
      invalidar()
      toast.success('Portada eliminada')
    },
    onError: (err) => toast.error(errorMessage(err)),
  })

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (/\.heic$|\.heif$/i.test(file.name)) {
      toast.error('El formato HEIC no es compatible. Usa JPG, PNG o WebP.')
      return
    }
    if (file.size > MAX_BYTES) {
      toast.error('La imagen supera el límite de 10 MB.')
      return
    }
    subir.mutate(file)
  }

  if (!cover && !canWrite) return null

  return (
    <Card className="border border-slate-200 p-5 dark:border-slate-800">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Portada</h2>
        {canWrite && (
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={onFileChange}
              aria-label="Subir portada del evento"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={subir.isPending || quitar.isPending}
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              {subir.isPending ? 'Subiendo…' : cover ? 'Cambiar' : 'Subir'}
            </Button>
            {cover && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={subir.isPending || quitar.isPending}
                onClick={() => setConfirmandoQuitar(true)}
                aria-label="Quitar portada"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        )}
      </div>

      {url ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
          <img
            src={url}
            alt={`Portada de ${eventName}`}
            className="aspect-[16/9] w-full object-cover"
          />
        </div>
      ) : (
        <button
          type="button"
          disabled={!canWrite || subir.isPending}
          onClick={() => inputRef.current?.click()}
          className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 text-xs text-slate-500 transition-colors hover:border-brand hover:text-brand disabled:pointer-events-none dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400"
        >
          <ImagePlus className="h-5 w-5" aria-hidden />
          <span>{subir.isPending ? 'Subiendo imagen…' : 'Subir imagen de portada'}</span>
          <span className="text-[11px] text-slate-400">JPG, PNG o WebP hasta 10 MB</span>
        </button>
      )}

      {confirmandoQuitar && (
        <ConfirmDialog
          title="¿Quitar la portada?"
          confirmLabel="Quitar portada"
          destructive
          pending={quitar.isPending}
          onCancel={() => setConfirmandoQuitar(false)}
          onConfirm={() => {
            if (cover) quitar.mutate(cover.id)
          }}
        >
          La imagen dejará de mostrarse en la ficha y en la lista de eventos.
        </ConfirmDialog>
      )}
    </Card>
  )
}
