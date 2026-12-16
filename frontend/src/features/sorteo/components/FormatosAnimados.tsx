import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import {
  etiquetaDeRonda,
  FONDO_BLANCO,
  LETRAS_VERDE,
  type EstadoTablero,
  type FilaTablero,
  type FormatoAnimado,
} from '../tablero'
import { sinMovimiento } from './rodante'

/**
 * Los seis formatos nuevos de la pantalla. Todos leen el mismo estado que el tablero (el lote de 1 a
 * 10 que ya sorteó el servicio) y solo lo revelan: la animación nunca elige a nadie. Todos muestran
 * nombre, ID (completo o los últimos cuatro, según el sorteo), el detalle y el premio, y con
 * "menos movimiento" aparecen quietos.
 */

/** Cada ganador aparece este tiempo después del anterior. */
const PASO_MS = 600

/** Si ya pasó el turno de la fila `i` en el lote actual. */
function useRevelado(i: number, lote: number, demoraInicial: number): boolean {
  const [visto, setVisto] = useState(false)
  useEffect(() => {
    setVisto(false)
    const t = window.setTimeout(
      () => setVisto(true),
      sinMovimiento() ? 0 : demoraInicial + i * PASO_MS,
    )
    return () => window.clearTimeout(t)
  }, [i, lote, demoraInicial])
  return visto
}

/** Letras y cifras al azar que se asientan en `valor` (el letrero de estación y los rodillos). */
function usePaletas(valor: string, detieneEn: number, lote: number, soloCifras = false): string {
  const [mostrado, setMostrado] = useState(valor)
  useEffect(() => {
    if (sinMovimiento()) {
      setMostrado(valor)
      return
    }
    const letras = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789'
    const azar = () =>
      valor.replace(soloCifras ? /\d/g : /[^\s·]/g, () =>
        soloCifras
          ? String(Math.floor(Math.random() * 10))
          : letras[Math.floor(Math.random() * letras.length)],
      )
    const id = window.setInterval(() => setMostrado(azar()), 60)
    const fin = window.setTimeout(() => {
      window.clearInterval(id)
      setMostrado(valor)
    }, detieneEn)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(fin)
    }
  }, [valor, detieneEn, lote, soloCifras])
  return mostrado
}

function Encabezado({ estado }: { estado: EstadoTablero }) {
  return (
    <header className="shrink-0 text-center">
      {estado.ronda != null && (
        <p className="text-[2cqw] font-semibold opacity-80">
          {etiquetaDeRonda(estado.ronda, estado.rondaNombre)}
        </p>
      )}
      <p className="font-banco text-[3.6cqw] font-black leading-tight">{estado.premioNombre}</p>
      {estado.total > 0 && (
        <p className="text-[1.5cqw] opacity-70">
          {estado.total - estado.quedan} de {estado.total} ganadores
        </p>
      )}
    </header>
  )
}

/** Nombre, ID y detalle de un ganador: lo mismo en todos los formatos. */
function Datos({ fila, grande }: { fila: FilaTablero; grande: boolean }) {
  return (
    <span className="block min-w-0">
      <span
        className={cn(
          'block truncate font-banco font-black',
          grande ? 'text-[4.2cqw]' : 'text-[2cqw]',
        )}
      >
        {fila.nombre}
      </span>
      <span className={cn('block truncate opacity-75', grande ? 'text-[2cqw]' : 'text-[1.2cqw]')}>
        {[fila.numero, fila.detalle].filter(Boolean).join(' · ')}
      </span>
    </span>
  )
}

function Lista({
  estado,
  children,
}: {
  estado: EstadoTablero
  children: (f: FilaTablero, i: number) => ReactNode
}) {
  const uno = estado.filas.length <= 1
  return (
    <ul
      aria-label="Ganadores"
      className={cn(
        'grid min-h-0 flex-1 content-center gap-[1cqw]',
        uno ? 'grid-cols-1 justify-items-center' : 'grid-cols-2',
      )}
    >
      {estado.filas.map((f, i) => (
        <li key={`${f.id}-${estado.lote}`} className="min-w-0">
          {children(f, i)}
        </li>
      ))}
    </ul>
  )
}

/** Bombo: el bombo gira y cada ganador sale en una esfera con su número. */
function Bombo({ estado }: { estado: EstadoTablero }) {
  return (
    <>
      <div className="flex shrink-0 justify-center py-[1cqw]">
        <svg viewBox="0 0 100 100" className="h-[11cqw] w-[11cqw]" aria-hidden>
          <g
            className="motion-safe:animate-[spin_2.4s_linear_infinite]"
            style={{ transformOrigin: '50px 50px' }}
          >
            <polygon
              points="50,6 88,28 88,72 50,94 12,72 12,28"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
            />
            {[
              [38, 40],
              [60, 36],
              [46, 60],
              [64, 60],
              [32, 62],
            ].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill="var(--brand-accent)" />
            ))}
          </g>
        </svg>
      </div>
      <Lista estado={estado}>{(f, i) => <EsferaGanadora fila={f} i={i} estado={estado} />}</Lista>
    </>
  )
}

