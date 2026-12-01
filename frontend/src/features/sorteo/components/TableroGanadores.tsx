import { useEffect, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import {
  FONDO_LIBRETA,
  GIRO_INICIAL_MS,
  GIRO_PRINCIPAL_MS,
  PASO_FILA_MS,
  type EstadoTablero,
  type FilaTablero,
} from '../tablero'
import { FotoPremio } from './FotoPremio'

const sinMovimiento = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Cifras al azar que se detienen en `valor` a los `detieneEn` ms; quietas con "menos movimiento". */
function useRodante(valor: string, detieneEn: number, lote: number): string {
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

/**
 * El contador del premio principal: casillas grandes con cifras finas que giran al azar y se
 * detienen en el número. Con "menos movimiento" aparece quieto.
 */
function ContadorGrande({
  valor,
  detieneEn,
  lote,
}: {
  valor: string
  detieneEn: number
  lote: number
}) {
  const mostrado = useRodante(valor, detieneEn, lote)
  // Un ID largo (cédula, "EMP-0124") encoge cada casilla para caber en el mismo ancho que 7 cifras.
  const ancho = (base: number, total: number) => `${Math.min(base, total / mostrado.length)}cqw`
  return (
    <span className="inline-flex rounded-[2.2cqw] bg-brand-deep p-[1.1cqw] shadow-[0_0.8cqw_2cqw_rgb(0_0_0/0.25)]">
      <span className="flex overflow-hidden rounded-[1.2cqw] bg-linear-to-b from-black/45 via-black/20 to-black/45">
        {[...mostrado].map((c, i) => (
          <span
            key={i}
            style={{ width: ancho(5.2, 48), fontSize: ancho(6.4, 59) }}
            className="border-l border-white/10 py-[0.6cqw] text-center font-extralight leading-none text-white tabular-nums first:border-l-0"
          >
            {c}
          </span>
        ))}
      </span>
    </span>
  )
}

/** Si ya pasó `ms` desde que empezó el lote: el nombre aparece cuando su número se detiene. */
function useAparece(ms: number, lote: number): boolean {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    setVisible(false)
    const t = window.setTimeout(() => setVisible(true), sinMovimiento() ? 0 : ms)
    return () => window.clearTimeout(t)
  }, [ms, lote])
  return visible
}

/**
 * El premio principal, todo centrado y uno debajo del otro: la foto, el contador, el nombre y el
 * área. La foto vive en una caja fija: por grande que sea la imagen, nunca pasa de esa caja.
 */
function PremioPrincipal({
  imagen,
  nombrePremio,
  fila,
  lote,
}: {
  imagen: string | null
  nombrePremio: string
  fila: FilaTablero | undefined
  lote: number
}) {
  const visible = useAparece(GIRO_PRINCIPAL_MS, lote)
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center text-brand-deep">
      {imagen && (
        <div className="mb-[1.5cqw] flex h-[16cqw] w-[44cqw] shrink-0 items-center justify-center">
          <FotoPremio
            src={imagen}
            alt={nombrePremio}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )}
      <div aria-live="polite">
        <ContadorGrande
          valor={fila?.numero ?? '-'.repeat(7)}
          detieneEn={fila ? GIRO_PRINCIPAL_MS : 0}
          lote={lote}
        />
      </div>
      <div
        className={cn(
          'mt-[1.2cqw] w-full transition-all duration-700',
          fila && visible ? 'translate-y-0 opacity-100' : 'translate-y-[1cqw] opacity-0',
        )}
      >
        {/* Hasta dos líneas cada uno: un nombre largo se parte en vez de cortarse. */}
        <p className="line-clamp-2 text-balance text-[2.8cqw] font-black leading-[1.15] tracking-tight">
          {fila?.nombre}
        </p>
        {fila?.detalle && (
          <p className="mt-[0.5cqw] line-clamp-2 text-balance text-[2cqw] font-bold leading-[1.15] tracking-tight opacity-75">
            {fila.detalle}
          </p>
        )}
      </div>
    </div>
  )
}

/** Una línea de la libreta: "número: NOMBRE" y el área debajo, sobre su raya. */
function FilaLibreta({ fila, orden, lote }: { fila: FilaTablero; orden: number; lote: number }) {
  const detieneEn = GIRO_INICIAL_MS + orden * PASO_FILA_MS
  const numero = useRodante(fila.numero, detieneEn, lote)
  const visible = useAparece(detieneEn, lote)
  const aparece = cn('transition-opacity duration-500', visible ? 'opacity-100' : 'opacity-0')
  return (
    <li className="flex min-w-0 flex-col justify-end border-b-[0.13cqw] border-brand-deep pb-[0.7cqw] text-center text-brand-deep">
      {/* El número gira solo y centrado; al detenerse aparece el nombre a su derecha. Nombre y área
          caben en dos líneas cada uno (el renglón mide ~6.7cqw): uno largo se parte, no se corta. */}
      <p className="line-clamp-2 text-[1.5cqw] font-extrabold leading-[1.15] tracking-tight">
        <span className="tabular-nums">{numero}</span>
        {visible && (
          <span className="transition-opacity duration-700 starting:opacity-0">{`: ${fila.nombre}`}</span>
        )}
      </p>
      <p className={cn('line-clamp-2 text-[1.25cqw] leading-[1.15]', aparece)}>
        {fila.detalle ?? ' '}
      </p>
    </li>
  )
}

