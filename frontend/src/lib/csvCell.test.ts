import { describe, expect, it } from 'vitest'
import { csvCell } from './csvCell'

describe('csvCell', () => {
  it('neutraliza las celdas que Excel leería como fórmula', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('@SUM(1)')).toBe(`"'@SUM(1)"`)
    expect(csvCell('-2+3')).toBe(`"'-2+3"`)
  })

  it('deja igual el texto normal y trata null como vacío', () => {
    expect(csvCell('Ana Pérez')).toBe('"Ana Pérez"')
    expect(csvCell(null)).toBe('""')
  })
})
