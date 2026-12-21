import { descargarBlob } from './download'

/** Generador de archivo `.ics` (RFC 5545) en el navegador, sin librerías externas. */

// ---------- Evento de día completo (convocatorias y portal público) ----------

export interface IcsEvent {
  title: string
  description?: string
  location?: string
  /** Fecha `YYYY-MM-DD`, evento de día completo. */
  startDate: string
  endDate: string
}

/** En iCalendar el `DTEND` de un día completo es el primer día que ya no cuenta. */
export function diaSiguiente(fecha: string): string {
  const d = new Date(`${fecha}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** Descarga un `.ics` de día completo: sin horas inventadas, así no se corre por zona horaria. */
export function downloadIcs(filename: string, event: IcsEvent): void {
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}@sorteo360`
  const dtstamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const dia = (f: string) => f.replace(/-/g, '')

  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sorteo360//Portal//ES',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;VALUE=DATE:${dia(event.startDate)}`,
    `DTEND;VALUE=DATE:${dia(diaSiguiente(event.endDate))}`,
    `SUMMARY:${escaparIcs(event.title)}`,
    event.location ? `LOCATION:${escaparIcs(event.location)}` : null,
    event.description ? `DESCRIPTION:${escaparIcs(event.description)}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter((linea): linea is string => linea !== null)

  const blob = new Blob([lineas.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  descargarBlob(blob, `${filename}.ics`)
}

// ---------- Evento con hora ----------

export interface EventoCalendarioIcs {
  uid: string
  titulo: string
  descripcion?: string | null
  ubicacion?: string | null
  inicioIso: string
  finIso?: string | null
}

function escaparIcs(texto?: string | null): string {
  return (texto ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
}

function fechaUtcIcs(iso: string, horaPorDefecto: string): string {
  const fecha = iso.includes('T') ? new Date(iso) : new Date(`${iso}T${horaPorDefecto}-04:00`)
  return fecha
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
}

export function generarArchivoIcs(ev: EventoCalendarioIcs): string {
  const dtStart = fechaUtcIcs(ev.inicioIso, '09:00:00')
  const dtEnd = fechaUtcIcs(ev.finIso || ev.inicioIso, '18:00:00')
  const dtStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')

  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sorteo360//Portal//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escaparIcs(ev.uid)}@sorteo360`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escaparIcs(ev.titulo)}`,
  ]
  if (ev.descripcion) lineas.push(`DESCRIPTION:${escaparIcs(ev.descripcion)}`)
  if (ev.ubicacion) lineas.push(`LOCATION:${escaparIcs(ev.ubicacion)}`)
  lineas.push('END:VEVENT', 'END:VCALENDAR', '')
  return lineas.join('\r\n')
}

export function descargarEventoIcs(ev: EventoCalendarioIcs): void {
  const contenido = generarArchivoIcs(ev)
  const blob = new Blob([contenido], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `evento-${ev.uid}.ics`
  a.click()
  URL.revokeObjectURL(url)
}
