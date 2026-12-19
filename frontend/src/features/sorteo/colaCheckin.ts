import { ApiError } from '@/api/client'
import { NETWORK_ERROR_STATUS } from '@/api/http'

/**
 * Cola de check-ins leídos sin conexión o ante fallos transitorios (5xx/429). Cada lectura lleva
 * su propia `idempotencyKey` para evitar duplicados al reintentar, y cualquier fallo definitivo
 * (o que agote los reintentos) queda anotado en un registro de errores con su motivo exacto.
 */
export interface CheckinPendiente {
  codigo: string
  idempotencyKey: string
  leidoEn: string
  intentos: number
  ultimoError?: string
}

export interface CheckinErrorRegistro {
  codigo: string
  idempotencyKey: string
  leidoEn: string
  falladoEn: string
  motivo: string
  codigoHttp?: number
  intentos: number
}

export const MAX_INTENTOS_CHECKIN = 5

const PREFIJO = 'sorteo360.checkin.pendientes.'
const PREFIJO_ERRORES = 'sorteo360.checkin.errores.'
const MAX_ERRORES_GUARDADOS = 100
const clave = (eventId: string) => `${PREFIJO}${eventId}`
const claveErrores = (eventId: string) => `${PREFIJO_ERRORES}${eventId}`

function nuevaClaveIdempotencia(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function normalizarPendiente(raw: Partial<CheckinPendiente>): CheckinPendiente | null {
  if (!raw || typeof raw.codigo !== 'string' || !raw.codigo) return null
  return {
    codigo: raw.codigo,
    idempotencyKey:
      typeof raw.idempotencyKey === 'string' && raw.idempotencyKey
        ? raw.idempotencyKey
        : nuevaClaveIdempotencia(),
    leidoEn: typeof raw.leidoEn === 'string' ? raw.leidoEn : new Date().toISOString(),
    intentos: typeof raw.intentos === 'number' && raw.intentos >= 0 ? raw.intentos : 0,
    ultimoError: typeof raw.ultimoError === 'string' ? raw.ultimoError : undefined,
  }
}

/**
 * Borra todas las colas y registros de errores de este navegador. Se llama al cerrar sesión: en un
 * equipo de puerta compartido, lo pendiente de una persona no se manda a nombre de la siguiente.
 */
export function vaciarColas(): void {
  const porBorrar: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && (k.startsWith(PREFIJO) || k.startsWith(PREFIJO_ERRORES))) porBorrar.push(k)
  }
  for (const k of porBorrar) localStorage.removeItem(k)
}

export function leerCola(eventId: string): CheckinPendiente[] {
  try {
    const raw = localStorage.getItem(clave(eventId))
    const lista: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(lista)) return []
    return lista
      .map((item) => normalizarPendiente(item as Partial<CheckinPendiente>))
      .filter((item): item is CheckinPendiente => item !== null)
  } catch {
    return []
  }
}

function guardarCola(eventId: string, cola: CheckinPendiente[]) {
  try {
    if (cola.length) localStorage.setItem(clave(eventId), JSON.stringify(cola))
    else localStorage.removeItem(clave(eventId))
  } catch {
    // Sin almacenamiento (modo privado): la lectura se pierde, igual que sin cola.
  }
}

export function leerErroresCheckin(eventId: string): CheckinErrorRegistro[] {
  try {
    const raw = localStorage.getItem(claveErrores(eventId))
    const lista: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(lista) ? (lista as CheckinErrorRegistro[]) : []
  } catch {
    return []
  }
}

export function limpiarErroresCheckin(eventId: string): void {
  try {
    localStorage.removeItem(claveErrores(eventId))
  } catch {
    // Ignorar error de almacenamiento.
  }
}

function registrarErrorCheckin(eventId: string, registro: CheckinErrorRegistro) {
  try {
    const actuales = leerErroresCheckin(eventId)
    const siguiente = [registro, ...actuales].slice(0, MAX_ERRORES_GUARDADOS)
    localStorage.setItem(claveErrores(eventId), JSON.stringify(siguiente))
  } catch {
    // Ignorar error de almacenamiento.
  }
}

/** Agrega una lectura; el mismo código dos veces cuenta una sola y conserva su `idempotencyKey`. */
export function encolar(eventId: string, codigo: string, ahora = new Date()): CheckinPendiente[] {
  const cola = leerCola(eventId)
  if (!cola.some((p) => p.codigo === codigo)) {
    cola.push({
      codigo,
      idempotencyKey: nuevaClaveIdempotencia(),
      leidoEn: ahora.toISOString(),
      intentos: 0,
    })
  }
  guardarCola(eventId, cola)
  return cola
}

/** El fallo fue de red (no hubo respuesta), no un rechazo del servidor. */
export function esSinConexion(error: unknown): boolean {
  return (
    (error instanceof ApiError && error.status === NETWORK_ERROR_STATUS) ||
    (typeof navigator !== 'undefined' && navigator.onLine === false)
  )
}

/** Fallo transitorio que conviene reintentar: sin conexión, timeout (408), rate limit (429) o 5xx. */
export function esErrorTransitorio(error: unknown): boolean {
  if (esSinConexion(error)) return true
  if (error instanceof ApiError) {
    return error.status === 408 || error.status === 429 || error.status >= 500
  }
  return false
}

function motivoDe(error: unknown): { motivo: string; codigoHttp?: number } {
  if (error instanceof ApiError) {
    return {
      motivo: error.message || `Error HTTP ${error.status}`,
      codigoHttp: error.status || undefined,
    }
  }
  if (error instanceof Error) return { motivo: error.message }
  return { motivo: 'Error desconocido al registrar check-in.' }
}

/**
 * Manda la cola en orden, entregando la `idempotencyKey` de cada lectura. Ante un error transitorio
 * incrementa `intentos` y detiene el vaciado para reintentar luego; si agota `maxIntentos` o el
 * servidor responde un rechazo definitivo (ej. 404), lo mueve al registro de errores con su motivo.
 */
export async function vaciarCola(
  eventId: string,
  enviar: (codigo: string, idempotencyKey: string) => Promise<unknown>,
  opciones?: { maxIntentos?: number; ahora?: () => Date },
): Promise<{ enviados: number; rechazados: string[]; pendientes: number }> {
  const maxIntentos = opciones?.maxIntentos ?? MAX_INTENTOS_CHECKIN
  const ahora = opciones?.ahora ?? (() => new Date())
  const cola = leerCola(eventId)
  let enviados = 0
  const rechazados: string[] = []
  while (cola.length) {
    const [primero] = cola
    try {
      await enviar(primero.codigo, primero.idempotencyKey)
      enviados++
      cola.shift()
      guardarCola(eventId, cola)
    } catch (error) {
      const { motivo, codigoHttp } = motivoDe(error)
      const intentos = primero.intentos + 1
      if (esErrorTransitorio(error) && intentos < maxIntentos) {
        cola[0] = { ...primero, intentos, ultimoError: motivo }
        guardarCola(eventId, cola)
        break
      }
      rechazados.push(primero.codigo)
      registrarErrorCheckin(eventId, {
        codigo: primero.codigo,
        idempotencyKey: primero.idempotencyKey,
        leidoEn: primero.leidoEn,
        falladoEn: ahora().toISOString(),
        motivo,
        codigoHttp,
        intentos,
      })
      cola.shift()
      guardarCola(eventId, cola)
    }
  }
  return { enviados, rechazados, pendientes: cola.length }
}
