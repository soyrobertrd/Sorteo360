import { describe, expect, it } from 'vitest'
import { conModulo, conTexto, disenoDePlantilla, moduloVisible, textoDePantalla } from '../diseno'
import { pantallaPropiaDe } from './registro'

describe('módulos de pantalla', () => {
  it('todo nace encendido y apagar uno no toca los demás', () => {
    const base = {}
    expect(moduloVisible(base, 'proyector', 'logo')).toBe(true)
    const apagado = conModulo(base, 'proyector', 'logo', false)
    expect(moduloVisible(apagado, 'proyector', 'logo')).toBe(false)
    expect(moduloVisible(apagado, 'proyector', 'cifras')).toBe(true)
    expect(moduloVisible(apagado, 'premio', 'logo')).toBe(true)
  })

  it('volver a encender lo quita de los ocultos', () => {
    const apagado = conModulo({}, 'premio', 'avance', false)
    const encendido = conModulo(apagado, 'premio', 'avance', true)
    expect(encendido.modulos?.premio?.ocultos).toEqual([])
  })

  it('el texto propio gana y vacío vuelve al de fábrica', () => {
    const propio = conTexto({}, 'proyector', 'espera', 'Ya casi')
    expect(textoDePantalla(propio, 'proyector', 'espera')).toBe('Ya casi')
    const vacio = conTexto(propio, 'proyector', 'espera', '  ')
    expect(textoDePantalla(vacio, 'proyector', 'espera')).toBe('El sorteo empieza en unos minutos')
  })
})

describe('plantilla de la empresa', () => {
  it('un sorteo nuevo no hereda la pantalla a la medida', () => {
    expect(disenoDePlantilla({ formato: 'roulette', pantallaPropia: 'minimalista' })).toEqual({
      formato: 'roulette',
    })
    expect(disenoDePlantilla(null)).toEqual({})
  })
})

describe('registro de pantallas a la medida', () => {
  it('resuelve las registradas y nada más', () => {
    expect(pantallaPropiaDe('minimalista')?.etiqueta).toBeTruthy()
    expect(pantallaPropiaDe('otra-empresa')).toBeUndefined()
    expect(pantallaPropiaDe('constructor')).toBeUndefined()
    expect(pantallaPropiaDe(null)).toBeUndefined()
  })
})
