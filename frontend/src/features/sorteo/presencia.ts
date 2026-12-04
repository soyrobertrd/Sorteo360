/** Los tiempos que se ofrecen para que el ganador confirme su presencia en sala. */
export const TIEMPOS_PRESENCIA = [30, 60, 90, 120] as const
const POR_DEFECTO = 60

const clave = (eventId: string) => `sorteo360.presencia.${eventId}`

/** "0:30", "1:00", "2:00". */
export function minutosYSegundos(segundos: number): string {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

// shortcut: el tiempo vive en este navegador, como los ajustes del tablero; si la consola cambia
// de laptop, pasarlo al sorteo en events-service.
export function leerSegundosPresencia(eventId: string): number {
  try {
    const n = Number(localStorage.getItem(clave(eventId)))
    return (TIEMPOS_PRESENCIA as readonly number[]).includes(n) ? n : POR_DEFECTO
  } catch {
    return POR_DEFECTO
  }
}

export function guardarSegundosPresencia(eventId: string, segundos: number): void {
  try {
    localStorage.setItem(clave(eventId), String(segundos))
  } catch {
    // Sin almacenamiento: queda el tiempo por defecto.
  }
}