/** Cinco renglones fijos por hoja: las rayas no se mueven aunque el lote traiga menos. */
function HojaFilas({ filas, desde, lote }: { filas: FilaTablero[]; desde: number; lote: number }) {
  return (
    <ol className="grid min-h-0 flex-1 grid-rows-5 gap-[1.2cqw]" aria-live="polite">
      {filas.map((f, i) => (
        <FilaLibreta key={`${lote}-${f.id}`} fila={f} orden={desde + i} lote={lote} />
      ))}
    </ol>
  )
}

// Los adornos de la línea gráfica de Banreservas (public/tablero-libreta); solo decoran.
const ADORNOS = '/tablero-libreta'

type AdornoPuesto = readonly [archivo: string, clases: string]

const ADORNOS_IZQUIERDA: AdornoPuesto[] = [
  ['estrella-colgando.png', 'right-[2.4cqw] top-0 w-[3.6cqw]'],
  ['esfera-roja.png', 'bottom-[13.5cqw] left-[0.2cqw] w-[3.2cqw]'],
  ['esfera-champana-1.png', 'bottom-[0.3cqw] right-[0.8cqw] w-[3.4cqw]'],
]
const ADORNOS_DERECHA: AdornoPuesto[] = [
  ['esfera-verde.png', 'left-[3.5cqw] top-0 w-[3cqw]'],
  ['estrella-dorada.png', 'right-[13.5cqw] top-[1.4cqw] w-[3cqw]'],
  ['esfera-plateada.png', 'right-[0.2cqw] top-[12cqw] w-[3cqw]'],
  ['esfera-champana-2.png', 'bottom-[0.3cqw] left-[10.5cqw] w-[3.2cqw]'],
]
// La hoja única del premio principal: los mismos siete, repartidos para no tapar la foto.
const ADORNOS_PRINCIPAL: AdornoPuesto[] = [
  ['estrella-colgando.png', 'left-[28%] top-0 w-[3.6cqw]'],
  ['esfera-verde.png', 'right-[28%] top-0 w-[3cqw]'],
  ['estrella-dorada.png', 'right-[13.5cqw] top-[1.4cqw] w-[3cqw]'],
  ['esfera-roja.png', 'bottom-[13.5cqw] left-[0.2cqw] w-[3.2cqw]'],
  ['esfera-plateada.png', 'right-[0.2cqw] top-[14cqw] w-[3cqw]'],
  ['esfera-champana-1.png', 'bottom-[0.3cqw] right-[3cqw] w-[3.4cqw]'],
  ['esfera-champana-2.png', 'bottom-[0.3cqw] left-[3cqw] w-[3.2cqw]'],
]

function Adornos({ puestos }: { puestos: AdornoPuesto[] }) {
  return puestos.map(([archivo, clases]) => (
    <img
      key={archivo}
      src={`${ADORNOS}/${archivo}`}
      alt=""
      aria-hidden
      draggable={false}
      className={cn('pointer-events-none absolute h-auto select-none', clases)}
    />
  ))
}

/**
 * El marco dorado como `border-image`: las esquinas no se deforman aunque la pantalla no tenga la
 * proporción de la imagen. 230 px de la imagen (3072 de ancho) cubren la esquina redondeada; la
 * línea dorada queda entre 0.25 y 0.6cqw del borde.
 */
const MARCO_DORADO: CSSProperties = {
  borderStyle: 'solid',
  borderWidth: '2.37cqw',
  borderImageSource: `url('${ADORNOS}/marco-dorado.png')`,
  borderImageSlice: 230,
}

/** Ronda, avance y premio, arriba a la izquierda. */
function Encabezado({ estado, conLogo }: { estado: EstadoTablero; conLogo: boolean }) {
  return (
    <header
      className={cn('h-[7cqw] shrink-0 text-brand-deep', conLogo ? 'pr-[12cqw]' : 'pr-[5cqw]')}
    >
      <p className="truncate text-[2.1cqw] leading-tight">
        {estado.ronda != null && <strong className="font-extrabold">Ronda {estado.ronda}:</strong>}{' '}
        {estado.total > 0 && `${estado.total - estado.quedan}/${estado.total} ganadores`}
      </p>
      <p className="line-clamp-2 text-[1.75cqw] font-extrabold leading-tight">
        {estado.premioNombre && `Premios: ${estado.premioNombre}`}
        {estado.premioPatrocinador && (
          <span className="font-normal"> · Cortesía de {estado.premioPatrocinador}</span>
        )}
      </p>
    </header>
  )
}

