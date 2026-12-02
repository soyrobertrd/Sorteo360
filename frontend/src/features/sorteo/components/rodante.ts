import { useEffect, useState } from 'react'

export const sinMovimiento = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Cifras al azar que se detienen en `valor` a los `detieneEn` ms; quietas con "menos movimiento". */
export function useRodante(valor: string, detieneEn: number, lote: number): string {
  const [mostrado, setMostrado] = useState(valor)
  useEffect(() => {
    if (sinMovimiento()) {
      setMostrado(valor)
      return
    }
    const azar = () => valor.replace(/\d/g, () => String(Math.floor(Math.random() * 10)))
    const id = window.setInterval(() => setMostrado(azar()), 70)
    const fin = window.setTimeout(() => {
      window.clearInterval(id)
      setMostrado(valor)
    }, detieneEn)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(fin)
    }
  }, [valor, detieneEn, lote])
  return mostrado
}
