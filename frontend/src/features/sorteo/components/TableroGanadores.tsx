import { useEffect, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { DecoracionNavidena } from './DecoracionNavidena'
import {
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
 * El número de una fila como contador mecánico: gira con cifras al azar y se detiene en el suyo.
 * Con "menos movimiento" aparece quieto.
 */
function NumeroRodante({
  valor,
  detieneEn,
  lote,
  grande = false,
}: {
  valor: string
  detieneEn: number
  lote: number
  grande?: boolean
}) {
  const mostrado = useRodante(valor, detieneEn, lote)

  // Un ID largo (cédula, "EMP-0124") encoge cada casilla para caber en el mismo ancho que 7 cifras.
  const ancho = (base: number, total: number) => `${Math.min(base, total / mostrado.length)}cqw`

  if (grande) {
    // El contador del premio principal: casillas grandes con cifras finas, como en la plantilla.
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
  return (
    <span className="flex h-full items-center justify-center rounded-[0.6cqw] bg-brand-deep px-[1cqw] shadow-[inset_0_-0.3cqw_0_rgb(0_0_0/0.25)]">
      <span className="flex gap-[0.3cqw] rounded-[0.4cqw] bg-black/25 px-[0.5cqw] py-[0.15cqw]">
        {[...mostrado].map((c, i) => (
          <span
            key={i}
            style={{ width: ancho(1.55, 12), fontSize: ancho(2.15, 16.6) }}
            className="text-center font-mono font-bold leading-none text-white tabular-nums"
          >
            {c}
          </span>
        ))}
      </span>
    </span>
  )
}

function Fila({ fila, orden, lote }: { fila: FilaTablero; orden: number; lote: number }) {
  const detieneEn = GIRO_INICIAL_MS + orden * PASO_FILA_MS
  const visible = useAparece(detieneEn, lote)

  return (
    <li className="grid h-[3.3cqw] grid-cols-[17cqw_1fr] items-center gap-[2cqw]">
      <NumeroRodante valor={fila.numero} detieneEn={detieneEn} lote={lote} />
      <div
        className={cn(
          'min-w-0 transition-all duration-500',
          visible ? 'translate-x-0 opacity-100' : '-translate-x-[1cqw] opacity-0',
        )}
      >
        <p className="truncate text-[1.55cqw] font-black leading-tight text-brand-deep">
          {fila.nombre}
        </p>
        {fila.detalle && (
          <p className="truncate text-[1.05cqw] font-semibold leading-tight text-brand-deep/70">
            {fila.detalle}
          </p>
        )}
      </div>
    </li>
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
 * El premio principal, como la plantilla: la foto del producto, el contador grande montado sobre
 * su borde inferior, y debajo el nombre del ganador y su área, centrados.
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
    <div className="flex min-h-0 flex-col items-center justify-center text-center">
      {imagen && (
        // PNG transparente: sin marco ni sombra, y con aire hasta el contador.
        <FotoPremio
          src={imagen}
          alt={nombrePremio}
          className="mb-[2cqw] max-h-[17cqw] max-w-[36cqw] object-contain"
        />
      )}
      <div aria-live="polite">
        {fila ? (
          <NumeroRodante valor={fila.numero} detieneEn={GIRO_PRINCIPAL_MS} lote={lote} grande />
        ) : (
          <NumeroRodante valor={'-'.repeat(7)} detieneEn={0} lote={lote} grande />
        )}
      </div>
      <div
        className={cn(
          'mt-[1.4cqw] w-full transition-all duration-700',
          fila && visible ? 'translate-y-0 opacity-100' : 'translate-y-[1cqw] opacity-0',
        )}
      >
        <p className="truncate text-[3.2cqw] font-black leading-tight tracking-tight text-brand-deep">
          {fila?.nombre}
        </p>
        {fila?.detalle && (
          <p className="mt-[0.6cqw] truncate text-[2cqw] font-bold leading-tight tracking-tight text-slate-500">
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
      {/* El número gira solo y centrado; al detenerse, el nombre se abre a su derecha y lo empuja. */}
      <p className="truncate whitespace-nowrap text-[1.75cqw] font-extrabold leading-tight tracking-tight">
        <span className="tabular-nums">{numero}</span>
        <span
          className={cn(
            'inline-block overflow-hidden whitespace-pre align-bottom transition-[max-width,opacity] duration-700 ease-out',
            visible ? 'max-w-[45cqw] opacity-100' : 'max-w-0 opacity-0',
          )}
        >
          {`: ${fila.nombre}`}
        </span>
      </p>
      <p className={cn('truncate text-[1.5cqw] leading-tight', aparece)}>{fila.detalle ?? ' '}</p>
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

// Los adornos sueltos de la plantilla; solo decoran.
const ROJO_ADORNO = 'oklch(0.5 0.17 27)'
const DORADO_ADORNO = 'oklch(0.75 0.12 85)'
const NARANJA_ADORNO = 'oklch(0.66 0.15 60)'
const ARBOL = 'M18 3L7 17h6l-4 8h7v5h4v-5h7l-4-8h6L18 3z'
const ESTRELLA =
  'M12 1l3.09 6.26L22 8.27l-5 4.87 1.18 6.88L12 16.77l-6.18 3.25L7 13.14 2 8.27l6.91-1.01L12 1z'
const COPO =
  'M11 2h2v4.17l2.59-2.58L17 5l-4 4v2h2l4-4 1.41 1.41L17.83 11H22v2h-4.17l2.58 2.59L19 17l-4-4h-2v2l4 4-1.41 1.41L13 17.83V22h-2v-4.17l-2.59 2.58L7 19l4-4v-2H9l-4 4-1.41-1.41L6.17 13H2v-2h4.17L3.59 8.41 5 7l4 4h2V9L7 5l1.41-1.41L11 6.17V2z'
const BASTON = 'M12 2a5 5 0 0 0-5 5v3h3.2V7a1.8 1.8 0 1 1 3.6 0v13H17V7a5 5 0 0 0-5-5z'

function Adorno({
  d,
  caja,
  color,
  className,
}: {
  d: string
  caja: number
  color: string
  className: string
}) {
  return (
    <svg
      viewBox={`0 0 ${caja} ${caja}`}
      aria-hidden
      className={cn('pointer-events-none absolute', className)}
    >
      <path d={d} fill={color} />
    </svg>
  )
}

/**
 * El tablero como libreta abierta (plantilla de Banreservas, Navidad 2026): ronda, avance y premio
 * arriba a la izquierda, el logo arriba a la derecha y hasta 5 ganadores por hoja. Papel crema o
 * blanco marfil; la tinta, #24538C, y el isotipo de Banreservas a color.
 */
function TableroLibreta({ estado, marfil }: { estado: EstadoTablero; marfil: boolean }) {
  const borde = estado.libretaBorde ?? true
  const hoja = cn(
    'papel-libreta relative flex min-w-0 flex-1 flex-col px-[3.2cqw] pb-[2.6cqw] pt-[2.4cqw]',
    marfil ? 'bg-libreta-marfil' : 'bg-libreta-papel',
  )
  const izquierda = estado.filas.slice(0, Math.ceil(estado.filas.length / 2))
  const derecha = estado.filas.slice(izquierda.length)
  return (
    // La tinta de la libreta reemplaza al azul de la marca en todo lo que pinta dentro.
    <div
      className={cn(
        'flex aspect-video w-full overflow-hidden font-libreta [--color-brand-deep:var(--color-libreta-tinta)]',
        borde && 'rounded-[1.2cqw] bg-libreta-cuero p-[0.8cqw]',
      )}
    >
      <section
        className={cn(hoja, 'hoja-izquierda', borde && 'rounded-l-[0.8cqw] rounded-r-[0.2cqw]')}
      >
        {estado.navidad && (
          <>
            <Adorno
              d={ARBOL}
              caja={36}
              color={ROJO_ADORNO}
              className="right-[3.5cqw] top-[2cqw] w-[3cqw] rotate-[72deg]"
            />
            <Adorno
              d={ARBOL}
              caja={36}
              color={NARANJA_ADORNO}
              className="bottom-[14cqw] left-[1cqw] w-[2cqw] -rotate-12"
            />
            <Adorno
              d={ESTRELLA}
              caja={24}
              color={ROJO_ADORNO}
              className="-bottom-[0.6cqw] right-[1cqw] w-[2.8cqw]"
            />
          </>
        )}
        <header className="h-[7cqw] shrink-0 pr-[5cqw] text-brand-deep">
          <p className="truncate text-[2.1cqw] leading-tight">
            {estado.ronda != null && (
              <strong className="font-extrabold">Ronda {estado.ronda}:</strong>
            )}{' '}
            {estado.total > 0 && `${estado.total - estado.quedan}/${estado.total} ganadores`}
          </p>
          <p className="line-clamp-2 text-[1.75cqw] font-extrabold leading-tight">
            {estado.premioNombre && `Premios: ${estado.premioNombre}`}
            {estado.premioPatrocinador && (
              <span className="font-normal"> · Cortesía de {estado.premioPatrocinador}</span>
            )}
          </p>
        </header>
        {estado.principal ? (
          <div className="flex min-h-0 flex-1 items-center justify-center">
            {estado.premioImagen && (
              <FotoPremio
                src={estado.premioImagen}
                alt={estado.premioNombre ?? ''}
                className="max-h-[30cqw] max-w-[36cqw] object-contain"
              />
            )}
          </div>
        ) : (
          <HojaFilas filas={izquierda} desde={0} lote={estado.lote} />
        )}
      </section>

      {/* El lomo, con su costura. */}
      <div aria-hidden className="relative w-[0.35cqw] shrink-0 bg-libreta-costura">
        <div className="absolute inset-y-[1cqw] left-1/2 w-[0.12cqw] -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,transparent_0_1cqw,var(--color-libreta-papel)_1cqw_1.5cqw)] opacity-40" />
      </div>

      <section
        className={cn(hoja, 'hoja-derecha', borde && 'rounded-l-[0.2cqw] rounded-r-[0.8cqw]')}
      >
        {estado.navidad && (
          <>
            <Adorno
              d={BASTON}
              caja={24}
              color={DORADO_ADORNO}
              className="left-[4cqw] top-[1.3cqw] w-[1.8cqw] -rotate-[24deg]"
            />
            <Adorno
              d={COPO}
              caja={24}
              color={ROJO_ADORNO}
              className="right-[14cqw] top-[1.6cqw] w-[1.8cqw]"
            />
            <Adorno
              d={ARBOL}
              caja={36}
              color={DORADO_ADORNO}
              className="-right-[0.6cqw] top-[12cqw] w-[2.2cqw] rotate-45"
            />
            <Adorno
              d={COPO}
              caja={24}
              color={DORADO_ADORNO}
              className="-bottom-[0.5cqw] left-[11cqw] w-[2cqw]"
            />
          </>
        )}
        <header className="flex h-[7cqw] shrink-0 justify-end">
          {/* La libreta es la plantilla de Banreservas: su isotipo a color, no el logo de la marca. */}
          <img
            src="/logo-banreservas.png"
            alt="Banreservas"
            className="absolute right-[2.6cqw] top-[1.6cqw] h-[7cqw] w-auto object-contain"
          />
          {/* shortcut: logo fijo; si la libreta se usa para otro cliente, volver a `logoUrl`. */}
        </header>
        {estado.principal ? (
          <PremioPrincipal
            imagen={null}
            nombrePremio={estado.premioNombre ?? ''}
            fila={estado.filas[0]}
            lote={estado.lote}
          />
        ) : (
          <HojaFilas filas={derecha} desde={izquierda.length} lote={estado.lote} />
        )}
      </section>
    </div>
  )
}

/**
 * La pantalla del tablero, con medidas relativas a su ancho: se ve igual en la vista previa de la
 * consola y en el proyector. En la vista previa es 16:9; con `llenar` ocupa toda la pantalla, de
 * borde a borde, con la franja arriba y el resto en blanco. Colores y logo: los de la marca.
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
  if (estado.diseno === 'libreta' || estado.diseno === 'marfil') {
    const libreta = (
      <div
        className={cn(
          '[container-type:inline-size]',
          llenar ? 'w-[min(100vw,177.78dvh)]' : className,
        )}
      >
        <TableroLibreta estado={estado} marfil={estado.diseno === 'marfil'} />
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
  const ronda = estado.ronda
  const tablero = (
    <div
      className={cn(
        '[container-type:inline-size]',
        llenar ? 'w-[min(100vw,177.78dvh)]' : className,
      )}
    >
      <div className="relative flex aspect-video w-full flex-col overflow-hidden bg-white text-slate-900">
        {estado.navidad && <DecoracionNavidena />}
        {/* Títulos a los lados del logo, hacia el centro; el logo, en blanco y del alto de la franja. */}
        <header className="grid h-[9cqw] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-[3cqw] bg-brand-deep px-[3cqw] text-white">
          <p className="truncate text-right text-[2.5cqw] font-black leading-none">
            {estado.titulo}
          </p>
          <span className="flex h-full items-center py-[1.2cqw]">
            {logoUrl && (
              <img
                src={logoUrl}
                alt=""
                className="h-full w-auto max-w-[24cqw] object-contain brightness-0 invert"
              />
            )}
          </span>
          <p className="truncate text-left text-[2.5cqw] font-black leading-none">
            {estado.subtitulo}
          </p>
        </header>

        <div
          className={cn(
            // Como la plantilla de Banreservas: el nombre del premio tiene una columna ancha a la
            // izquierda y los ganadores (número, nombre y área) quedan más a la derecha.
            'grid min-h-0 flex-1 grid-cols-[36%_1fr] gap-[4cqw] px-[3cqw] pb-[1.5cqw]',
            // La guirnalda cuelga ~4cqw bajo la franja: el contenido baja para no quedar detrás.
            estado.navidad ? 'pt-[5cqw]' : 'pt-[2.5cqw]',
          )}
        >
          <aside className="flex min-h-0 flex-col items-end text-right">
            {ronda != null && (
              <p className="text-[1.5cqw] font-semibold text-slate-700">Ronda No. {ronda}</p>
            )}
            {estado.total > 0 && (
              <p className="mt-[0.4cqw] text-[2.1cqw] text-slate-500">
                {estado.total} premio(s) de:
              </p>
            )}
            {/* La tipografía de la plantilla de Banreservas: 56 px sobre 1490 de ancho = 3,75cqw. */}
            <p
              className="mt-[0.6cqw] break-words font-premio text-[3.75cqw] font-extralight leading-[0.93] text-(--tablero-premio)"
              style={{ '--tablero-premio': estado.colorPremio } as CSSProperties}
            >
              {estado.premioNombre ?? ''}
            </p>
            {estado.premioPatrocinador && (
              <p className="mt-[0.8cqw] text-[1.5cqw] font-semibold text-slate-500">
                Cortesía de {estado.premioPatrocinador}
              </p>
            )}
            {estado.total > 0 && (
              <p className="mt-[1.2cqw] text-[1.9cqw] text-slate-500">
                {estado.quedan === 0
                  ? 'Grupo completo.'
                  : estado.quedan === 1
                    ? 'Queda 1 premio.'
                    : `Quedan ${estado.quedan} premios.`}
              </p>
            )}
          </aside>

          {estado.principal ? (
            <PremioPrincipal
              imagen={estado.premioImagen}
              nombrePremio={estado.premioNombre ?? ''}
              fila={estado.filas[0]}
              lote={estado.lote}
            />
          ) : (
            <ol className="flex flex-col gap-[0.7cqw]" aria-live="polite">
              {estado.filas.map((f, i) => (
                <Fila key={`${estado.lote}-${f.id}`} fila={f} orden={i} lote={estado.lote} />
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
  if (!llenar) return tablero
  // Pantalla completa de cualquier proporción: el tablero 16:9 arriba y al centro, la franja de
  // color continúa de borde a borde y el resto queda en blanco, sin bandas a los lados.
  return (
    <div
      className={cn('flex h-full w-full justify-center overflow-hidden bg-white', className)}
      style={{
        background:
          'linear-gradient(to bottom, var(--color-brand-deep) 0 calc(min(100vw, 177.78dvh) * 0.09), white 0)',
      }}
    >
      {tablero}
    </div>
  )
}
