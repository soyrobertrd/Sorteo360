import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, MapPin } from 'lucide-react'
import type { PublicEventoDetail } from '@/api/types'
import { Callout, type CalloutTone } from '@/components/ui/Callout'
import { formatDateRange } from '@/lib/format'
import { cn } from '@/lib/utils'

/** El marco de las tres páginas de los enlaces del correo, dentro de `PublicLayout`. */
export function PortalPage({ children, ancho }: { children: ReactNode; ancho?: boolean }) {
  return (
    <div
      className={cn('mx-auto w-full max-w-2xl space-y-6 px-4 py-10 sm:py-14', ancho && 'max-w-6xl')}
    >
      {children}
    </div>
  )
}

/** Nombre, fechas y sedes del evento, en la franja oscura. */
export function PortalEvent({ event }: { event: PublicEventoDetail }) {
  const sedes = event.cities.map((c) => `${c.name}, ${c.country}`).join(' · ')
  return (
    <div className="space-y-3 rounded-2xl bg-brand-night p-6 text-white sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{event.name}</h1>
      <p className="flex items-center gap-2 text-sm text-white/80">
        <Calendar size={16} className="shrink-0 text-brand-accent" />
        {formatDateRange(event.startDate, event.endDate)}
      </p>
      {sedes && (
        <p className="flex items-center gap-2 text-sm text-white/80">
          <MapPin size={16} className="shrink-0 text-brand-accent" />
          {sedes}
        </p>
      )}
    </div>
  )
}

/** El contexto de una pantalla partida: el evento en la franja oscura (o un título suelto). */
export function PortalContexto({ event, titulo }: { event?: PublicEventoDetail; titulo?: string }) {
  if (!event) {
    return (
      <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {titulo ?? 'Tu invitación'}
      </h1>
    )
  }
  const sedes = event.cities.map((c) => `${c.name}, ${c.country}`).join(' · ')
  return (
    <div className="space-y-4">
      <span className="inline-block rounded-full border border-brand-accent/60 px-3 py-1 text-xs font-semibold text-brand-accent">
        Invitación
      </span>
      <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">{event.name}</h1>
      <p className="text-white/80">{formatDateRange(event.startDate, event.endDate)}</p>
      {sedes && <p className="text-sm text-white/70">{sedes}</p>}
    </div>
  )
}

/** Un estado final de la página: enlace inválido, puerta cerrada, demasiados intentos. */
export function PortalNotice({
  tone,
  title,
  children,
}: {
  tone: CalloutTone
  title: string
  children: ReactNode
}) {
  return (
    <div className="space-y-4">
      <Callout tone={tone} title={title}>
        {children}
      </Callout>
      <Link
        to="/publico/eventos"
        className="inline-block text-sm font-bold text-brand hover:underline dark:text-brand-accent"
      >
        Ver la cartelera de eventos
      </Link>
    </div>
  )
}

/** La imagen del QR de una entrada, servida por convocatorias-service. */
export function TicketQr({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt="Código QR de la entrada"
      width={200}
      height={200}
      className="mx-auto h-50 w-50 rounded-lg border border-slate-200 bg-white p-2"
    />
  )
}

/**
 * Un reenvío del formulario: la persona ya estaba inscrita. No se muestra la entrada (quien sabe un
 * correo ajeno no la saca); se le reenvió por correo a su dueña.
 */
export function YaInscritoAviso() {
  return (
    <PortalNotice tone="info" title="Ya estabas inscrito">
      Te reenviamos la confirmación con tu entrada al correo que escribiste. Revisa tu bandeja de
      entrada y la carpeta de correo no deseado.
    </PortalNotice>
  )
}
