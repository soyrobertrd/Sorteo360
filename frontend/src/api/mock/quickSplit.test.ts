import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuickSplitInput, QuickSplitView } from '../types'
import { leerReparto, sortearReparto } from './quickSplit'

const gente = ['Ana', 'Luis', 'Marta']
const pedido = (mode: QuickSplitInput['mode']): QuickSplitInput => ({
  mode,
  participants: gente,
  topics: ['1', '2'],
  teams: 2,
  website: '',
})

describe('repartos del mock', () => {
  beforeEach(() => {
    const datos = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => datos.set(k, v),
    })
  })

  it('un sorteo por tipo al día, y el resultado vence', () => {
    const equipos = sortearReparto(pedido('teams')) as QuickSplitView
    expect(equipos.groups.flatMap((g) => g.items).sort()).toEqual([...gente].sort())
    expect(sortearReparto(pedido('teams'))).toEqual({ error: 'QUICK_RAFFLE_LOCKED' })
    expect('groups' in sortearReparto(pedido('turns'))).toBe(true)
    expect(leerReparto(equipos.shareId!)).not.toBeNull()
    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 25 * 3_600_000)
    expect(leerReparto(equipos.shareId!)).toBeNull()
    vi.useRealTimers()
  })

  it('el amigo secreto no entrega las parejas a quien organiza', () => {
    const r = sortearReparto(pedido('secret_friend')) as QuickSplitView
    for (const g of r.groups) {
      const [pareja] = leerReparto(g.items[0])!.groups
      expect(pareja.name).toBe(g.name)
      expect(pareja.items[0]).not.toBe(g.name)
    }
  })
})
