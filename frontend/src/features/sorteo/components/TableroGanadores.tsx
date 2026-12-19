import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import {
  CIFRAS_ID,
  FONDO_BLANCO,
  FONDO_LIBRETA,
  GIRO_INICIAL_MS,
  GIRO_PRINCIPAL_MS,
  LETRAS_VERDE,
  PASO_FILA_MS,
  etiquetaDeRonda,
  tipoTitulo,
  type EstadoTablero,
  type FilaTablero,
} from '../tablero'
import { ContadorId } from './ContadorId'
import { sinMovimiento, useRodante } from './rodante'
import { FotoPremio } from './FotoPremio'
import { minutosYSegundos, useSegundosHasta } from '../presencia'
import { useTipografia, useUrlDeArchivo } from '../diseno'
import { PantallaAnimada } from './FormatosAnimados'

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
  centrado = false,
}: {
  imagen: string | null
  nombrePremio: string
  fila: FilaTablero | undefined
  lote: number
  /** Solo foto, contador y ganador: al centro de la pantalla, también en alto. */
  centrado?: boolean
}) {
  const visible = useAparece(GIRO_PRINCIPAL_MS, lote)
  return (
    // Centrado en alto: el mismo aire entre la foto y el marco (o el borde) que entre la ubicación
    // y el marco. Abajo la foto llega al contador.
    <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-center text-center font-banco text-brand-deep">
      {imagen && (
        <div className="-mb-[0.4cqw] flex h-[calc(19.4cqw*var(--k,1))] w-[calc(58cqw*var(--k,1))] max-w-full shrink-0 items-end justify-center">
          <FotoPremio
            src={imagen}
            alt={nombrePremio}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )}
      <div aria-live="polite">
        <ContadorId
          tamano="grande"
          valor={fila?.numero ?? '-'.repeat(CIFRAS_ID)}
          detieneEn={fila ? GIRO_PRINCIPAL_MS : 0}
          lote={lote}
        />
      </div>
      <div
        className={cn(
          // Alto fijo (dos líneas de nombre y una de área): la foto y el contador no se mueven
          // al salir un nombre corto o largo. Un área de dos líneas sobra por abajo.
          'mt-[1.2cqw] h-[calc(12.65cqw*var(--k,1)+0.5cqw)] w-full transition-[transform,opacity] duration-700',
          // Sin la columna de la ronda, el nombre no llega a los adornos de los lados.
          centrado && 'max-w-[calc(68cqw*var(--k,1))]',
          fila && visible ? 'translate-y-0 opacity-100' : 'translate-y-[1cqw] opacity-0',
        )}
      >
        {fila && (
          <>
            <p className="line-clamp-2 text-balance text-[calc(3.75cqw*var(--k,1))] font-black leading-[1.15] tracking-tight">
              {fila.nombre}
            </p>
            {fila.detalle && (
              <p className="mt-[0.5cqw] line-clamp-2 text-balance text-[calc(2.3cqw*var(--k,1))] font-bold leading-[1.15] tracking-tight opacity-75">
                {fila.detalle}
              </p>
            )}
          </>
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

// Los adornos de temporada (public/tablero-libreta); solo decoran.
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

// La pantalla clásica: colgando del borde de arriba, donde no hay texto. Sin marco el panel
// empieza 1.5cqw (de la pantalla) más abajo: suben eso para que el hilo salga del borde.
function adornosClasica(marco: boolean): AdornoPuesto[] {
  const arriba = marco ? 'top-0' : '-top-[1.55cqw]'
  return [
    ['estrella-colgando.png', `${arriba} left-[1cqw] w-[6cqw]`],
    ['esfera-verde.png', `${arriba} left-[8cqw] w-[4.5cqw]`],
    ['esfera-champana-1.png', `${arriba} right-[1cqw] w-[4.5cqw]`],
  ]
}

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
        {estado.ronda != null && (
          <strong className="font-extrabold">
            {etiquetaDeRonda(estado.ronda, estado.rondaNombre)}:
          </strong>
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
  )
}

/**
 * El tablero como libreta abierta (plantilla navideña). Sin foto: dos hojas con
 * hasta 5 ganadores cada una. Con foto (premio principal): una sola hoja, sin lomo, con la foto, el
 * contador, el nombre y el área centrados. El papel es del color que se elija; la tinta, #24538C.
 */
function TableroLibreta({ estado, logoUrl }: { estado: EstadoTablero; logoUrl: string }) {
  const borde = estado.marco ?? true
  const hoja =
    'papel-libreta relative flex min-w-0 flex-1 flex-col bg-(--libreta-fondo) px-[3.2cqw] pb-[2.6cqw] pt-[2.4cqw]'
  const logo = logoUrl && (
    <img
      src={logoUrl}
      alt=""
      className="absolute right-[2.6cqw] top-[1.6cqw] h-[7cqw] w-auto object-contain"
    />
  )
  const filas = estado.filas
  const izquierda = filas.slice(0, Math.ceil(filas.length / 2))
  const derecha = filas.slice(izquierda.length)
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
            fila={filas[0]}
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
 * Achica la letra de una línea que no cabe en su ancho, hasta el 60 % del tamaño de su clase.
 * Se recalcula si cambia el ancho (otra pantalla) o cuando cargan las fuentes.
 */
function useCabe(texto: string | null) {
  const ref = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let ancho = -1
    const ajustar = () => {
      el.style.fontSize = ''
      ancho = el.clientWidth
      if (el.scrollWidth <= ancho) return
      const base = parseFloat(getComputedStyle(el).fontSize)
      el.style.fontSize = `${base * Math.max(0.6, (ancho / el.scrollWidth) * 0.98)}px`
    }
    ajustar()
    // Solo el ancho importa: el cambio de alto que causa el ajuste no lo dispara otra vez.
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== ancho) ajustar()
    })
    ro.observe(el)
    void document.fonts?.ready.then(ajustar)
    return () => ro.disconnect()
  }, [texto])
  return ref
}

