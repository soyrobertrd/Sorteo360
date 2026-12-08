import { useEffect, useState } from 'react'

/** Los tiempos que se ofrecen para que el ganador confirme su presencia en sala: hasta 5 minutos. */
export const TIEMPOS_PRESENCIA = [30, 60, 90, 120, 180, 240, 300] as const
const POR_DEFECTO = 60

/** "0:30", "1:00", "2:00". */
export function minutosYSegundos(segundos: number): string {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}

/** El tiempo guardado en el sorteo (`presenceSeconds`), o 60 s si el servicio no lo trae. */
export function segundosDePresencia(
  raffle: { presenceSeconds?: number } | null | undefined,
): number {
  return raffle?.presenceSeconds ?? POR_DEFECTO
}

/** Los segundos que faltan hasta `hasta` (ms de época), al segundo; nunca menos de 0. */
export function useSegundosHasta(hasta: number): number {
  const calcular = () => Math.max(0, Math.ceil((hasta - Date.now()) / 1000))
  const [segundos, setSegundos] = useState(calcular)
  useEffect(() => {
    setSegundos(calcular())
    const t = setInterval(() => setSegundos(calcular()), 250)
    return () => clearInterval(t)
    // calcular solo depende de hasta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasta])
  return segundos
}
