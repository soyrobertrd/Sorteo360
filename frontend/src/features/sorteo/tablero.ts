import type { ArchivoDiseno, DisenoPantalla } from './diseno'
import type {
  PrizeDrawSummary,
  PrizeResponse,
  RaffleDisplayFields,
  RaffleResponse,
} from '@/api/types'
import { CAMPOS_VISIBLES_POR_DEFECTO, detalleVisible, nombreVisible } from './camposVisibles'
import { liveDraw } from './raffleView'

/**
 * El tablero de ganadores: un grupo de premios iguales ("83 premios de 10,000") se sortea por
 * lotes y cada lote se muestra como una lista de números y nombres. Lógica pura: la pantalla está
 * en `components/TableroGanadores.tsx`.
 */

export type Identificador = 'empleado' | 'boleto'

/**
 * Clásica: (premio a la izquierda, ganadores con su contador a la
 * derecha) dentro del marco navideño. Libreta: dos hojas con el marco dorado.
 */
export type Pantalla = 'clasica' | 'libreta'

/** El fondo por omisión: blanco marfil. */
export const FONDO_LIBRETA = '#ffffe3'
export const FONDO_BLANCO = '#ffffff'
/** El verde de la cajita (`--color-contador-verde`): las letras de la clásica por defecto. */
export const LETRAS_VERDE = '#013310'

export interface AjustesTablero {
  identificador: Identificador
  pantalla: Pantalla
  /** Premios que se sortean con un solo botón (las filas del tablero). */
  porLote: number
  /** Estrellas y esferas sobre la pantalla (las hojas de la libreta o el panel de la clásica). */
  navidad: boolean
  /** El marco de la pantalla (navideño en la clásica, dorado en la libreta); sin él, a sangre. */
  marco: boolean
  /** El color del fondo (el papel, en la libreta). */
  colorFondo: string
  /** El color de los nombres, las áreas y el premio en la clásica. */
  colorLetras: string
  /** Nombre y área en tipo título ("Ana de la Cruz") en vez de mayúsculas. */
  tipoTitulo: boolean
  /** Las cifras de los contadores en dorado en vez de blanco. */
  cifrasDoradas: boolean
  /** Premio con foto en la clásica: solo la foto, la cajita del ID y el ganador, al centro. */
  principalSolo: boolean
  /** La cuenta de presencia también en la pantalla del público, no solo en la consola. */
  presenciaEnPantalla: boolean
}

/** Como máximo 10 premios por pantalla (decisión de Robert, 2026-11-19). */
export const MAX_POR_PANTALLA = 10
export const LOTES = [1, 2, 3, 5, 10] as const

export const ajustesPorDefecto = (): AjustesTablero => ({
  identificador: 'empleado',
  pantalla: 'clasica',
  porLote: 10,
  navidad: true,
  marco: true,
  colorFondo: FONDO_LIBRETA,
  colorLetras: LETRAS_VERDE,
  tipoTitulo: true,
  cifrasDoradas: false,
  principalSolo: false,
  presenciaEnPantalla: true,
})

// Las partículas de un nombre o un área que van en minúscula salvo al principio.
const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'o', 'u', 'a', 'al', 'en'])

/**
 * "CARLOS MÉNDEZ DE LOS SANTOS" → "Carlos Méndez de los Santos". Cada palabra con su primera letra
 * en mayúscula, menos las partículas. Una sigla escrita en mayúsculas (TI, RR. HH.) no se distingue
 * de una palabra: también pasa a "Ti".
 */
export function tipoTitulo(texto: string): string {
  return texto
    .toLocaleLowerCase('es-DO')
    .replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (palabra, posicion: number) =>
      posicion > 0 && MINUSCULAS.has(palabra)
        ? palabra
        : palabra[0].toLocaleUpperCase('es-DO') + palabra.slice(1),
    )
}

const claveAjustes = (eventId: string) => `sorteo360.tablero.${eventId}`
const claveFormato = (eventId: string) => `sorteo360.formato.${eventId}`

// shortcut: ajustes y formato guardados en este navegador; pasan al servicio con A33
// (`visualStyle: 'winner_board'` y los ajustes del tablero en el sorteo).
export function leerAjustes(eventId: string): AjustesTablero {
  const base = ajustesPorDefecto()
  try {
    const raw = localStorage.getItem(claveAjustes(eventId))
    const guardados = raw ? { ...base, ...(JSON.parse(raw) as Partial<AjustesTablero>) } : base
    return { ...guardados, porLote: Math.min(Math.max(1, guardados.porLote), MAX_POR_PANTALLA) }
  } catch {
    return base
  }
}

export function guardarAjustes(eventId: string, ajustes: AjustesTablero): void {
  try {
    localStorage.setItem(claveAjustes(eventId), JSON.stringify(ajustes))
  } catch {
    // Sin almacenamiento: los ajustes duran lo que la pestaña.
  }
}

