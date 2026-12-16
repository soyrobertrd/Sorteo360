import { useEffect, useRef, useState } from 'react'
import { api } from '@/api'
import type { EstadoTablero } from './tablero'

/**
 * El canal en vivo entre la consola, el control remoto del presentador (un teléfono) y la pantalla
 * del premio. La consola es la que sortea: el teléfono solo manda órdenes y muestra lo que ella
 * publica, así las reglas (presencia, lotes, premio principal) viven en un solo lugar.
 */

export interface GrupoRemoto {
  clave: string
  etiqueta: string
  quedan: number
}

/** Lo que la consola publica: lo que se ve y lo que el control remoto puede pedir. */
// `type` y no `interface`: un alias sí es asignable a `Record<string, unknown>`, que es lo que
// recibe el predicado `esEstadoRemoto`.
export type EstadoRemoto = {
  tablero: EstadoTablero
  grupos: GrupoRemoto[]
  grupoActual: string | null
  /** Cuántos premios sale el próximo "Sortear". */
  enLote: number
  puedeSortear: boolean
  /** Por qué no se puede sortear ahora, para mostrarlo en el teléfono. */
  motivo: string | null
}

export type ComandoRemoto =
  { accion: 'sortear' } | { accion: 'grupo'; clave: string } | { accion: 'siguiente' }

export function esComando(d: Record<string, unknown>): d is ComandoRemoto {
  return (
    d.accion === 'sortear' ||
    d.accion === 'siguiente' ||
    (d.accion === 'grupo' && typeof d.clave === 'string')
  )
}

export function esEstadoRemoto(d: Record<string, unknown>): d is EstadoRemoto {
  return (
    typeof d.tablero === 'object' &&
    d.tablero !== null &&
    Array.isArray(d.grupos) &&
    (d.grupoActual === null || typeof d.grupoActual === 'string') &&
    typeof d.enLote === 'number' &&
    typeof d.puedeSortear === 'boolean' &&
    (d.motivo === null || typeof d.motivo === 'string')
  )
}

/** Escucha el canal del sorteo. `onComando` solo lo pasa la consola. */
export function useCanalEnVivo(
  eventId: string,
  onComando?: (c: ComandoRemoto) => void,
): EstadoRemoto | null {
  const [estado, setEstado] = useState<EstadoRemoto | null>(null)
  const comandoRef = useRef(onComando)
  useEffect(() => {
    comandoRef.current = onComando
  })
  useEffect(() => {
    if (!eventId) return
    return api.openScreenStream(eventId, (tipo, datos) => {
      if (tipo === 'state' && esEstadoRemoto(datos)) setEstado(datos)
      else if (esComando(datos)) comandoRef.current?.(datos)
    })
  }, [eventId])
  return estado
}

/** La consola publica su estado al cambiar (como mucho cada 300 ms) y lo repite cada 5 s. */
export function usePublicarEstado(eventId: string, estado: EstadoRemoto | null, activo: boolean) {
  const clave = estado ? JSON.stringify(estado) : ''
  useEffect(() => {
    if (!activo || !clave) return
    const publicar = () =>
      void api
        .publishScreenState(eventId, JSON.parse(clave) as Record<string, unknown>)
        .catch(() => {
          // Sin canal (sin red, sin permiso) la consola sigue sola.
        })
    const t = window.setTimeout(publicar, 300)
    // El servicio guarda el último estado en memoria: si reinicia o un envío falla, se recupera.
    const latido = window.setInterval(publicar, 5000)
    return () => {
      window.clearTimeout(t)
      window.clearInterval(latido)
    }
  }, [eventId, clave, activo])
}
