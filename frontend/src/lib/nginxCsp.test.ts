import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// nginx no hereda `add_header` entre bloques: la política se repite en el servidor, en /assets/ y
// en /index.html. Esta prueba evita que una de las tres quede distinta o se pierda al editar.
const conf = readFileSync(new URL('../../nginx.conf', import.meta.url), 'utf8')
const politicas = (cabecera: string) =>
  [...conf.matchAll(new RegExp(`add_header ${cabecera} "([^"]+)"`, 'g'))].map((m) => m[1])

describe('nginx.conf: política de contenido', () => {
  it('la política va en bloqueo e igual en los 3 lugares', () => {
    const politica = politicas('Content-Security-Policy')
    expect(politica).toHaveLength(3)
    expect(new Set(politica).size).toBe(1)
    expect(politica[0]).toContain("script-src 'self' 'wasm-unsafe-eval'")
    expect(politica[0]).not.toMatch(/script-src[^;]*'unsafe-inline'/)
  })

  it('ya no queda ninguna política solo en reporte', () => {
    expect(conf).not.toContain('Content-Security-Policy-Report-Only')
  })

  it('el marco no se puede embeber', () => {
    for (const p of politicas('Content-Security-Policy'))
      expect(p).toContain("frame-ancestors 'none'")
  })
})
