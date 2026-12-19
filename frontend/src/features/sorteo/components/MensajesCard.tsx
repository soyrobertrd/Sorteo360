import { MessageSquareHeart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { estiloClasicoActivo, MENSAJES_KEY } from '@/features/admin/featureSwitches'
import { useFeatureSwitches } from '@/features/admin/hooks'

/** Enlace a la consola de mensajes del evento (`/mensajes/:eventId`); apagado, no aparece. */
export function MensajesCard({ eventId }: { eventId: string }) {
  const { stored } = useFeatureSwitches()
  if (!estiloClasicoActivo(stored, MENSAJES_KEY)) return null

  return (
    <Link
      to={`/mensajes/${eventId}`}
      className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm shadow-sm transition-shadow hover:shadow-md dark:bg-slate-900"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/10 text-brand">
        <MessageSquareHeart size={18} />
      </span>
      <span>
        <b className="block text-slate-900 dark:text-white">Mensajes entre compañeros</b>
        <span className="text-slate-600 dark:text-slate-400">
          Moderar, copiar el enlace del pase y abrir el muro.
        </span>
      </span>
    </Link>
  )
}
