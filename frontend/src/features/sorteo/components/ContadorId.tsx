import { cn } from '@/lib/utils'
import { CIFRAS_ID } from '../tablero'
import { useRodante } from './rodante'

// Medidas fijas de cada tamaño, en cqw del contenedor (`--k` agranda la clásica sin marco).
const TAMANOS = {
  fila: {
    caja: 'h-[calc(3.7cqw*var(--k,1))] w-[calc(16cqw*var(--k,1))] rounded-[0.6cqw] border-[0.15cqw] p-[0.3cqw] shadow-[inset_0_-0.3cqw_0_rgb(0_0_0/0.25)]',
    rojo: 'rounded-[0.4cqw]',
    cifra: 'font-mono font-bold',
    letra: 2.1,
  },
  grande: {
    caja: 'h-[calc(7cqw*var(--k,1))] w-[calc(36cqw*var(--k,1))] rounded-[1.8cqw] border-[0.3cqw] p-[0.4cqw] shadow-[0_0.8cqw_2cqw_rgb(0_0_0/0.25)]',
    rojo: 'rounded-[1cqw] bg-linear-to-b from-black/30 via-transparent to-black/30',
    cifra: 'font-extralight',
    letra: 5.2,
  },
} as const

/**
 * La cajita del ID del ganador: verde con borde dorado, las cifras sobre rojo y una línea dorada
 * entre casilla y casilla. Mide lo mismo en todos los sorteos y premios: 8 casillas; un ID más
 * largo (una cédula) encoge sus cifras dentro de la misma caja. Gira y se detiene en `valor`.
 */
export function ContadorId({
  valor,
  detieneEn,
  lote,
  tamano,
}: {
  valor: string
  detieneEn: number
  lote: number
  tamano: keyof typeof TAMANOS
}) {
  const mostrado = useRodante(valor, detieneEn, lote)
  const t = TAMANOS[tamano]
  const letra = (t.letra * Math.min(1, CIFRAS_ID / mostrado.length)).toFixed(3)
  return (
    <span className={cn('inline-flex shrink-0 border-contador-dorado bg-contador-verde', t.caja)}>
      <span className={cn('flex flex-1 overflow-hidden bg-contador-rojo', t.rojo)}>
        {[...mostrado].map((c, i) => (
          <span
            key={i}
            style={{ fontSize: `calc(${letra}cqw * var(--k, 1))` }}
            className={cn(
              'flex flex-1 items-center justify-center border-l border-contador-dorado/40 leading-none text-(--cifra) tabular-nums first:border-l-0',
              t.cifra,
            )}
          >
            {c}
          </span>
        ))}
      </span>
    </span>
  )
}
