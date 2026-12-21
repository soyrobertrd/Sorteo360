import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api'
import type { RaffleResponse } from '@/api/types'
import type { AjustesTablero } from './tablero'

/**
 * El diseño de la pantalla, guardado en el sorteo (`displaySettings`): lo ven igual la consola de
 * cualquier laptop, el proyector y la pantalla del premio. Lo arma y lo lee solo el frontend; el
 * servicio guarda el objeto tal cual (hasta 16 KB).
 */

/** Los formatos de pantalla. Los tres primeros son los de siempre; el resto, los del bloque 10. */
export const FORMATOS = [
  { valor: 'tablero', etiqueta: 'Tablero de ganadores' },
  { valor: 'roulette', etiqueta: 'Ruleta' },
  { valor: 'sequential_names', etiqueta: 'Nombres pasando' },
  { valor: 'bombo', etiqueta: 'Bombo' },
  { valor: 'rodillos', etiqueta: 'Rodillos' },
  { valor: 'cartas', etiqueta: 'Cartas' },
  { valor: 'letrero', etiqueta: 'Letrero de estación' },
  { valor: 'sobre', etiqueta: 'Sobre dorado' },
  { valor: 'cuadricula', etiqueta: 'Cuadrícula que se apaga' },
] as const

export type FormatoPantalla = (typeof FORMATOS)[number]['valor']

/** Un archivo de la biblioteca de la cuenta, o uno incluido (`id` empieza con `incluido:`). */
export interface ArchivoDiseno {
  id: string
  nombre: string
  url: string
}

/** Las pantallas del salón cuyos módulos se personalizan por empresa. */
export type TipoPantalla = 'proyector' | 'premio'

export interface ModuloPantalla {
  id: string
  etiqueta: string
}

export interface TextoPantalla {
  id: string
  etiqueta: string
  /** Lo que dice la pantalla si la empresa no escribe el suyo. */
  porDefecto: string
}

export interface DefinicionPantalla {
  tipo: TipoPantalla
  etiqueta: string
  descripcion: string
  /** Lo que se puede encender o apagar. Todos nacen encendidos. */
  modulos: readonly ModuloPantalla[]
  /** Los textos que la empresa puede cambiar. */
  textos: readonly TextoPantalla[]
}

/**
 * El catálogo de lo personalizable. Un módulo nuevo se agrega aquí **y** donde la pantalla lo pinta
 * (`moduloVisible`): sin su línea en la pantalla, apagarlo no hace nada.
 */
export const PANTALLAS: readonly DefinicionPantalla[] = [
  {
    tipo: 'proyector',
    etiqueta: 'Proyector del salón',
    descripcion: 'La pantalla grande que ve el público: portadilla, ruleta y ganador.',
    modulos: [
      { id: 'logo', etiqueta: 'Logo de la empresa' },
      { id: 'enVivo', etiqueta: 'Indicador «En vivo»' },
      { id: 'adornos', etiqueta: 'Adornos de fondo (estrellas y esferas)' },
      { id: 'fondo', etiqueta: 'Imagen de fondo' },
      { id: 'nombreEvento', etiqueta: 'Nombre del evento' },
      { id: 'cifras', etiqueta: 'Cifras de la portadilla (premios, participantes, rondas)' },
      { id: 'qrRegistro', etiqueta: 'QR para participar' },
      { id: 'ronda', etiqueta: 'Nombre de la ronda sobre el ganador' },
      { id: 'detalleGanador', etiqueta: 'Empresa o detalle del ganador' },
      { id: 'boletos', etiqueta: 'Boletos y número del ganador' },
      { id: 'presencia', etiqueta: '«Presente en la sala»' },
    ],
    textos: [
      {
        id: 'espera',
        etiqueta: 'Mensaje de la portadilla',
        porDefecto: 'El sorteo empieza en unos minutos',
      },
      { id: 'ganador', etiqueta: 'Palabra sobre el ganador', porDefecto: 'Gana' },
    ],
  },
  {
    tipo: 'premio',
    etiqueta: 'Pantalla del premio',
    descripcion: 'La segunda pantalla: el premio en juego y sus ganadores.',
    modulos: [
      { id: 'logo', etiqueta: 'Logo de la empresa' },
      { id: 'ronda', etiqueta: 'Ronda' },
      { id: 'fotoPremio', etiqueta: 'Foto del premio' },
      { id: 'patrocinador', etiqueta: '«Cortesía de…» (patrocinador)' },
      { id: 'avance', etiqueta: 'Avance («3 de 10 entregados»)' },
      { id: 'ganadores', etiqueta: 'Lista de ganadores' },
    ],
    textos: [
      {
        id: 'espera',
        etiqueta: 'Mensaje mientras espera la consola',
        porDefecto: 'Esperando a la consola del sorteo…',
      },
    ],
  },
]