/**
 * Si el sorteo se muestra en el tablero de ganadores. Manda lo guardado en el sorteo
 * (`displaySettings.formato`), que ven igual la consola, el proyector y cualquier laptop; un sorteo
 * de antes, sin ese dato, cae a lo que este navegador recordaba.
 */
/** Los formatos nuevos: pantallas del mismo lote que el tablero (`FormatosAnimados.tsx`). */
export const FORMATOS_ANIMADOS = [
  'bombo',
  'rodillos',
  'cartas',
  'letrero',
  'sobre',
  'cuadricula',
] as const
export type FormatoAnimado = (typeof FORMATOS_ANIMADOS)[number]

export const esFormatoAnimado = (f: unknown): f is FormatoAnimado =>
  typeof f === 'string' && (FORMATOS_ANIMADOS as readonly string[]).includes(f)

export function usaTablero(
  eventId: string,
  raffle?: { displaySettings?: Record<string, unknown> | null } | null,
): boolean {
  const guardado = raffle?.displaySettings?.formato
  // Los formatos nuevos se sortean por lotes, como el tablero: usan su consola.
  if (typeof guardado === 'string') return guardado === 'tablero' || esFormatoAnimado(guardado)
  try {
    return localStorage.getItem(claveFormato(eventId)) === 'tablero'
  } catch {
    return false
  }
}

export function marcarTablero(eventId: string, tablero: boolean): void {
  try {
    if (tablero) localStorage.setItem(claveFormato(eventId), 'tablero')
    else localStorage.removeItem(claveFormato(eventId))
  } catch {
    // Sin almacenamiento se usa el formato guardado en el sorteo.
  }
}

export interface GrupoPremios {
  clave: string
  ronda: number
  /** El nombre propio de la ronda ("Ronda final"); `null` si se llama "Ronda N" o no tiene. */
  rondaNombre: string | null
  nombre: string
  valor: string | null
  /** El patrocinador en texto; `null` sin patrocinador. */
  patrocinador: string | null
  premios: PrizeResponse[]
}

/** El nombre que eligió quien armó la ronda, o `null` si es el de siempre ("Ronda 3"). */
export function nombrePropioDeRonda(nombre: string | null | undefined): string | null {
  const limpio = nombre?.trim() ?? ''
  return limpio && !/^ronda\s*(n[oº°]\.?\s*)?\d+$/i.test(limpio) ? limpio : null
}

/** Cómo se nombra la ronda en pantalla: su nombre propio o "Ronda N". */
export const etiquetaDeRonda = (numero: number, nombre: string | null | undefined) =>
  nombre ?? `Ronda ${numero}`

/** El nombre del patrocinador de un premio, o `null`. */
export const patrocinadorDe = (p: PrizeResponse) => p.sponsor?.companyName?.trim() || null

/**
 * Premios con el mismo nombre, valor y patrocinador dentro de una ronda forman un grupo, aunque no
 * lleguen seguidos: el servicio no garantiza el orden y 83 bonos iguales son un solo grupo de 83.
 * La clave sale del contenido y no de un id, así que no cambia de una lectura a otra.
 */
export function gruposDePremios(raffle: Pick<RaffleResponse, 'rounds'>): GrupoPremios[] {
  const grupos: GrupoPremios[] = []
  for (const ronda of raffle.rounds.toSorted((a, b) => a.number - b.number)) {
    const porClave = new Map<string, GrupoPremios>()
    for (const p of ronda.prizes) {
      const patrocinador = patrocinadorDe(p)
      const clave = `${ronda.id}:${p.name}\u0000${p.value ?? ''}\u0000${patrocinador ?? ''}`
      let actual = porClave.get(clave)
      if (!actual) {
        actual = {
          clave,
          ronda: ronda.number,
          rondaNombre: nombrePropioDeRonda(ronda.name),
          nombre: p.name,
          valor: p.value,
          patrocinador,
          premios: [],
        }
        porClave.set(clave, actual)
        grupos.push(actual)
      }
      actual.premios.push(p)
    }
  }
  return grupos
}

export const pendientes = (g: GrupoPremios) => g.premios.filter((p) => p.state === 'undrawn')

/** Casillas del contador en todos los sorteos, con foto o sin ella (decisión de Robert, 2026-12-02). */
export const CIFRAS_ID = 8

/**
 * El número del tablero. Un ID solo de cifras se rellena con ceros a la izquierda hasta 8
 * ("00029370"), lo que no cambia su valor. Uno con letras o guiones es el ID del empleado y no
 * pierde nada: también se completa con ceros hasta 8 ("2417A" → "0002417A"), y uno más largo (una
 * cédula) va tal cual. Sin dato, guiones.
 */
export function numeroVisible(
  draw: Pick<PrizeDrawSummary, 'winnerEmployeeCode' | 'winnerTicketNumber'>,
  identificador: Identificador,
): string {
  const crudo =
    identificador === 'empleado'
      ? (draw.winnerEmployeeCode ?? draw.winnerTicketNumber)
      : (draw.winnerTicketNumber ?? draw.winnerEmployeeCode)
  const limpio = (crudo ?? '').trim().toUpperCase()
  if (identificador === 'empleado' && /\D/.test(limpio) && /\d/.test(limpio))
    return limpio.padStart(CIFRAS_ID, '0')
  const digitos = limpio.replace(/\D/g, '')
  return digitos ? digitos.padStart(CIFRAS_ID, '0') : '-'.repeat(CIFRAS_ID)
}

