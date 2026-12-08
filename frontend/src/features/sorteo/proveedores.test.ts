import { describe, expect, it } from 'vitest'
import type { VendorAccessEntry } from '@/api/types'
import {
  esCredencialDeProveedor,
  estadoDocumento,
  fechaCorta,
  filasDeHoja,
  horasTrabajadas,
  horasYMinutos,
} from './proveedores'

const acceso = (
  staffId: string,
  direction: 'in' | 'out',
  at: string,
  result: VendorAccessEntry['result'] = 'allowed',
): VendorAccessEntry => ({
  id: `${staffId}-${at}`,
  staffId,
  staffName: staffId === 'a' ? 'Ana' : 'Beto',
  vendorId: 'v',
  vendorName: 'Banquetes',
  doorName: null,
  direction,
  at,
  byName: null,
  result,
  note: null,
})

describe('proveedores', () => {
  it('reconoce la credencial V- sin confundirla con un ID', () => {
    expect(esCredencialDeProveedor('V-ABCDEFGHJK')).toBe(true)
    expect(esCredencialDeProveedor(' v-abcdefghjk ')).toBe(true)
    expect(esCredencialDeProveedor('001-1234567-8')).toBe(false)
    expect(esCredencialDeProveedor('V-12')).toBe(false)
  })

  it('lee la hoja con Cédula por ID y salta filas vacías', () => {
    expect(
      filasDeHoja([
        { Nombre: 'Ana Pérez', Cédula: '001-1', Cargo: 'Mesera' },
        { Nombre: '', ID: '' },
        { 'nombre completo': 'Luis', id: 7, Placa: 'A123' },
      ]),
    ).toEqual([
      { fullName: 'Ana Pérez', idNumber: '001-1', position: 'Mesera', phone: null, plate: null },
      { fullName: 'Luis', idNumber: '7', position: null, phone: null, plate: 'A123' },
    ])
  })

  it('suma las horas de cada entrada con su salida y no cuenta a quien sigue adentro', () => {
    const horas = horasTrabajadas([
      acceso('a', 'out', '2026-12-20T12:30:00Z'),
      acceso('a', 'in', '2026-12-20T08:00:00Z'),
      acceso('a', 'in', '2026-12-20T13:00:00Z', 'denied_window'),
      acceso('a', 'in', '2026-12-20T14:00:00Z', 'override'),
      acceso('a', 'out', '2026-12-20T15:15:00Z'),
      acceso('b', 'in', '2026-12-20T09:00:00Z'),
    ])
    expect(horas).toEqual([
      { vendorName: 'Banquetes', staffName: 'Ana', minutos: 345, adentro: false },
      { vendorName: 'Banquetes', staffName: 'Beto', minutos: 0, adentro: true },
    ])
    expect(horasYMinutos(345)).toBe('5 h 45 min')
  })

  it('da por vencido un documento desde el día después de su fecha', () => {
    const hoy = new Date(2026, 11, 20, 23, 30)
    expect(estadoDocumento('2026-12-20', hoy)).toBe('vigente')
    expect(estadoDocumento('2026-12-19', hoy)).toBe('vencido')
    expect(estadoDocumento(null, hoy)).toBe('sin_vencimiento')
    expect(fechaCorta('2026-12-05')).toBe('05/12/2026')
  })
})
