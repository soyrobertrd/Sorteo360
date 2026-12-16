import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { EligibleParticipantResponse } from '@/api/types'
import type { EstadoTablero } from '../tablero'
import type { TipoPantalla } from '../diseno'

/**
 * Las pantallas diseñadas a la medida de una empresa. El equipo de Sorteo360 la construye y la
 * asigna a la cuenta (`pantallaPropia` en su plantilla, solo desde la plataforma); cada sorteo de esa
 * empresa decide si la usa (`usarPantallaPropia`). Una empresa no puede elegir la de otra: la clave
 * sale de la plantilla de su cuenta, nunca del sorteo.
 *
 * Para agregar una: un componente en esta carpeta, su línea en `PANTALLAS_PROPIAS` y la clave
 * (minúsculas, números y guiones) en la plantilla de la cuenta. Recibe todo ya resuelto en
 * `DatosPantallaPropia`: no lee la API ni la marca por su cuenta, y respeta `visible(id)` y
 * `texto(id)` para que los módulos que la empresa apagó sigan apagados.
 */

export type FasePantalla = 'espera' | 'premio' | 'girando' | 'ganador' | 'tablero'

export interface DatosPantallaPropia {
  tipo: TipoPantalla
  fase: FasePantalla
  empresa: string
  /** Logo para fondo claro y para fondo oscuro; nulos si la marca no tiene. */
  logoUrl: string | null
  logoOscuroUrl: string | null
  evento: string | null
  /** El premio en juego (o el que sale ganando). */
  premio: { nombre: string; imagen: string | null; patrocinador: string | null } | null
  ronda: string | null
  ganador: {
    nombre: string
    detalle: string | null
    identificador: string | null
    boletos: string | null
    grupo: string | null
    presente: boolean
  } | null
  /** Las cifras de la portadilla, ya sin las que valen cero. */
  cifras: { valor: number; etiqueta: string }[]
  /** El QR de registro al instante; nulo si no está abierto. */
  registro: { url: string; participantes: number } | null
  /** Lo que gira: el bombo y quién va a salir. */
  girando: {
    participantes: EligibleParticipantResponse[]
    ganador: unknown
    modo?: string
    duracionSec?: number
  } | null
  /** El tablero de ganadores, para las empresas que lo conservan. */
  tablero: EstadoTablero | null
  /** ¿Sigue encendido este módulo? Una pantalla a la medida lo consulta antes de pintarlo. */
  visible: (modulo: string) => boolean
  /** El texto de la empresa para esa pantalla, o el de fábrica. */
  texto: (id: string) => string
}

export interface PantallaPropia {
  etiqueta: string
  /** La pantalla grande del salón. */
  Proyector: LazyExoticComponent<ComponentType<{ datos: DatosPantallaPropia }>>
  /** La segunda pantalla del premio; sin ella se usa la de siempre con los módulos de la empresa. */
  Premio?: LazyExoticComponent<ComponentType<{ datos: DatosPantallaPropia }>>
}

export const PANTALLAS_PROPIAS: Record<string, PantallaPropia> = {
  minimalista: {
    etiqueta: 'Minimalista oscura (ejemplo)',
    Proyector: lazy(() => import('./Minimalista').then((m) => ({ default: m.Minimalista }))),
  },
}

/** La pantalla a la medida de esa clave, o `undefined` si no existe (la clave se escribe a mano). */
export function pantallaPropiaDe(clave: string | null | undefined): PantallaPropia | undefined {
  return clave && Object.hasOwn(PANTALLAS_PROPIAS, clave) ? PANTALLAS_PROPIAS[clave] : undefined
}