/**
 * El tablero como libreta abierta (plantilla de Banreservas, Navidad 2026). Sin foto: dos hojas con
 * hasta 5 ganadores cada una. Con foto (premio principal): una sola hoja, sin lomo, con la foto, el
 * contador, el nombre y el área centrados. El papel es del color que se elija; la tinta, #24538C.
 */
function TableroLibreta({ estado, logoUrl }: { estado: EstadoTablero; logoUrl: string }) {
  const borde = estado.libretaBorde ?? true
  const hoja =
    'papel-libreta relative flex min-w-0 flex-1 flex-col bg-(--libreta-fondo) px-[3.2cqw] pb-[2.6cqw] pt-[2.4cqw]'
  const logo = logoUrl && (
    <img
      src={logoUrl}
      alt=""
      className="absolute right-[2.6cqw] top-[1.6cqw] h-[7cqw] w-auto object-contain"
    />
  )
  const izquierda = estado.filas.slice(0, Math.ceil(estado.filas.length / 2))
  const derecha = estado.filas.slice(izquierda.length)
  return (
    // La tinta de la libreta reemplaza al azul de la marca en todo lo que pinta dentro.
    <div
      className={cn(
        'relative flex aspect-video w-full overflow-hidden font-libreta [--color-brand-deep:var(--color-libreta-tinta)]',
        // Las hojas llegan hasta justo dentro de la línea dorada, con sus esquinas por dentro del arco.
        borde && 'p-[0.75cqw]',
      )}
      style={{ '--libreta-fondo': estado.colorFondo ?? FONDO_LIBRETA } as CSSProperties}
    >
      {borde && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10"
          style={MARCO_DORADO}
        />
      )}
      {estado.principal ? (
        <section className={cn(hoja, borde && 'rounded-[1.45cqw]')}>
          {estado.navidad && <Adornos puestos={ADORNOS_PRINCIPAL} />}
          {logo}
          <Encabezado estado={estado} conLogo={!!logo} />
          <PremioPrincipal
            imagen={estado.premioImagen}
            nombrePremio={estado.premioNombre ?? ''}
            fila={estado.filas[0]}
            lote={estado.lote}
          />
        </section>
      ) : (
        <>
          <section
            className={cn(
              hoja,
              'hoja-izquierda',
              borde && 'rounded-l-[1.45cqw] rounded-r-[0.2cqw]',
            )}
          >
            {estado.navidad && <Adornos puestos={ADORNOS_IZQUIERDA} />}
            <Encabezado estado={estado} conLogo={false} />
            <HojaFilas filas={izquierda} desde={0} lote={estado.lote} />
          </section>

          {/* El lomo, con su costura. */}
          <div aria-hidden className="relative w-[0.35cqw] shrink-0 bg-libreta-costura">
            <div className="absolute inset-y-[1cqw] left-1/2 w-[0.12cqw] -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,transparent_0_1cqw,var(--libreta-fondo)_1cqw_1.5cqw)] opacity-40" />
          </div>

          <section
            className={cn(hoja, 'hoja-derecha', borde && 'rounded-l-[0.2cqw] rounded-r-[1.45cqw]')}
          >
            {estado.navidad && <Adornos puestos={ADORNOS_DERECHA} />}
            <header className="h-[7cqw] shrink-0">{logo}</header>
            <HojaFilas filas={derecha} desde={izquierda.length} lote={estado.lote} />
          </section>
        </>
      )}
    </div>
  )
}

/**
 * La pantalla del tablero, con medidas relativas a su ancho: se ve igual en la vista previa de la
 * consola y en el proyector. En la vista previa es 16:9; con `llenar` ocupa toda la pantalla, con la
 * libreta centrada sobre la mesa. `logoUrl` vacío: sin logo.
 */
export function TableroGanadores({
  estado,
  logoUrl,
  llenar = false,
  className,
}: {
  estado: EstadoTablero
  logoUrl: string
  llenar?: boolean
  className?: string
}) {
  const libreta = (
    <div
      className={cn(
        '[container-type:inline-size]',
        llenar ? 'w-[min(100vw,177.78dvh)]' : className,
      )}
    >
      <TableroLibreta estado={estado} logoUrl={logoUrl} />
    </div>
  )
  if (!llenar) return libreta
  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center overflow-hidden bg-libreta-mesa',
        className,
      )}
    >
      {libreta}
    </div>
  )
}