/** Lo que la empresa cambió de una pantalla; lo que falta queda como viene de fábrica. */
export interface AjustesDePantalla {
  /** Los módulos apagados. */
  ocultos?: string[]
  /** Los textos propios, por id. */
  textos?: Record<string, string>
}

export interface DisenoPantalla {
  /** Qué módulos se ven y qué dicen los textos de cada pantalla. */
  modulos?: Partial<Record<TipoPantalla, AjustesDePantalla>>
  /**
   * Mostrar la pantalla diseñada a la medida de la empresa en vez de la de siempre. Cuál es lo fija la
   * plataforma en la plantilla de la cuenta (`pantallaPropia`): un sorteo solo la enciende o apaga.
   */
  usarPantallaPropia?: boolean
  /**
   * La pantalla a la medida elegida por el soporte de la plataforma para este sorteo (cuando sortea
   * desde su cuenta y no desde la del cliente). Sin ella vale la de la plantilla de la cuenta.
   */
  pantallaPropia?: string
  formato?: FormatoPantalla
  /** Ajustes del tablero (colores, marco, adornos, lote…); los que faltan toman su valor por omisión. */
  tablero?: Partial<AjustesTablero>
  /** La tipografía de premios y ganadores; sin ella, la de la marca. */
  tipografia?: ArchivoDiseno | null
  /** El marco de la pantalla clásica; sin él, el marco incluido. */
  marco?: ArchivoDiseno | null
}

/** Las incluidas en la plataforma, para quien no sube las suyas. */
export const TIPOGRAFIAS_INCLUIDAS: ArchivoDiseno[] = [
  { id: 'incluido:basic-sans', nombre: 'Basic Sans', url: '/tipografia/Basic_Sans_Black.ttf' },
]
export const MARCOS_INCLUIDOS: ArchivoDiseno[] = [
  { id: 'incluido:navidad', nombre: 'Marco navideño', url: '/tablero-clasico/marco.png' },
]

export function disenoDe(raffle: Pick<RaffleResponse, 'displaySettings'> | null | undefined) {
  return (raffle?.displaySettings ?? {}) as DisenoPantalla
}

/** El cambio de diseño que se manda al servicio: lo nuevo encima de lo guardado. */
export function conDiseno(
  raffle: Pick<RaffleResponse, 'displaySettings'>,
  cambio: DisenoPantalla,
): Record<string, unknown> {
  const actual = disenoDe(raffle)
  return {
    ...actual,
    ...cambio,
    tablero: cambio.tablero ? { ...actual.tablero, ...cambio.tablero } : actual.tablero,
  } as Record<string, unknown>
}

const ARCHIVO = /^\/v1\/files\/([0-9a-f-]{36})\/content$/i

/**
 * La URL que se puede usar en la página: un archivo de la cuenta pide sesión, así que se baja con
 * ella y se usa como blob; uno incluido (o externo) va tal cual.
 */
