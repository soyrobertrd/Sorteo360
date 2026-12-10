import { describe, expect, it } from 'vitest'
import { nombresDeArchivo } from './nombresDeArchivo'

const bytes = (texto: string) => new TextEncoder().encode(texto).buffer as ArrayBuffer

describe('nombresDeArchivo', () => {
  it('toma la primera columna del CSV, con o sin comillas', () => {
    expect(nombresDeArchivo(bytes('﻿Ana;1\r\n"Gómez, Luis",2\r\n\r\n'), 'a.CSV')).toBe(
      'Ana\nGómez, Luis',
    )
  })

  it('respeta la línea entera del TXT y entiende ANSI', () => {
    const ansi = new Uint8Array([0x4a, 0x6f, 0x73, 0xe9, 0x2c, 0x20, 0x4e]).buffer
    expect(nombresDeArchivo(ansi, 'a.txt')).toBe('José, N')
  })
})
