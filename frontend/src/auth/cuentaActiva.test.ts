import { beforeEach, describe, expect, it, vi } from 'vitest'
import { entrarEnCuenta, leerCuentaActiva, salirDeCuenta } from './cuentaActiva'

describe('cuentaActiva', () => {
  beforeEach(() => {
    const datos = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => datos.set(k, v),
      removeItem: (k: string) => datos.delete(k),
    })
    vi.stubGlobal('window', { dispatchEvent: () => true })
  })

  it('guarda la cuenta al entrar y la olvida al salir', () => {
    expect(leerCuentaActiva()).toBeNull()
    entrarEnCuenta({ id: 'acc-1', name: 'Cliente Uno' })
    expect(leerCuentaActiva()).toEqual({ id: 'acc-1', name: 'Cliente Uno' })
    salirDeCuenta()
    expect(leerCuentaActiva()).toBeNull()
  })

  it('ignora un valor guardado que no es una cuenta', () => {
    localStorage.setItem('sorteo360.cuentaActiva', '{"id":3}')
    expect(leerCuentaActiva()).toBeNull()
    localStorage.setItem('sorteo360.cuentaActiva', 'no es json')
    expect(leerCuentaActiva()).toBeNull()
  })
})