export function useUrlDeArchivo(url: string | null | undefined): string | null {
  const id = url ? ARCHIVO.exec(url)?.[1] : undefined
  const { data } = useQuery({
    queryKey: ['archivo-blob', id],
    queryFn: () => api.getFileContentUrl(id!),
    enabled: id != null,
    staleTime: Infinity,
    gcTime: Infinity,
  })
  if (!url) return null
  return id ? (data ?? null) : url
}

/**
 * Carga la tipografía en el documento y devuelve el nombre de familia que hay que usar, o `null`
 * mientras no esté (la pantalla sigue con la de la marca).
 */
export function useTipografia(tipografia: ArchivoDiseno | null | undefined): string | null {
  const url = useUrlDeArchivo(tipografia?.url)
  const familia = tipografia ? `S360-${tipografia.id.replace(/[^a-z0-9-]/gi, '')}` : null
  const [lista, setLista] = useState<string | null>(null)
  useEffect(() => {
    if (!url || !familia) return
    let vivo = true
    const fuente = new FontFace(familia, `url(${url})`)
    fuente
      .load()
      .then((f) => {
        document.fonts.add(f)
        if (vivo) setLista(familia)
      })
      .catch(() => {
        // Un archivo que no es una tipografía válida deja la de la marca.
      })
    return () => {
      vivo = false
    }
  }, [url, familia])
  return lista === familia ? familia : null
}

/** ¿Se muestra este módulo en esa pantalla? Sin ajuste, sí. */
export function moduloVisible(
  diseno: Pick<DisenoPantalla, 'modulos'> | null | undefined,
  tipo: TipoPantalla,
  id: string,
): boolean {
  return !(diseno?.modulos?.[tipo]?.ocultos ?? []).includes(id)
}

/** El texto propio de la empresa para esa pantalla, o el de fábrica si lo dejó vacío. */
export function textoDePantalla(
  diseno: Pick<DisenoPantalla, 'modulos'> | null | undefined,
  tipo: TipoPantalla,
  id: string,
): string {
  const propio = diseno?.modulos?.[tipo]?.textos?.[id]?.trim()
  if (propio) return propio
  return PANTALLAS.find((p) => p.tipo === tipo)?.textos.find((t) => t.id === id)?.porDefecto ?? ''
}

/** Enciende o apaga un módulo: devuelve el cambio de diseño que lo expresa. */
export function conModulo(
  diseno: Pick<DisenoPantalla, 'modulos'>,
  tipo: TipoPantalla,
  id: string,
  visible: boolean,
): DisenoPantalla {
  const actual = diseno.modulos?.[tipo] ?? {}
  const ocultos = new Set(actual.ocultos ?? [])
  if (visible) ocultos.delete(id)
  else ocultos.add(id)
  return {
    modulos: { ...diseno.modulos, [tipo]: { ...actual, ocultos: [...ocultos] } },
  }
}

/** Cambia (o borra, si queda vacío) un texto de una pantalla. */
export function conTexto(
  diseno: Pick<DisenoPantalla, 'modulos'>,
  tipo: TipoPantalla,
  id: string,
  texto: string,
): DisenoPantalla {
  const actual = diseno.modulos?.[tipo] ?? {}
  const textos = { ...actual.textos }
  if (texto.trim()) textos[id] = texto
  else delete textos[id]
  return { modulos: { ...diseno.modulos, [tipo]: { ...actual, textos } } }
}

/**
 * El diseño con que arranca un sorteo nuevo: la plantilla de la empresa, sin su pantalla a la
 * medida (esa se activa en cada sorteo) y sin lo que no sea objeto.
 */
export function disenoDePlantilla(
  plantilla: Record<string, unknown> | null | undefined,
): DisenoPantalla {
  if (!plantilla) return {}
  const { pantallaPropia: _asignada, ...resto } = plantilla
  void _asignada
  return resto as DisenoPantalla
}
