import { beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import {
  encolar,
  esErrorTransitorio,
  leerCola,
  leerErroresCheckin,
  vaciarCola,
  vaciarColaLote,
  vaciarColas,
} from './colaCheckin'

const sinRed = () => new ApiError('sin red', 0)

// Un localStorage en memoria: el de Node 22 sin `--localstorage-file` lanza al usarse.
beforeEach(() => {
  const datos = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
    key: (i: number) => [...datos.keys()][i] ?? null,
    get length() {
      return datos.size
    },
  })
})

it('guarda cada código una sola vez, en orden, y mantiene su idempotencyKey', () => {
  encolar('ev', 'QR-1')
  encolar('ev', 'QR-2')
  encolar('ev', 'QR-1')
  const cola = leerCola('ev')
  expect(cola.map((p) => p.codigo)).toEqual(['QR-1', 'QR-2'])
  expect(cola[0].idempotencyKey).toBeTruthy()
  expect(cola[0].idempotencyKey).not.toBe(cola[1].idempotencyKey)
  expect(leerCola('otro')).toEqual([])
})

it('se detiene en el primer fallo de red y registra los rechazos definitivos con motivo', async () => {
  for (const c of ['QR-1', 'MALO', 'QR-3', 'QR-4']) encolar('ev', c)
  const enviados: Array<{ codigo: string; key: string }> = []
  const r = await vaciarCola('ev', async (c, key) => {
    if (c === 'MALO') throw new ApiError('Participante no encontrado', 404)
    if (c === 'QR-3') throw sinRed()
    enviados.push({ codigo: c, key })
  })
  expect(r).toEqual({ enviados: 1, rechazados: ['MALO'], pendientes: 2 })
  expect(enviados.map((e) => e.codigo)).toEqual(['QR-1'])
  expect(enviados[0].key).toBeTruthy()
  expect(leerCola('ev').map((p) => p.codigo)).toEqual(['QR-3', 'QR-4'])

  const errores = leerErroresCheckin('ev')
  expect(errores).toHaveLength(1)
  expect(errores[0]).toMatchObject({
    codigo: 'MALO',
    motivo: 'Participante no encontrado',
    codigoHttp: 404,
    intentos: 1,
  })

  const r2 = await vaciarCola('ev', async () => undefined)
  expect(r2).toEqual({ enviados: 2, rechazados: [], pendientes: 0 })
  expect(leerCola('ev')).toEqual([])
})

it('reintenta ante 503/429 conservando idempotencyKey y pasa a errores al agotar intentos', async () => {
  expect(esErrorTransitorio(new ApiError('busy', 503))).toBe(true)
  expect(esErrorTransitorio(new ApiError('rate limit', 429))).toBe(true)
  expect(esErrorTransitorio(new ApiError('not found', 404))).toBe(false)

  encolar('ev', 'QR-503')
  const clavesVistas = new Set<string>()
  const fallar503 = async (_c: string, key: string) => {
    clavesVistas.add(key)
    throw new ApiError('Servicio temporalmente no disponible', 503)
  }

  const r1 = await vaciarCola('ev', fallar503, { maxIntentos: 2 })
  expect(r1).toEqual({ enviados: 0, rechazados: [], pendientes: 1 })
  expect(leerCola('ev')[0].intentos).toBe(1)

  const r2 = await vaciarCola('ev', fallar503, { maxIntentos: 2 })
  expect(r2).toEqual({ enviados: 0, rechazados: ['QR-503'], pendientes: 0 })
  expect(clavesVistas.size).toBe(1)

  const errores = leerErroresCheckin('ev')
  expect(errores).toHaveLength(1)
  expect(errores[0]).toMatchObject({
    codigo: 'QR-503',
    motivo: 'Servicio temporalmente no disponible',
    codigoHttp: 503,
    intentos: 2,
  })

  vaciarColas()
  expect(leerErroresCheckin('ev')).toEqual([])
})

it('guarda doorId, action y actionAt y vacía por lotes vía batch-checkin', async () => {
  const t1 = new Date('2026-12-18T19:00:00.000Z')
  const t2 = new Date('2026-12-18T19:05:00.000Z')
  encolar('ev', 'QR-1', { ahora: t1, doorId: 'door-a', action: 'in', method: 'qr' })
  encolar('ev', 'QR-1', { ahora: t2, doorId: 'door-a', action: 'out', method: 'qr' })
  encolar('ev', 'BAD', { ahora: t2, doorId: 'door-a', action: 'in', method: 'typed_id' })

  const cola = leerCola('ev')
  expect(cola).toHaveLength(3)
  expect(cola[0]).toMatchObject({
    codigo: 'QR-1',
    doorId: 'door-a',
    action: 'in',
    actionAt: t1.toISOString(),
    leidoEn: t1.toISOString(),
  })
  expect(cola[1]).toMatchObject({
    codigo: 'QR-1',
    doorId: 'door-a',
    action: 'out',
    actionAt: t2.toISOString(),
  })

  const r = await vaciarColaLote('ev', async (items) => ({
    results: items.map((item) =>
      item.code === 'BAD'
        ? {
            idempotencyKey: item.idempotencyKey,
            status: 'not_found',
            checkInId: null,
            effectiveAt: null,
            errorCode: 'DOOR_NOT_FOUND',
            detail: 'No existe',
          }
        : {
            idempotencyKey: item.idempotencyKey,
            status: item.action === 'out' ? 'exited' : 'entered',
            checkInId: 'chk-1',
            effectiveAt: item.actionAt,
            errorCode: null,
            detail: null,
          },
    ),
  }))

  expect(r).toEqual({ enviados: 2, rechazados: ['BAD'], pendientes: 0 })
  expect(leerCola('ev')).toEqual([])
  expect(leerErroresCheckin('ev')).toHaveLength(1)
})
