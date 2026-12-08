import { describe, expect, it } from 'vitest'
import type { PrizeResponse } from '@/api/types'
import {
  barajar,
  etiquetaDeRonda,
  gruposDePremios,
  nombrePropioDeRonda,
  numeroVisible,
  pendientes,
  tipoTitulo,
} from './tablero'

describe('tipoTitulo', () => {
  it('pone en mayúscula la primera letra de cada palabra y deja las partículas en minúscula', () => {
    expect(tipoTitulo('CARLOS MÉNDEZ DE LOS SANTOS')).toBe('Carlos Méndez de los Santos')
    expect(tipoTitulo('DIRECCIÓN DE TECNOLOGÍA Y COMUNICACIONES')).toBe(
      'Dirección de Tecnología y Comunicaciones',
    )
  })

  it('pone en mayúscula una partícula al principio y respeta guiones y acentos', () => {
    expect(tipoTitulo('DE LA CRUZ, ÁNGELA')).toBe('De la Cruz, Ángela')
    expect(tipoTitulo('MARÍA-JOSÉ NÚÑEZ')).toBe('María-José Núñez')
  })
})

const premio = (id: string, name: string, value: string | null, drawn = false) =>
  ({ id, name, value, state: drawn ? 'drawn' : 'undrawn', draws: [] }) as unknown as PrizeResponse

describe('tablero', () => {
  it('agrupa premios iguales por ronda aunque no lleguen seguidos', () => {
    const grupos = gruposDePremios({
      rounds: [
        {
          id: 'r1',
          number: 1,
          prizes: [
            premio('a', 'Bono', 'RD$10,000.00', true),
            premio('b', 'Bono', 'RD$10,000.00'),
            premio('c', 'TV', null),
            premio('d', 'Bono', 'RD$10,000.00'),
          ],
        },
      ],
    } as never)
    expect(grupos.map((g) => [g.nombre, g.premios.length])).toEqual([
      ['Bono', 3],
      ['TV', 1],
    ])
    expect(pendientes(grupos[0]).map((p) => p.id)).toEqual(['b', 'd'])
  })

  it('muestra el número relleno', () => {
    expect(
      numeroVisible({ winnerEmployeeCode: '29370', winnerTicketNumber: '482-917' }, 'empleado'),
    ).toBe('00029370')
    expect(
      numeroVisible({ winnerEmployeeCode: null, winnerTicketNumber: '482-917' }, 'boleto'),
    ).toBe('00482917')
    expect(numeroVisible({}, 'boleto')).toBe('--------')
    // El ID del empleado con letras o guiones se muestra completo.
    expect(numeroVisible({ winnerEmployeeCode: 'emp-0124' }, 'empleado')).toBe('EMP-0124')
    expect(numeroVisible({ winnerEmployeeCode: '2417a' }, 'empleado')).toBe('0002417A')
    expect(numeroVisible({ winnerEmployeeCode: '001-1234567-8' }, 'empleado')).toBe('001-1234567-8')
  })

  it('baraja un lote sin perder ni repetir filas', () => {
    const filas = Array.from({ length: 10 }, (_, i) => i)
    const barajadas = barajar(filas)
    expect([...barajadas].sort((a, b) => a - b)).toEqual(filas)
    expect(filas).toEqual(Array.from({ length: 10 }, (_, i) => i))
  })
})

describe('nombre de la ronda', () => {
  it('usa el nombre propio y descarta el de siempre', () => {
    expect(nombrePropioDeRonda('Ronda final')).toBe('Ronda final')
    expect(nombrePropioDeRonda(' Gran premio ')).toBe('Gran premio')
    expect(nombrePropioDeRonda('Ronda 3')).toBeNull()
    expect(nombrePropioDeRonda('RONDA No. 12')).toBeNull()
    expect(nombrePropioDeRonda('')).toBeNull()
    expect(etiquetaDeRonda(2, null)).toBe('Ronda 2')
    expect(etiquetaDeRonda(4, 'Ronda final')).toBe('Ronda final')
  })
})
