import { beforeEach, describe, expect, it, vi } from 'vitest'
import { guardarSegundosPresencia, leerSegundosPresencia, minutosYSegundos } from './presencia'

describe('tiempo de presencia', () => {
  beforeEach(() => {
    const datos = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => datos.set(k, v),
    })
  })

  it('se escribe en minutos y segundos', () => {
    expect([30, 60, 90, 120].map(minutosYSegundos)).toEqual(['0:30', '1:00', '1:30', '2:00'])
  })

  it('guarda el elegido y descarta un valor fuera de las opciones', () => {
    expect(leerSegundosPresencia('ev')).toBe(60)
    guardarSegundosPresencia('ev', 120)
    expect(leerSegundosPresencia('ev')).toBe(120)
    guardarSegundosPresencia('ev', 45)
    expect(leerSegundosPresencia('ev')).toBe(60)
  })
})
