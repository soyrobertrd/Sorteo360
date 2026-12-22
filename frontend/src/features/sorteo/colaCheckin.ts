import { ApiError } from '@/api/client'
import { NETWORK_ERROR_STATUS } from '@/api/http'
import type {
  BatchCheckInAction,
  BatchCheckInItem,
  BatchCheckInResponse,
  DoorCheckInMethod,
} from '@/api/types'

/**
 * Cola de check-ins/outs leídos sin conexión o ante fallos transitorios (5xx/429). Cada lectura
 * lleva su propia `idempotencyKey`, `doorId`, `action` (`in`/`out`) y `actionAt` (`leidoEn`) para
 * evitar duplicados al reintentar y respetar la hora real del dispositivo.
 */
export interface CheckinPendiente {
  codigo: string
  attendeeId?: string | null
  doorId?: string | null
  action: BatchCheckInAction
  actionAt: string
  method?: DoorCheckInMethod
  idempotencyKey: string
  leidoEn: string
  intentos: number
  ultimoError?: string
}

export interface EncolarOpciones {
  ahora?: Date
  doorId?: string | null
  action?: BatchCheckInAction
  attendeeId?: string | null
  method?: DoorCheckInMethod
}

export interface CheckinErrorRegistro {
  codigo: string
  doorId?: string | null
  action?: BatchCheckInAction
  idempotencyKey: string
  leidoEn: string
  falladoEn: string
  motivo: string
  codigoHttp?: number
  intentos: number
}

