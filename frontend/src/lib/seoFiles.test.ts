import { describe, expect, it } from 'vitest'
import { buildSeoFiles } from '../../seoPlugin'
import { HERRAMIENTAS_GRATIS, rutaGratis } from '@/features/sorteos/herramientasGratis'
import { PAGINAS_SORTEO } from '@/features/sorteos/sorteosData'

const SITIO = 'https://sorteo.example'

describe('robots, sitemap y llms', () => {
  const f = buildSeoFiles(SITIO, false, '2026-12-09')

  it('el sitemap y llms.txt traen la herramienta, el índice y cada página programática', () => {
    for (const path of [
      '/',
      ...HERRAMIENTAS_GRATIS.map(rutaGratis),
      '/sorteos',
      ...PAGINAS_SORTEO.map((p) => `/sorteos/${p.slug}`),
    ]) {
      expect(f['sitemap.xml']).toContain(`<loc>${SITIO}${path}</loc>`)
      expect(f['llms.txt']).toContain(`(${SITIO}${path})`)
    }
    expect(f['sitemap.xml']).not.toContain('/crear-cuenta')
  })

  it('robots.txt apunta al sitemap y no tapa las páginas públicas con la consola privada', () => {
    const reglas = f['robots.txt']
      .split('\n')
      .filter((l) => l.startsWith('Disallow: '))
      .map((l) => l.slice(10))
    // Disallow compara por prefijo: ninguna regla puede ser prefijo de una ruta pública.
    for (const path of [
      '/',
      '/sorteo-gratis',
      '/sorteo-gratis/amigo-secreto',
      '/sorteos',
      '/sorteos/congresos',
      '/terminos',
      '/privacidad',
    ])
      expect(reglas.filter((r) => path.startsWith(r.replace('$', '')) && !r.endsWith('$'))).toEqual(
        [],
      )
    expect(reglas).toContain('/app')
    expect(f['robots.txt']).toContain(`Sitemap: ${SITIO}/sitemap.xml`)
  })

  it('sin dominio solo hay robots, sin línea Sitemap', () => {
    const sin = buildSeoFiles('', false)
    expect(Object.keys(sin)).toEqual(['robots.txt'])
    expect(sin['robots.txt']).not.toContain('Sitemap')
  })
})
