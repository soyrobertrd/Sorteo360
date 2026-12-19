import { Copy, ExternalLink } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Encabezado } from '@/components/ui/Encabezado'
import { estiloClasicoActivo, MENSAJES_KEY } from '@/features/admin/featureSwitches'
import { useFeatureSwitches } from '@/features/admin/hooks'
import { useEvento } from '@/features/eventos/hooks'
import { PeerMessagesModerationPanel } from './PeerMessagesModerationPanel'

/** `/mensajes/:eventId`: la consola de mensajes del evento, con ruta propia. */
export function MensajesConsolaPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const { stored } = useFeatureSwitches()
  const { data: evento } = useEvento(eventId)
  const activo = estiloClasicoActivo(stored, MENSAJES_KEY)

  const copiar = () =>
    void navigator.clipboard
      .writeText(`${window.location.origin}/publico/mensajes/${eventId}`)
      .then(() => toast.success('Enlace copiado'))
      .catch(() => toast.error('No se pudo copiar el enlace'))

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Sorteos', to: '/sorteo/sorteos' },
            { label: evento?.name ?? 'Evento', to: `/sorteo/sorteos/${eventId}` },
            { label: 'Mensajes' },
          ]}
        />
        <Encabezado
          titulo="Mensajes entre compañeros"
          descripcion="Los asistentes se dejan mensajes con su pase; tú los moderas y los proyectas."
          acciones={
            activo && (
              <>
                <Button type="button" variant="outline" className="gap-1" onClick={copiar}>
                  <Copy size={14} /> Copiar enlace del pase
                </Button>
                <Button
                  type="button"
                  className="gap-1"
                  onClick={() => window.open(`/mensajes-proyector/${eventId}`, '_blank')}
                >
                  Abrir muro en proyector <ExternalLink size={14} />
                </Button>
              </>
            )
          }
        />
      </div>
      {activo ? (
        <PeerMessagesModerationPanel eventId={eventId} />
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Los mensajes están apagados. Un administrador puede encenderlos en Interruptores de
          funciones.
        </p>
      )}
    </div>
  )
}