export const MAX_INTENTOS_CHECKIN = 5
export const MAX_LOTE_CHECKIN = 200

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
  const tieneCodigo = typeof raw?.codigo === 'string' && raw.codigo.length > 0
  const tieneAttendee = typeof raw?.attendeeId === 'string' && raw.attendeeId.length > 0
  if (!raw || (!tieneCodigo && !tieneAttendee)) return null
  const leidoEn =
    typeof raw.leidoEn === 'string' && raw.leidoEn
      ? raw.leidoEn
      : typeof raw.actionAt === 'string' && raw.actionAt
        ? raw.actionAt
        : new Date().toISOString()
  const actionAt = typeof raw.actionAt === 'string' && raw.actionAt ? raw.actionAt : leidoEn
  return {
    codigo: typeof raw.codigo === 'string' ? raw.codigo : '',
    attendeeId: typeof raw.attendeeId === 'string' ? raw.attendeeId : null,
    doorId: typeof raw.doorId === 'string' ? raw.doorId : null,
    action: raw.action === 'out' ? 'out' : 'in',
    actionAt,
    method: raw.method ?? 'qr',
    idempotencyKey:
      typeof raw.idempotencyKey === 'string' && raw.idempotencyKey
        ? raw.idempotencyKey
        : nuevaClaveIdempotencia(),
    leidoEn,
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

/**
 * Agrega una lectura; la misma combinación `(código/attendeeId, puerta, acción)` cuenta una sola vez
 * y conserva su `idempotencyKey` y hora de lectura `actionAt` (`leidoEn`).
 */
export function encolar(
  eventId: string,
  codigo: string,
  ahoraOrOpciones: Date | EncolarOpciones = new Date(),
  extraOpciones?: EncolarOpciones,
): CheckinPendiente[] {
  const opts: EncolarOpciones =
    ahoraOrOpciones instanceof Date
      ? { ...(extraOpciones ?? {}), ahora: ahoraOrOpciones }
      : ahoraOrOpciones
  const ahora = opts.ahora ?? new Date()
  const doorId = opts.doorId ?? null
  const action: BatchCheckInAction = opts.action === 'out' ? 'out' : 'in'
  const attendeeId = opts.attendeeId ?? null
  const method: DoorCheckInMethod = opts.method ?? 'qr'
  const iso = ahora.toISOString()

  const cola = leerCola(eventId)
  const duplicado = cola.some(
    (p) =>
      p.codigo === codigo &&
      (p.attendeeId ?? null) === attendeeId &&
      (p.doorId ?? null) === doorId &&
      p.action === action,
  )
  if (!duplicado) {
    cola.push({
      codigo,
      attendeeId,
      doorId,
      action,
      actionAt: iso,
      method,
      idempotencyKey: nuevaClaveIdempotencia(),
      leidoEn: iso,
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

const ESTADOS_EXITO_LOTE = new Set(['entered', 'exited', 'already', 'duplicate'])
const enVueloPorEvento = new Map<
  string,
  Promise<{ enviados: number; rechazados: string[]; pendientes: number }>
>()

/**
 * Vacía la cola por lotes (hasta `MAX_LOTE_CHECKIN` elementos) usando `batch-check-in`.
 * Respeta `actionAt` (`leidoEn`), `doorId`, `action` (`in`/`out`) e `idempotencyKey`.
 * Serializa llamadas concurrentes por `eventId`, relee la cola fresca tras cada `await`
 * y conserva ítems omitidos en `resp.results` para reintento posterior.
 */
export function vaciarColaLote(
  eventId: string,
  enviarLote: (
    items: BatchCheckInItem[],
    batchIdempotencyKey: string,
  ) => Promise<BatchCheckInResponse>,
  opciones?: { maxIntentos?: number; ahora?: () => Date; tamanoLote?: number },
): Promise<{ enviados: number; rechazados: string[]; pendientes: number }> {
  const actual = enVueloPorEvento.get(eventId)
  if (actual) return actual

  const promesa = (async () => {
    const maxIntentos = opciones?.maxIntentos ?? MAX_INTENTOS_CHECKIN
    const ahora = opciones?.ahora ?? (() => new Date())
    const tamanoLote = Math.min(
      MAX_LOTE_CHECKIN,
      Math.max(1, opciones?.tamanoLote ?? MAX_LOTE_CHECKIN),
    )
    let enviados = 0
    const rechazados: string[] = []
    const omitidos = new Set<string>()

    while (true) {
      const colaActual = leerCola(eventId)
      const candidatos = colaActual.filter((p) => !omitidos.has(p.idempotencyKey))
      if (candidatos.length === 0) break

      const lote = candidatos.slice(0, tamanoLote)
      const idsLote = new Set(lote.map((p) => p.idempotencyKey))
      const payload: BatchCheckInItem[] = lote.map((p) => ({
        idempotencyKey: p.idempotencyKey,
        attendeeId: p.attendeeId ?? null,
        code: p.codigo || null,
        doorId: p.doorId ?? null,
        action: p.action,
        actionAt: p.actionAt || p.leidoEn,
        method: p.method ?? 'qr',
      }))
      try {
        const resp = await enviarLote(payload, nuevaClaveIdempotencia())
        const porClave = new Map((resp.results ?? []).map((r) => [r.idempotencyKey, r]))
        const eliminar = new Set<string>()
        for (const item of lote) {
          const res = porClave.get(item.idempotencyKey)
          if (!res) {
            omitidos.add(item.idempotencyKey)
            continue
          }
          if (ESTADOS_EXITO_LOTE.has(res.status)) {
            enviados++
            eliminar.add(item.idempotencyKey)
          } else {
            const etiqueta = item.codigo || item.attendeeId || item.idempotencyKey
            rechazados.push(etiqueta)
            registrarErrorCheckin(eventId, {
              codigo: etiqueta,
              doorId: item.doorId ?? null,
              action: item.action,
              idempotencyKey: item.idempotencyKey,
              leidoEn: item.leidoEn,
              falladoEn: ahora().toISOString(),
              motivo: res.detail || res.errorCode || `Rechazado (${res.status})`,
              intentos: item.intentos + 1,
            })
            eliminar.add(item.idempotencyKey)
          }
        }
        const fresca = leerCola(eventId).filter((p) => !eliminar.has(p.idempotencyKey))
        guardarCola(eventId, fresca)
      } catch (error) {
        const { motivo, codigoHttp } = motivoDe(error)
        const transitorio = esErrorTransitorio(error)
        const actualizados = new Map<string, CheckinPendiente>()
        const eliminar = new Set<string>()
        let detener = false
        for (const item of lote) {
          const intentos = item.intentos + 1
          if (transitorio && intentos < maxIntentos) {
            actualizados.set(item.idempotencyKey, { ...item, intentos, ultimoError: motivo })
            detener = true
          } else {
            const etiqueta = item.codigo || item.attendeeId || item.idempotencyKey
            rechazados.push(etiqueta)
            registrarErrorCheckin(eventId, {
              codigo: etiqueta,
              doorId: item.doorId ?? null,
              action: item.action,
              idempotencyKey: item.idempotencyKey,
              leidoEn: item.leidoEn,
              falladoEn: ahora().toISOString(),
              motivo,
              codigoHttp,
              intentos,
            })
            eliminar.add(item.idempotencyKey)
          }
        }
        const fresca = leerCola(eventId)
          .filter((p) => !eliminar.has(p.idempotencyKey))
          .map((p) =>
            idsLote.has(p.idempotencyKey) ? (actualizados.get(p.idempotencyKey) ?? p) : p,
          )
        guardarCola(eventId, fresca)
        if (detener) break
      }
    }

    return { enviados, rechazados, pendientes: leerCola(eventId).length }
  })()

  enVueloPorEvento.set(eventId, promesa)
  promesa.finally(() => {
    if (enVueloPorEvento.get(eventId) === promesa) enVueloPorEvento.delete(eventId)
  })
  return promesa
}