export interface FilaTablero {
  id: string
  numero: string
  nombre: string
  detalle: string | null
}

/** Todo lo que pinta el tablero; viaja tal cual al proyector. */
export interface EstadoTablero {
  ronda: number | null
  /** El nombre propio de la ronda; sin él, la pantalla dice "Ronda N". */
  rondaNombre?: string | null
  /** La tipografía del diseño del sorteo; sin ella, la de la marca. */
  tipografia?: ArchivoDiseno | null
  /** Los módulos y textos de la empresa para cada pantalla; sin ellos, todo encendido. */
  modulos?: DisenoPantalla['modulos']
  /** La pantalla a la medida de la empresa, si el sorteo la usa (la clave sale de su plantilla). */
  pantallaPropia?: string | null
  /** El marco del diseño del sorteo; sin él, el incluido. */
  marcoUrl?: string | null
  /** Uno de los formatos nuevos; sin él, el tablero (clásica o libreta). */
  formato?: FormatoAnimado | null
  /**
   * Premio principal: el grupo tiene foto y se sortea uno a uno, en una sola hoja con la foto, el
   * contador, el nombre y el área centrados. Sin foto, lista de hasta 10 por pantalla en dos hojas.
   */
  principal: boolean
  /** Solo el nombre, sin el valor: en un premio en efectivo el nombre es el monto ("10,000"). */
  premioNombre: string | null
  /** "Cortesía de …" bajo el nombre del premio; nulo u omitido sin patrocinador. */
  premioPatrocinador?: string | null
  navidad: boolean
  /** Sin ella, la clásica. */
  pantalla?: Pantalla
  /** Sin él, con marco. */
  marco?: boolean
  /** Sin él, blanco marfil. */
  colorFondo?: string
  /** Sin él, el verde de la cajita. */
  colorLetras?: string
  /** Hasta cuándo (ms de época) tienen los ganadores para presentarse; sin él, no hay cuenta. */
  presenciaHasta?: number | null
  /** Sin él, en mayúsculas como vienen las filas. */
  tipoTitulo?: boolean
  /** Sin él, cifras blancas. */
  cifrasDoradas?: boolean
  /** Sin él, el premio con foto lleva la ronda y el premio a la izquierda. */
  principalSolo?: boolean
  /** La foto del grupo: la primera que tenga alguno de sus premios. */
  premioImagen: string | null
  total: number
  quedan: number
  filas: FilaTablero[]
  /** Cambia en cada lote: reinicia la animación de los números. */
  lote: number
}

/**
 * La fila de un ganador. El número sale del ajuste del tablero (siempre cifras); el nombre y el
 * detalle, de los campos visibles del sorteo (§10).
 */
export function filaDe(
  prize: PrizeResponse,
  ajustes: AjustesTablero,
  campos: RaffleDisplayFields = CAMPOS_VISIBLES_POR_DEFECTO,
): FilaTablero | null {
  const d = liveDraw(prize)
  if (!d) return null
  return {
    id: d.id,
    // Con "últimos 4 del ID" el contador gira solo esas cuatro cifras: la cédula no sale entera.
    numero:
      campos.identifier === 'employee_code_last4'
        ? (d.winnerEmployeeCode ?? '').replace(/[\s-]/g, '').toUpperCase().slice(-4) || '----'
        : numeroVisible(d, ajustes.identificador),
    nombre: nombreVisible(d, campos.name).toLocaleUpperCase('es-DO'),
    detalle: detalleVisible(d, campos.detail)?.toLocaleUpperCase('es-DO') ?? null,
  }
}

/** Cada fila se detiene este tiempo después de la anterior. */
export const PASO_FILA_MS = 450
/** Lo que gira la primera fila antes de detenerse. */
export const GIRO_INICIAL_MS = 1200
/** El premio principal gira más: es el momento de la ronda. */
export const GIRO_PRINCIPAL_MS = 3500
/** Cuánto tarda en detenerse un lote de `n` filas: la consola espera esto para seguir. */
export const duracionLote = (n: number, principal = false) =>
  (principal ? GIRO_PRINCIPAL_MS : GIRO_INICIAL_MS + Math.max(0, n - 1) * PASO_FILA_MS) + 500

/**
 * Las filas de un lote en orden al azar (Fisher-Yates con `crypto`). Cada ganador ya sale al azar
 * del servicio, pero en el orden de los premios; RR. HH. pidió que un lote nunca se vea ordenado
 * de forma ascendente ni descendente, así que la pantalla además baraja su orden.
 */
export function barajar<T>(filas: readonly T[]): T[] {
  const out = [...filas]
  for (let i = out.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
