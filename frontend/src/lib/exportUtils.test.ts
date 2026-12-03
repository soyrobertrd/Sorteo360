import { describe, expect, it } from 'vitest'
import { nombresDeHoja } from './exportUtils'

describe('nombresDeHoja', () => {
  it('limpia, corta a 31 y numera los repetidos', () => {
    const largo = 'Ronda 1 - Premios de la gran noche navideña'
    const [a, b, c] = nombresDeHoja(['Ronda 1/2: [A]', largo, largo])
    expect(a).toBe('Ronda 1 2   A')
    expect(b).toHaveLength(31)
    expect(c).toBe(`${largo.slice(0, 27)} (2)`)
  })
})
