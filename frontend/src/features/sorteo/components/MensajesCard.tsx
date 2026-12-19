import { Link } from 'react-router-dom'
import { estiloClasicoActivo, MENSAJES_KEY } from '@/features/admin/featureSwitches'
import { useFeatureSwitches } from '@/features/admin/hooks'
import { PeerMessagesModerationPanel } from '@/features/peerMessages'

/** La consola de mensajes del evento; no aparece con el interruptor apagado. */
export function MensajesCard({ eventId }: { eventId: string }) {
  const { stored } = useFeatureSwitches()
  if (!estiloClasicoActivo(stored, MENSAJES_KEY)) return null

  return (
    <section className="space-y-2">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Enlace para los asistentes:{' '}
        <Link className="text-brand underline" to={`/publico/mensajes/${eventId}`}>
          /publico/mensajes/{eventId}
        </Link>
        {' · '}
        <Link
          className="text-brand underline"
          to={`/mensajes-proyector/${eventId}`}
          target="_blank"
        >
          Abrir muro en pantalla
        </Link>
      </p>
      <PeerMessagesModerationPanel eventId={eventId} />
    </section>
  )
}