function EsferaGanadora({
  fila,
  i,
  estado,
}: {
  fila: FilaTablero
  i: number
  estado: EstadoTablero
}) {
  const visto = useRevelado(i, estado.lote, 900)
  const uno = estado.filas.length <= 1
  return (
    <div
      className={cn(
        'flex items-center gap-[1cqw] transition-[transform,opacity] duration-500',
        visto ? 'translate-y-0 opacity-100' : '-translate-y-[3cqw] opacity-0',
      )}
    >
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full bg-(--brand-primary) font-black text-white',
          uno ? 'h-[9cqw] w-[9cqw] text-[2.4cqw]' : 'h-[4.4cqw] w-[4.4cqw] text-[1.2cqw]',
        )}
      >
        {fila.numero.slice(-4)}
      </span>
      <Datos fila={fila} grande={uno} />
    </div>
  )
}

/** Rodillos: un rodillo por cifra del ID que se detiene de izquierda a derecha; luego el nombre. */
function Rodillos({ estado }: { estado: EstadoTablero }) {
  return <Lista estado={estado}>{(f, i) => <FilaRodillos fila={f} i={i} estado={estado} />}</Lista>
}

function FilaRodillos({
  fila,
  i,
  estado,
}: {
  fila: FilaTablero
  i: number
  estado: EstadoTablero
}) {
  const parada = 900 + i * PASO_MS
  const cifras = usePaletas(fila.numero, parada, estado.lote, true)
  const visto = useRevelado(i, estado.lote, 1000)
  const uno = estado.filas.length <= 1
  return (
    <div className="flex items-center gap-[1cqw]">
      <span className="flex shrink-0 gap-[0.25cqw]">
        {[...cifras].map((c, k) => (
          <span
            key={k}
            className={cn(
              'flex items-center justify-center rounded-[0.4cqw] bg-slate-900 font-black text-amber-300 tabular-nums',
              uno ? 'h-[7cqw] w-[4.6cqw] text-[4cqw]' : 'h-[3.4cqw] w-[2.2cqw] text-[1.8cqw]',
            )}
          >
            {c}
          </span>
        ))}
      </span>
      <span
        className={cn(
          'min-w-0 transition-opacity duration-500',
          visto ? 'opacity-100' : 'opacity-0',
        )}
      >
        <Datos fila={{ ...fila, numero: '' }} grande={uno} />
      </span>
    </div>
  )
}

/** Cartas: boca abajo, se voltean una a una. */
function Cartas({ estado }: { estado: EstadoTablero }) {
  return <Lista estado={estado}>{(f, i) => <Carta fila={f} i={i} estado={estado} />}</Lista>
}

function Carta({ fila, i, estado }: { fila: FilaTablero; i: number; estado: EstadoTablero }) {
  const visto = useRevelado(i, estado.lote, 700)
  const uno = estado.filas.length <= 1
  return (
    <div className={cn('[perspective:60cqw]', uno ? 'w-[46cqw]' : 'w-full')}>
      <div
        className="relative transition-transform duration-700 [transform-style:preserve-3d]"
        style={{ transform: visto ? 'rotateY(180deg)' : 'none' }}
      >
        <div
          className={cn(
            'rounded-[1cqw] bg-(--brand-primary) [backface-visibility:hidden]',
            uno ? 'h-[22cqw]' : 'h-[5.2cqw]',
          )}
        />
        <div
          className="absolute inset-0 flex items-center rounded-[1cqw] border border-black/10 bg-white px-[1.4cqw] [backface-visibility:hidden] [transform:rotateY(180deg)]"
          style={{ color: 'inherit' }}
        >
          <Datos fila={fila} grande={uno} />
        </div>
      </div>
    </div>
  )
}

/** Letrero de estación: paletas que giran letra por letra hasta formar el nombre. */
function Letrero({ estado }: { estado: EstadoTablero }) {
  return (
    <div
      role="list"
      aria-label="Ganadores"
      className="flex min-h-0 flex-1 flex-col justify-center gap-[0.8cqw] rounded-[1cqw] bg-slate-900 p-[1.5cqw]"
    >
      {estado.filas.map((f, i) => (
        <RenglonLetrero key={`${f.id}-${estado.lote}`} fila={f} i={i} estado={estado} />
      ))}
    </div>
  )
}

