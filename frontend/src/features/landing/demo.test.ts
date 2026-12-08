import { describe, expect, it } from 'vitest'
import { correoDeDemo } from './demo'

describe('correo de la demo', () => {
  it('lleva cada dato del formulario y marca lo que falta', () => {
    const cuerpo = correoDeDemo({
      nombre: 'Laura Núñez',
      empresa: 'Hotel del Mar',
      correo: 'laura@hoteldelmar.example',
      telefono: '',
      tipo: 'Congreso o convención',
      fecha: '2027-03-10',
      personas: '400',
      mensaje: 'Tres conferencias.',
    })
    expect(cuerpo).toContain('Empresa: Hotel del Mar')
    expect(cuerpo).toContain('Teléfono: —')
    expect(cuerpo).toContain('Personas: 400')
    expect(cuerpo.endsWith('Tres conferencias.')).toBe(true)
  })
})
