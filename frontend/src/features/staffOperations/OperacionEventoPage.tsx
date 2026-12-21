import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { StaffShiftsPanel, TeamShareLinksPanel } from './index'

export function OperacionEventoPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()

  if (!eventId) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        No se encontró el identificador del evento.
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={`/eventos/${eventId}`}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver al evento
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Operación del evento
          </h1>
          <p className="text-sm text-muted-foreground">
            Gestiona turnos del personal, tareas asignadas y enlaces temporales de acceso para tu
            equipo.
          </p>
        </div>
      </div>

      <div className="space-y-6">
        <StaffShiftsPanel eventId={eventId} />
        <TeamShareLinksPanel eventId={eventId} />
      </div>
    </div>
  )
}
