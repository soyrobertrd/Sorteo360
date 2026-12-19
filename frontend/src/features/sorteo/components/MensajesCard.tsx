import { Copy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { estiloClasicoActivo, MENSAJES_KEY } from '@/features/admin/featureSwitches'
import { useFeatureSwitches } from '@/features/admin/hooks'
import { PeerMessagesModerationPanel } from '@/features/peerMessages'

/** La consola de mensajes del evento; no aparece con el interruptor apagado. */
export function MensajesCard({ eventId }: { eventId: string }) {
  const { stored } = useFeatureSwitches()
  if (!estiloClasicoActivo(stored, MENSAJES_KEY)) return null

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
        <span>Enlace para los asistentes:</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1"
          onClick={() => {
            void navigator.clipboard
              .writeText(`${window.location.origin}/publico/mensajes/${eventId}`)
              .then(() => toast.success('Enlace copiado'))
              .catch(() => toast.error('No se pudo copiar el enlace'))
          }}
        >
          <Copy size={14} /> Copiar enlace
        </Button>
        <Link
          className="text-brand underline"
          to={`/mensajes-proyector/${eventId}`}
          target="_blank"
        >
          Abrir muro en pantalla
        </Link>
      </div>
      <PeerMessagesModerationPanel eventId={eventId} />
    </section>
  )
}
