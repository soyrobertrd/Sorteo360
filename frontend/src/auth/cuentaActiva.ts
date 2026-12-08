import { useSyncExternalStore } from 'react'

/**
 * La cuenta de un cliente en la que trabaja `platform-admin` (para crearle eventos, sorteos y
 * usuarios). El cliente HTTP la manda en `X-Account-Id`; events-service solo la acepta de
 * `platform-admin` y a cualquier otro se la ignora.
 *
 * Va en `localStorage` y no en memoria: el proyector se abre en otra pestaña y tiene que ver los
 * datos de la misma cuenta que la consola.
 */
export interface CuentaActiva {
  id: string
  name: string
}

export const CABECERA_CUENTA = 'X-Account-Id'
const CLAVE = 'sorteo360.cuentaActiva'
const EVENTO = 'sorteo360:cuenta-activa'

let cache: { raw: string | null; valor: CuentaActiva | null } = { raw: null, valor: null }

export function leerCuentaActiva(): CuentaActiva | null {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(CLAVE)
  } catch {
    return null
  }
  if (raw === cache.raw) return cache.valor
  let valor: CuentaActiva | null = null
  try {
    const leida = raw ? (JSON.parse(raw) as Partial<CuentaActiva>) : null
    if (leida && typeof leida.id === 'string' && typeof leida.name === 'string') {
      valor = { id: leida.id, name: leida.name }
    }
  } catch {
    valor = null
  }
  cache = { raw, valor }
  return valor
}

export function entrarEnCuenta(cuenta: CuentaActiva): void {
  localStorage.setItem(CLAVE, JSON.stringify({ id: cuenta.id, name: cuenta.name }))
  window.dispatchEvent(new Event(EVENTO))
}

export function salirDeCuenta(): void {
  localStorage.removeItem(CLAVE)
  window.dispatchEvent(new Event(EVENTO))
}

function suscribir(avisar: () => void): () => void {
  window.addEventListener(EVENTO, avisar)
  // Otra pestaña (el proyector, otra consola) que entra o sale.
  window.addEventListener('storage', avisar)
  return () => {
    window.removeEventListener(EVENTO, avisar)
    window.removeEventListener('storage', avisar)
  }
}

export function useCuentaActiva(): CuentaActiva | null {
  return useSyncExternalStore(suscribir, leerCuentaActiva, () => null)
}