/** La cuenta para que los ganadores se presenten en la sala, en la pantalla del público. */
function CuentaPresencia({ hasta, className }: { hasta: number; className?: string }) {
  const segundos = useSegundosHasta(hasta)
  return (
    <div role="timer" aria-live="off" className={cn('font-banco leading-tight', className)}>
      <p className="text-[calc(1.8cqw*var(--k))] font-semibold text-slate-500">
        ¿Están en la sala?
      </p>
      <p
        className={cn(
          'text-[calc(4.4cqw*var(--k))] font-black tabular-nums leading-none',
          segundos <= 15 ? 'text-rose-700' : 'text-(--tablero-letras)',
        )}
      >
        {minutosYSegundos(segundos)}
      </p>
    </div>
  )
}

/** Una fila de la pantalla clásica: el contador y, al detenerse, el nombre y el área. */
function FilaClasica({ fila, orden, lote }: { fila: FilaTablero; orden: number; lote: number }) {
  const detieneEn = GIRO_INICIAL_MS + orden * PASO_FILA_MS
  const visible = useAparece(detieneEn, lote)
  const refNombre = useCabe(fila.nombre)
  const refDetalle = useCabe(fila.detalle)
  return (
    <li className="grid h-[calc(3.9cqw*var(--k,1))] grid-cols-[calc(17cqw*var(--k,1))_1fr] items-center gap-[2cqw]">
      <ContadorId tamano="fila" valor={fila.numero} detieneEn={detieneEn} lote={lote} />
      <div
        className={cn(
          'min-w-0 font-banco transition-[transform,opacity] duration-500',
          visible ? 'translate-x-0 opacity-100' : '-translate-x-[1cqw] opacity-0',
        )}
      >
        {/* Una línea cada uno (10 filas no dejan para dos): un nombre que no cabe se achica hasta
            el 60 %, y solo si aun así no cabe se corta con puntos suspensivos. */}
        <p
          ref={refNombre}
          className="truncate text-[calc(1.65cqw*var(--k,1))] font-black leading-[1.15] text-brand-deep"
        >
          {fila.nombre}
        </p>
        {fila.detalle && (
          <p
            ref={refDetalle}
            className="truncate text-[calc(1.25cqw*var(--k,1))] font-semibold leading-[1.15] text-brand-deep/70"
          >
            {fila.detalle}
          </p>
        )}
      </div>
    </li>
  )
}

// El marco incluido (navideño): opaco alrededor y transparente en el panel del centro. Un marco de
// la biblioteca de la cuenta tiene que respetar el mismo panel (1672 × 941, panel 130–1545 × 232–866).
const MARCO_CLASICO = '/tablero-clasico/marco.png'

/**
 * La pantalla clásica: ronda, cantidad y monto del premio a la izquierda
 * y los ganadores con su contador a la derecha. Con marco, todo va dentro del panel del marco y la
 * ronda en su pastilla; el panel es un contenedor propio, así que el contenido se escala con él.
 */
