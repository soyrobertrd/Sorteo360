import { describe, expect, it } from 'vitest'
import { minutosYSegundos, segundosDePresencia, TIEMPOS_PRESENCIA } from './presencia'

describe('tiempo de presencia', () => {
  it('se escribe en minutos y segundos', () => {
    expect([30, 60, 90, 120, 300].map(minutosYSegundos)).toEqual([
      '0:30',
      '1:00',
      '1:30',
      '2:00',
      '5:00',
    ])
  })

  it('llega hasta 5 minutos', () => {
    expect(Math.max(...TIEMPOS_PRESENCIA)).toBe(300)
  })

  it('sale del sorteo, con 60 s si no lo trae', () => {
    expect(segundosDePresencia({ presenceSeconds: 240 })).toBe(240)
    expect(segundosDePresencia({})).toBe(60)
    expect(segundosDePresencia(undefined)).toBe(60)
  })
})
