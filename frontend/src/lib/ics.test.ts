import { describe, expect, it } from 'vitest'
import { diaSiguiente } from './ics'

describe('diaSiguiente', () => {
  it('cruza mes y año', () => {
    expect(diaSiguiente('2026-12-09')).toBe('2026-12-10')
    expect(diaSiguiente('2026-12-31')).toBe('2027-01-01')
    expect(diaSiguiente('2028-02-28')).toBe('2028-02-29')
  })
})
