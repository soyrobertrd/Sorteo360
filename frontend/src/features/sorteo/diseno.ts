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

export interface DisenoPantalla {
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
