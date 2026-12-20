import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api'
import type { PublicEventoDetail } from '@/api/types'
import { Spinner } from '@/components/ui/Feedback'
import { useBranding } from '@/lib/branding'
import { formatDateRange } from '@/lib/format'
import { PortalNotice, TicketQr } from './PortalParts'
import { portalErrorMessage } from './portal'

/** El evento como archivo de calendario de día completo (`DTEND` es exclusivo). */
function calendarioUrl(event: PublicEventoDetail): string {
  const dia = (iso: string, mas = 0) => {
    const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + mas)
    return d.toISOString().slice(0, 10).replaceAll('-', '')
  }
  const lugar = event.cities.map((c) => `${c.name}, ${c.country}`).join(' · ')
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sorteo360//ES',
    'BEGIN:VEVENT',
    `UID:${event.id}@sorteo360`,
    `DTSTAMP:${new Date().toISOString().replaceAll(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART;VALUE=DATE:${dia(event.startDate)}`,
    `DTEND;VALUE=DATE:${dia(event.endDate, 1)}`,
    `SUMMARY:${event.name.replaceAll(/[,;\\\r\n]/g, ' ')}`,
    `LOCATION:${lugar.replaceAll(/[,;\\\r\n]/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`
}

/**
 * `/publico/entrada/<qrCode>`: la entrada de una persona inscrita. El código va en la ruta y no
 * en el fragmento porque es lo que codifica el QR (spec convocatorias/06 §2.3).
 */
export function EntradaPage() {
  const { qrCode = '' } = useParams<{ qrCode: string }>()
  const { logoDarkUrl, organizationName } = useBranding()
  const ticket = useQuery({
    queryKey: ['publico', 'entrada', qrCode],
    queryFn: () => api.getTicket(qrCode),
    retry: false,
  })

  let content
  if (ticket.isLoading) {
    content = <Spinner />
  } else if (ticket.error || !ticket.data) {
    content = (
      <div className="rounded-2xl bg-card p-6 text-foreground sm:col-span-2">
        <PortalNotice tone="danger" title="No encontramos esta entrada">
          {portalErrorMessage(ticket.error)}
        </PortalNotice>
      </div>
    )
  } else {
    const { reference, name, company, event } = ticket.data
    const qr = api.ticketQrUrl(qrCode)
    content = (
      <>
        <div className="space-y-4 rounded-3xl bg-white p-8 text-center text-slate-900 shadow-2xl">
          <span className="inline-block rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
            Tu entrada
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-balance">{event.name}</h1>
          <p className="text-sm text-slate-600">
            {formatDateRange(event.startDate, event.endDate)}
          </p>
          <div className="border-t-2 border-dashed border-slate-200 pt-4">
            <TicketQr src={qr} />
          </div>
          <div>
            <p className="text-lg font-bold">{name}</p>
            {company && <p className="text-sm text-slate-600">{company}</p>}
            <p className="mt-2 text-xs text-slate-500">
              Referencia: <span className="font-mono font-bold text-slate-900">{reference}</span>
            </p>
          </div>
        </div>
        <div className="space-y-4 self-center">
          <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
            Guárdala antes de salir
          </h2>
          <p className="text-white/80">
            Con el brillo alto, la puerta la lee más rápido. Presenta este código QR en la entrada.
          </p>
          <div className="flex flex-col gap-3 sm:max-w-xs">
            <a
              href={qr}
              download={`entrada-${reference}.png`}
              className="rounded-xl bg-brand-accent px-5 py-3 text-center text-sm font-bold text-brand-night"
            >
              Descargar entrada
            </a>
            <a
              href={calendarioUrl(event)}
              download={`${event.id}.ics`}
              className="rounded-xl px-5 py-3 text-center text-sm font-bold text-white ring-1 ring-white/40"
            >
              Agregar a mi calendario
            </a>
          </div>
        </div>
      </>
    )
  }

  return (
    <div className="min-h-dvh bg-brand-night text-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <Link to="/" aria-label="Página principal">
          <img src={logoDarkUrl} alt={organizationName} className="h-9 w-auto" />
        </Link>
        <span className="text-sm text-white/70">Entrada</span>
      </header>
      <main className="mx-auto grid max-w-5xl items-start gap-10 px-6 pb-16 pt-6 sm:grid-cols-[360px_1fr]">
        {content}
      </main>
    </div>
  )
}
