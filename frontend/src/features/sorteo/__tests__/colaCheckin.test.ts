import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest'
import type { BatchCheckInItem } from '@/api/types'
import { encolar, leerCola, vaciarColaLote } from '@/features/sorteo/colaCheckin'

describe('colaCheckin race-safety', () => {
  const store = new Map<string, string>()
  beforeAll(() => {
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v)
      },
      removeItem: (k: string) => {
        store.delete(k)
      },
      clear: () => {
        store.clear()
      },
    })
  })
  beforeEach(() => {
    store.clear()
  })

  it('vaciarColaLote no pierde lecturas encoladas durante el await y retiene ítems no reportados en results', async () => {
    encolar('ev-1', 'QR-1', { action: 'in' })
    encolar('ev-1', 'QR-2', { action: 'in' })
    const resultado = await vaciarColaLote('ev-1', async (items: BatchCheckInItem[]) => {
      encolar('ev-1', 'QR-3', { action: 'in' })
      return {
        results: [
          {
            idempotencyKey: items[0].idempotencyKey,
            status: 'entered',
            checkInId: 'c1',
            effectiveAt: new Date().toISOString(),
            errorCode: null,
            detail: null,
          },
        ],
      }
    })
    const restantes = leerCola('ev-1')
    expect(resultado.enviados).toBe(2)
    expect(restantes.map((x) => x.codigo)).toEqual(['QR-2'])
  })

  it('vaciarColaLote serializa llamadas concurrentes sobre el mismo eventId', async () => {
    encolar('ev-1', 'QR-1', { action: 'in' })
    let llamadas = 0
    const enviar = vi.fn(async (items: BatchCheckInItem[]) => {
      llamadas++
      await new Promise((r) => setTimeout(r, 20))
      return {
        results: items.map((i) => ({
          idempotencyKey: i.idempotencyKey,
          status: 'entered' as const,
          checkInId: 'c1',
          effectiveAt: new Date().toISOString(),
          errorCode: null,
          detail: null,
        })),
      }
    })
    await Promise.all([vaciarColaLote('ev-1', enviar), vaciarColaLote('ev-1', enviar)])
    expect(llamadas).toBe(1)
  })
})