function TableroClasico({ estado }: { estado: EstadoTablero }) {
  const marco = estado.marco ?? true
  const marcoPropio = useUrlDeArchivo(estado.marcoUrl)
  const marcoSrc = estado.marcoUrl ? marcoPropio : MARCO_CLASICO
  const refPremio = useCabe(estado.premioNombre)
  // El premio con foto sin la columna de la ronda: foto, contador y ganador al centro.
  const solo = estado.principal && !!estado.principalSolo
  return (
    <div
      className="relative aspect-video w-full overflow-hidden bg-(--tablero-fondo) text-slate-900 [--color-brand-deep:var(--tablero-letras)]"
      style={
        {
          '--tablero-fondo': estado.colorFondo ?? FONDO_LIBRETA,
          '--tablero-letras': estado.colorLetras ?? LETRAS_VERDE,
        } as CSSProperties
      }
    >
      {marco && marcoSrc && (
        <>
          <img
            src={marcoSrc}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute inset-0 size-full select-none"
          />
          {/* La pastilla de la ronda del marco (1205–1478 × 84–150 px de 1672 × 941). */}
          {estado.ronda != null && (
            <p className="absolute left-[72.07%] top-[8.93%] flex h-[7.01%] w-[16.33%] items-center justify-center overflow-hidden text-center font-libreta font-bold leading-none text-tablero-crema">
              {/* La cinta es fija: el nombre largo baja de tamaño en vez de salirse. */}
              <span
                className={cn(
                  'line-clamp-3',
                  (estado.rondaNombre?.length ?? 8) <= 10
                    ? 'text-[2.6cqw]'
                    : (estado.rondaNombre?.length ?? 8) <= 24
                      ? 'text-[1.5cqw]'
                      : 'text-[1.1cqw]',
                )}
              >
                {estado.rondaNombre
                  ? estado.rondaNombre.toUpperCase()
                  : `RONDA ${String(estado.ronda).padStart(2, '0')}`}
              </span>
            </p>
          )}
        </>
      )}
      <div
        className={cn(
          'absolute [container-type:inline-size]',
          // Con marco: el panel transparente (130–1545 × 232–866 px). Sin marco: toda la pantalla
          // con el mismo margen a los cuatro lados, y todo un 25 % más grande (`--k`).
          marco
            ? 'bottom-[7.97%] left-[7.78%] right-[7.6%] top-[24.65%] [--k:1]'
            : 'inset-[1.5cqw] [--k:1.25]',
        )}
      >
        {estado.navidad && <Adornos puestos={adornosClasica(marco)} />}
        {/* Sin la columna de la ronda, la cuenta va abajo a la izquierda, donde no hay nada. */}
        {solo && estado.presenciaHasta != null && (
          <CuentaPresencia
            hasta={estado.presenciaHasta}
            className="absolute bottom-[2cqw] left-[2cqw] z-10"
          />
        )}
        {/* Columnas de ancho fijo: la pantalla no se mueve entre el inicio, los lotes y el premio
            con foto. Las filas reparten el alto, así que llegan hasta abajo. */}
        <div
          className={cn(
            'grid h-full',
            solo
              ? 'grid-cols-1'
              : marco
                ? 'grid-cols-[28cqw_minmax(0,1fr)] gap-x-[3cqw]'
                : estado.principal
                  ? // Sin marco el monto a 1.25× necesita ~31cqw ("RD$20,000.00").
                    'grid-cols-[36cqw_minmax(0,1fr)] gap-x-[3cqw]'
                  : // En la lista la letra es menor: lo que sobra va a la cajita y los nombres.
                    'grid-cols-[29cqw_minmax(0,1fr)] gap-x-[2.5cqw]',
            // Con marco, todo ~20 px (de 1920) más a la derecha que el centro del panel.
            marco && !solo
              ? 'py-[1.5cqw] pl-[3.2cqw] pr-[0.8cqw]'
              : marco
                ? 'p-[1.5cqw]'
                : estado.principal
                  ? 'pb-[1cqw] pl-[2.5cqw] pr-[1cqw] pt-[2.5cqw]'
                  : 'pb-[1cqw] pl-[1cqw] pr-[1cqw] pt-[2.5cqw]',
          )}
        >
          <aside
            className={cn(
              'flex min-h-0 flex-col items-end text-right font-banco',
              solo && 'hidden',
              // En la lista de 10: letra un 15 % menor y menos aire entre líneas.
              estado.principal ? '[--e:1] [--t:1]' : '[--e:0.4] [--t:0.85] leading-tight',
            )}
          >
            {estado.ronda != null && (
              <p className="text-[calc(2cqw*var(--k)*var(--t))] font-semibold text-slate-700">
                {estado.rondaNombre ?? `Ronda No. ${estado.ronda}`}
              </p>
            )}
            {estado.total > 0 && (
              <p className="mt-[calc(0.4cqw*var(--e))] text-[calc(2.6cqw*var(--k)*var(--t))] text-slate-500">
                {estado.total} premio(s) de:
              </p>
            )}
            {/* Parte entre palabras, nunca dentro de una cifra: si una palabra no cabe, se achica. */}
            <p
              ref={refPremio}
              className="mt-[calc(0.6cqw*var(--e))] max-w-full text-[calc(3.9cqw*var(--k)*var(--t))] font-bold leading-[0.95] text-(--tablero-letras)"
            >
              {estado.premioNombre ?? ''}
            </p>
            {estado.premioPatrocinador && (
              <p className="mt-[calc(0.8cqw*var(--e))] text-[calc(1.8cqw*var(--k)*var(--t))] font-semibold text-slate-500">
                Cortesía de {estado.premioPatrocinador}
              </p>
            )}
            {estado.total > 0 && (
              <p className="mt-[calc(1.2cqw*var(--e))] text-[calc(2.4cqw*var(--k)*var(--t))] text-slate-500">
                {estado.quedan === 0
                  ? 'Grupo completo.'
                  : estado.quedan === 1
                    ? 'Queda 1 premio.'
                    : `Quedan ${estado.quedan} premios.`}
              </p>
            )}
            {estado.presenciaHasta != null && (
              <CuentaPresencia
                hasta={estado.presenciaHasta}
                className="mb-[1cqw] mt-auto text-right"
              />
            )}
          </aside>

          {estado.principal ? (
            <PremioPrincipal
              imagen={estado.premioImagen}
              nombrePremio={estado.premioNombre ?? ''}
              fila={estado.filas[0]}
              lote={estado.lote}
              centrado={solo}
            />
          ) : (
            // Diez renglones fijos: la lista no salta aunque el lote traiga menos.
            <ol
              className="grid h-full grid-rows-[repeat(10,minmax(0,1fr))] items-center"
              aria-live="polite"
            >
              {estado.filas.map((f, i) => (
                <FilaClasica key={`${estado.lote}-${f.id}`} fila={f} orden={i} lote={estado.lote} />
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * La pantalla del tablero, con medidas relativas a su ancho: se ve igual en la vista previa de la
 * consola y en el proyector. En la vista previa es 16:9; con `llenar` ocupa toda la pantalla, con el
 * tablero centrado. `logoUrl` vacío: sin logo (solo la libreta lo lleva).
 */
export function TableroGanadores({
  estado: crudo,
  logoUrl,
  llenar = false,
  className,
}: {
  estado: EstadoTablero
  logoUrl: string
  llenar?: boolean
  className?: string
}) {
  // Las filas llegan en mayúsculas; el tipo título se aplica al pintar, así el ajuste rige al instante.
  const estado = crudo.tipoTitulo
    ? {
        ...crudo,
        filas: crudo.filas.map((f) => ({
          ...f,
          nombre: tipoTitulo(f.nombre),
          detalle: f.detalle && tipoTitulo(f.detalle),
        })),
      }
    : crudo
  const libreta = estado.pantalla === 'libreta'
  // La tipografía del diseño del sorteo; hasta que carga (o sin ella), la de siempre.
  const familia = useTipografia(estado.tipografia)
  if (estado.formato) {
    const animada = (
      <PantallaAnimada
        formato={estado.formato}
        estado={estado}
        className={llenar ? 'w-[min(100vw,177.78dvh)]' : className}
        style={
          familia
            ? ({ '--font-banco': `"${familia}", 'Basic Sans', sans-serif` } as CSSProperties)
            : undefined
        }
      />
    )
    return llenar ? (
      <div
        className="flex h-full w-full items-center justify-center overflow-hidden"
        style={{ background: estado.colorFondo ?? FONDO_BLANCO }}
      >
        {animada}
      </div>
    ) : (
      animada
    )
  }
  const tablero = (
    <div
      style={
        familia
          ? ({ '--font-banco': `"${familia}", 'Basic Sans', sans-serif` } as CSSProperties)
          : undefined
      }
      className={cn(
        '[container-type:inline-size]',
        // El color de las cifras de los contadores.
        estado.cifrasDoradas
          ? '[--cifra:var(--color-contador-dorado)]'
          : '[--cifra:var(--color-white)]',
        llenar ? 'w-[min(100vw,177.78dvh)]' : className,
      )}
    >
      {libreta ? (
        <TableroLibreta estado={estado} logoUrl={logoUrl} />
      ) : (
        <TableroClasico estado={estado} />
      )}
    </div>
  )
  if (!llenar) return tablero
  // Fuera del 16:9: la mesa bajo la libreta, negro alrededor del marco o el fondo sin marco.
  const fondo = libreta
    ? 'bg-libreta-mesa'
    : (estado.marco ?? true)
      ? 'bg-black'
      : 'bg-(--tablero-fondo)'
  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center overflow-hidden',
        fondo,
        className,
      )}
      style={{ '--tablero-fondo': estado.colorFondo ?? FONDO_LIBRETA } as CSSProperties}
    >
      {tablero}
    </div>
  )
}