function RenglonLetrero({
  fila,
  i,
  estado,
}: {
  fila: FilaTablero
  i: number
  estado: EstadoTablero
}) {
  const uno = estado.filas.length <= 1
  const texto = `${fila.nombre} · ${fila.numero}${fila.detalle ? ` · ${fila.detalle}` : ''}`
  const mostrado = usePaletas(texto, 1200 + i * PASO_MS, estado.lote)
  return (
    <p
      role="listitem"
      className={cn(
        'truncate font-mono font-bold uppercase tracking-[0.08em] text-amber-300',
        uno ? 'text-[3.2cqw]' : 'text-[1.6cqw]',
      )}
    >
      {mostrado}
    </p>
  )
}

/** Sobre dorado: el sobre se abre y sale la tarjeta con el nombre. */
function Sobres({ estado }: { estado: EstadoTablero }) {
  return <Lista estado={estado}>{(f, i) => <Sobre fila={f} i={i} estado={estado} />}</Lista>
}

function Sobre({ fila, i, estado }: { fila: FilaTablero; i: number; estado: EstadoTablero }) {
  const visto = useRevelado(i, estado.lote, 800)
  const uno = estado.filas.length <= 1
  return (
    <div className={cn('relative', uno ? 'h-[26cqw] w-[46cqw]' : 'h-[6.6cqw] w-full')}>
      <div
        className={cn(
          'absolute inset-x-[4%] z-10 flex items-center rounded-[0.8cqw] bg-white px-[1.2cqw] shadow-lg transition-[transform,opacity] duration-700',
          uno ? 'h-[16cqw]' : 'h-[4.4cqw]',
          visto ? 'top-0 opacity-100' : 'top-[40%] opacity-0',
        )}
      >
        <Datos fila={fila} grande={uno} />
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[55%] rounded-[0.8cqw] bg-amber-300" />
      <div
        className="absolute inset-x-0 bottom-[25%] h-[30%] origin-bottom bg-amber-400 transition-transform duration-500 [clip-path:polygon(0_100%,50%_0,100%_100%)]"
        style={{ transform: visto ? 'scaleY(-1)' : 'none' }}
      />
    </div>
  )
}

/** Cuadrícula: muchas casillas se apagan hasta que solo quedan encendidos los ganadores. */
function Cuadricula({ estado }: { estado: EstadoTablero }) {
  const total = 48
  const [apagadas, setApagadas] = useState(0)
  useEffect(() => {
    if (sinMovimiento()) {
      setApagadas(total)
      return
    }
    setApagadas(0)
    const id = window.setInterval(() => setApagadas((n) => Math.min(total, n + 3)), 60)
    return () => window.clearInterval(id)
  }, [estado.lote])
  const listo = apagadas >= total
  return (
    <div className="relative min-h-0 flex-1">
      <div
        aria-hidden
        className={cn(
          'grid h-full grid-cols-12 gap-[0.4cqw] transition-opacity duration-500',
          listo && 'opacity-0',
        )}
      >
        {Array.from({ length: total }, (_, k) => (
          <span
            key={k}
            className={cn(
              'rounded-[0.3cqw] bg-(--brand-accent) transition-opacity',
              k < apagadas ? 'opacity-10' : 'opacity-70',
            )}
          />
        ))}
      </div>
      <div
        className={cn(
          'absolute inset-0 flex flex-col transition-opacity duration-500',
          listo ? 'opacity-100' : 'opacity-0',
        )}
      >
        <Lista estado={estado}>{(f) => <Datos fila={f} grande={estado.filas.length <= 1} />}</Lista>
      </div>
    </div>
  )
}

const COMPONENTES: Record<FormatoAnimado, (p: { estado: EstadoTablero }) => ReactNode> = {
  bombo: Bombo,
  rodillos: Rodillos,
  cartas: Cartas,
  letrero: Letrero,
  sobre: Sobres,
  cuadricula: Cuadricula,
}

/** La pantalla de un formato nuevo, 16:9, con el diseño del sorteo (colores y tipografía). */
export function PantallaAnimada({
  formato,
  estado,
  className,
  style,
}: {
  formato: FormatoAnimado
  estado: EstadoTablero
  className?: string
  style?: CSSProperties
}) {
  const Componente = COMPONENTES[formato]
  return (
    <div
      data-formato={formato}
      className={cn('[container-type:inline-size]', className)}
      style={style}
    >
      <div
        className="flex aspect-video w-full flex-col gap-[1.2cqw] overflow-hidden p-[3cqw]"
        style={{
          background: estado.colorFondo ?? FONDO_BLANCO,
          color: estado.colorLetras ?? LETRAS_VERDE,
        }}
      >
        <Encabezado estado={estado} />
        {estado.filas.length === 0 ? (
          <p className="flex flex-1 items-center justify-center text-[2cqw] opacity-60">
            Listo para sortear
          </p>
        ) : (
          <Componente estado={estado} />
        )}
      </div>
    </div>
  )
}
