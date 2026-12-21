import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// nginx no hereda `add_header` entre bloques: la política se repite en el servidor, en /assets/ y
// en /index.html. Esta prueba evita que una de las tres quede distinta o se pierda al editar.
const conf = readFileSync(new URL('../../nginx.conf', import.meta.url), 'utf8')
const politicas = (cabecera: string) =>
  [...conf.matchAll(new RegExp(`add_header ${cabecera} "([^"]+)"`, 'g'))].map((m) => m[1])

describe('nginx.conf: política de contenido', () => {
  it('la política de script va igual en los 3 lugares', () => {
    const reporte = politicas('Content-Security-Policy-Report-Only')
    expect(reporte).toHaveLength(3)
    expect(new Set(reporte).size).toBe(1)
    expect(reporte[0]).toContain("script-src 'self'")
  })

  it('el marco no se puede embeber', () => {
    const estricta = politicas('Content-Security-Policy')
    expect(estricta).toHaveLength(3)
    for (const p of estricta) expect(p).toContain("frame-ancestors 'none'")
  })
})
