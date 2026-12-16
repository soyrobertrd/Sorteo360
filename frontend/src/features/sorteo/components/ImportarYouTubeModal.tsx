import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import type { ImportYouTubeCommentsResponse } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'

interface ImportarYouTubeModalProps {
  eventId: string
  onClose: () => void
  onImported: (result: ImportYouTubeCommentsResponse) => void
}

export function ImportarYouTubeModal({
  eventId,
  onClose,
  onImported,
}: ImportarYouTubeModalProps) {
  const queryClient = useQueryClient()
  const [videoUrl, setVideoUrl] = useState('')
  const [keyword, setKeyword] = useState('')
  const [deduplicateByAuthor, setDeduplicateByAuthor] = useState(true)
  const [replaceExisting, setReplaceExisting] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!videoUrl.trim() || pending) return
    setPending(true)
    setError(null)
    try {
      const result = await api.importYouTubeComments(eventId, {
        videoUrl: videoUrl.trim(),
        keyword: keyword.trim() || null,
        deduplicateByAuthor,
        replaceExisting,
        apiKey: apiKey.trim() || null,
      })
      await queryClient.invalidateQueries({ queryKey: ['raffle-participants', eventId] })
      await queryClient.invalidateQueries({ queryKey: ['raffle', eventId] })
      onImported(result)
    } catch (err) {
      setError(err)
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal title="Importar comentarios de YouTube" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Carga al padrón las personas que comentaron en un video público de YouTube.
        </p>

        <Field label="Enlace o ID del video de YouTube" required>
          <TextInput
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            required
          />
        </Field>

        <Field label="Palabra clave o hashtag (opcional)">
          <TextInput
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="#Sorteo360"
          />
        </Field>

        <Field label="Clave de YouTube Data API (opcional si ya está configurada en el servidor)">
          <TextInput
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIza..."
          />
        </Field>

        <div className="space-y-2 pt-1">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={deduplicateByAuthor}
              onChange={(e) => setDeduplicateByAuthor(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Un comentario por canal (evitar duplicados)
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Reemplazar el padrón actual
          </label>
        </div>

        {error != null && <ErrorNote error={error} />}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" disabled={pending || !videoUrl.trim()}>
            {pending ? 'Importando…' : 'Importar comentarios'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
