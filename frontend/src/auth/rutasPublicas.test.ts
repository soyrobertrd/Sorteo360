import { describe, expect, it } from 'vitest'
import { isAnonymousPath } from './rutasPublicas'

describe('rutas públicas', () => {
  it('abre sin login el landing, la inscripción y el portal del proveedor', () => {
    expect(isAnonymousPath('/')).toBe(true)
    expect(isAnonymousPath('/inscripcion/ev-1')).toBe(true)
    expect(isAnonymousPath('/proveedores/abc123')).toBe(true)
    expect(isAnonymousPath('/terminos')).toBe(true)
  })

  it('pide login en la consola, la puerta y las credenciales', () => {
    expect(isAnonymousPath('/app')).toBe(false)
    expect(isAnonymousPath('/puerta/ev-1')).toBe(false)
    expect(isAnonymousPath('/credenciales/ev-1/v-1')).toBe(false)
    expect(isAnonymousPath('/proveedores')).toBe(false)
  })
})
