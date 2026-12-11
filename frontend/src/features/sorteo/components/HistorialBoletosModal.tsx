import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Modal } from '@/components/ui/Modal'
import { formatDateTime } from '@/lib/format'
import { useRaffleTicketHistory } from '../hooks'

/** Quién cambió los boletos de quién: la evidencia ante un reclamo por la ponderación. */
export function HistorialBoletosModal({
  eventId,
  onClose,
}: {
  eventId: string
  onClose: () => void
}) {
  const historial = useRaffleTicketHistory(eventId)

  return (
    <Modal title="Historial de boletos" onClose={onClose}>
      {historial.isLoading ? (
        <Spinner />
      ) : historial.error ? (
        <ErrorNote error={historial.error} />
      ) : historial.data?.length ? (
        <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
          {historial.data.map((c, i) => (
            <li key={i} className="py-2">
              <p className="font-semibold text-slate-900 dark:text-white">
                {c.fullName}: {c.previousTickets.toLocaleString('es-DO')} →{' '}
                {c.newTickets.toLocaleString('es-DO')}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {formatDateTime(c.changedAt)} · {c.changedByName ?? 'Sin usuario'} · {c.source}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-slate-500">Nadie ha cambiado boletos en este padrón.</p>
      )}
    </Modal>
  )
}
