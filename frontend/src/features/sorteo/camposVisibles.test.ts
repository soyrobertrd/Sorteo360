import { describe, expect, it } from 'vitest'
import {
  CAMPOS_VISIBLES_POR_DEFECTO,
  camposDe,
  participanteVisible,
  detalleVisible,
  ganadorVisible,
  identificadorVisible,
  nombreVisible,
  ultimosCuatro,
} from './camposVisibles'

const ana = {
  winnerName: 'Ana María Pérez Gómez',
  winnerFirstName: 'Ana María',
  winnerLastName: 'Pérez Gómez',
  winnerCompany: 'Finanzas',
  winnerTicketNumber: '482-917',
  winnerEmployeeCode: 'BR-0029370',
  winnerDepartment: 'Tesorería',
  winnerLocation: 'Santiago',
}

describe('camposVisibles', () => {
  it('arma el nombre según el modo', () => {
    expect(nombreVisible(ana, 'full_name')).toBe('Ana María Pérez Gómez')
    expect(nombreVisible(ana, 'first_and_last')).toBe('Ana Pérez')
    expect(nombreVisible(ana, 'first_name')).toBe('Ana María')
  })

  it('sin nombre y apellido separados cae al nombre completo', () => {
    const luis = { ...ana, winnerName: 'Luis Gómez', winnerFirstName: null, winnerLastName: null }
    expect(nombreVisible(luis, 'first_and_last')).toBe('Luis Gómez')
    expect(nombreVisible(luis, 'first_name')).toBe('Luis Gómez')
  })

  it('el identificador y el detalle vacíos no se muestran', () => {
    expect(identificadorVisible(ana, 'employee_code')).toBe('BR-0029370')
    expect(identificadorVisible(ana, 'none')).toBeNull()
    expect(identificadorVisible({ ...ana, winnerTicketNumber: '  ' }, 'ticket_number')).toBeNull()
    expect(detalleVisible(ana, 'location')).toBe('Santiago')
    // Sin ubicación cae al departamento, para no dejar la línea en blanco.
    expect(detalleVisible({ ...ana, winnerLocation: null }, 'location')).toBe('Tesorería')
    expect(detalleVisible({ ...ana, winnerDepartment: null }, 'department')).toBe('Finanzas')
    expect(detalleVisible(ana, 'none')).toBeNull()
  })

  it('sin campos guardados usa nombre completo, boleto y ubicación', () => {
    expect(camposDe({})).toEqual(CAMPOS_VISIBLES_POR_DEFECTO)
    expect(ganadorVisible(ana, camposDe(undefined))).toEqual({
      nombre: 'Ana María Pérez Gómez',
      identificador: '482-917',
      detalle: 'Santiago',
    })
  })
})

describe('participanteVisible', () => {
  const p = {
    attendeeId: 'a1',
    displayName: 'María Altagracia Rodríguez Peña',
    company: null,
    firstName: 'María Altagracia',
    lastName: 'Rodríguez Peña',
  }

  it('aplica el modo de nombre al bombo que pasa por la ruleta', () => {
    expect(participanteVisible(p, 'first_and_last').displayName).toBe('María Rodríguez')
    expect(participanteVisible(p, 'first_name').displayName).toBe('María Altagracia')
    expect(participanteVisible(p, 'full_name')).toBe(p)
  })

  it('sin nombre y apellido separados deja el nombre completo', () => {
    const solo = { attendeeId: 'a2', displayName: 'Pedro Pérez', company: null }
    expect(participanteVisible(solo, 'first_and_last').displayName).toBe('Pedro Pérez')
  })
})

describe('últimos 4 del ID', () => {
  it('quita guiones y deja solo los cuatro últimos', () => {
    expect(ultimosCuatro('001-1234567-8')).toBe('••••5678')
    expect(ultimosCuatro('A12')).toBe('A12')
    expect(ultimosCuatro('  ')).toBeNull()
    expect(
      identificadorVisible(
        {
          winnerName: 'Ana',
          winnerCompany: null,
          winnerTicketNumber: null,
          winnerEmployeeCode: '00112345678',
          winnerDepartment: null,
          winnerLocation: null,
          winnerFirstName: null,
          winnerLastName: null,
        },
        'employee_code_last4',
      ),
    ).toBe('••••5678')
  })
})
