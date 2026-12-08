import { describe, expect, it } from 'vitest'
import { eventoTypeLabel } from '@/lib/labels'
import { puertasIniciales, TIPOS_DE_EVENTO, usaModulo } from './tiposDeEvento'
import { muestraSeccion, TIPOS_DE_SORTEO } from './tiposDeSorteo'

describe('tipos de evento y de sorteo', () => {
  it('cada tipo de evento tiene etiqueta y sugiere tipos de sorteo que existen', () => {
    const sorteos = new Set(TIPOS_DE_SORTEO.map((t) => t.kind))
    for (const t of TIPOS_DE_EVENTO) {
      expect(eventoTypeLabel[t.type]).toBeTruthy()
      expect(t.sorteos.every((k) => sorteos.has(k))).toBe(true)
      // Un evento sin control de entrada no crea puertas.
      if (!t.modulos.includes('access')) expect(t.puertas).toBe(0)
    }
  })

  it('crea la entrada de proveedores solo si entran aparte', () => {
    expect(puertasIniciales(2, true)).toEqual([
      { name: 'Entrada 1', audience: 'participants' },
      { name: 'Entrada 2', audience: 'participants' },
      { name: 'Entrada de proveedores', audience: 'vendors' },
    ])
    expect(puertasIniciales(1, false)).toEqual([{ name: 'Entrada principal', audience: 'all' }])
  })

  it('un evento o un sorteo de antes usa y muestra todo', () => {
    expect(usaModulo(null, 'vendors')).toBe(true)
    expect(usaModulo(['access'], 'vendors')).toBe(false)
    expect(muestraSeccion(null, 'rondas')).toBe(true)
    expect(muestraSeccion('grand_prize', 'rondas')).toBe(false)
  })
})
