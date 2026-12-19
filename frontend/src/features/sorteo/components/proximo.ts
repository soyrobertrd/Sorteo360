import type { RaffleListItem } from '@/api/types'

/** Días de calendario desde hoy hasta una fecha `YYYY-MM-DD`; negativo si ya pasó. */
export function diasHasta(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number)
  const hoy = new Date()
  const base = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  return Math.round((Date.UTC(a, m - 1, d) - base) / 86_400_000)
}

/** El sorteo en curso; si no, el borrador con la fecha más cercana por venir. */
export function elegirProximo(sorteos: RaffleListItem[]): RaffleListItem | undefined {
  const borradores = sorteos
    .filter((s) => s.state === 'draft')
    .sort((x, y) => x.eventStartDate.localeCompare(y.eventStartDate))
  return (
    sorteos.find((s) => s.state === 'in_progress') ??
    borradores.find((s) => diasHasta(s.eventStartDate) >= 0) ??
    borradores.at(-1)
  )
}
