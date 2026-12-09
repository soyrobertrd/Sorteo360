import type { Plugin } from 'vite'
import { PREGUNTAS } from './src/features/landing/preguntas'
import { PAGINAS_SORTEO, rutaSorteo } from './src/features/sorteos/sorteosData'
import { OG_IMAGE, VIDEO } from './src/lib/mediaSeo'

const NOMBRE = 'Sorteo360'
const RESUMEN =
  'Plataforma web para realizar sorteos en vivo en fiestas de empresa, congresos y ferias: lista de participantes, entrada con QR, sorteo en pantalla grande, entrega con firma y acta notarial en PDF.'
const FUNCIONES = [
  'Carga de participantes por Excel, CSV, API o webhook',
  'Entrada por la puerta con QR, código de barras o ID',
  'Sorteo en vivo en 10 formatos de pantalla (ruleta, bombo, tablero y más)',
  'Funciona dentro de la red local del salón sin internet',
  'Entrega del premio con firma, certificado por ganador y acta notarial en PDF',
]
const GRATIS =
  'Herramienta gratuita y sin registro: hasta 30 participantes y 20 premios, un sorteo cada 24 horas por conexión. El servidor sortea al azar.'

/**
 * Rutas con sesión, con token o de operación en sala: no tienen nada que indexar. Ojo: Disallow
 * compara por prefijo, así que `/sorteo` a secas taparía `/sorteos` y `/sorteo-gratis`, que sí se
 * indexan; por eso la consola privada va como `/sorteo$` y `/sorteo/`.
 */
const PRIVADAS = [
  '/app', '/sorteo$', '/sorteo/', '/eventos', '/convocatorias', '/admin', '/configuracion',
  '/scanner', '/puerta', '/proyector', '/control', '/pantalla-premio', '/credenciales',
  '/proveedores', '/activar', '/inscripcion', '/registro', '/publico/registro', '/publico/baja',
  '/publico/entrada', '/v1/',
] // prettier-ignore

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** Las páginas que se indexan: sitemap, llms.txt y <noscript> salen de esta sola lista. */
function paginas(signupEnabled: boolean): { path: string; nombre: string; descripcion: string }[] {
  return [
    { path: '/', nombre: 'Inicio', descripcion: RESUMEN },
    { path: '/sorteo-gratis', nombre: 'Sorteo gratis online', descripcion: GRATIS },
    {
      path: '/sorteos',
      nombre: 'Sorteos por tipo de evento y formato',
      descripcion:
        'Índice de guías para sortear en cada tipo de evento y elegir el formato en pantalla.',
    },
    ...PAGINAS_SORTEO.map((p) => ({
      path: rutaSorteo(p.slug),
      nombre: p.titulo,
      descripcion: p.descripcion,
    })),
    ...(signupEnabled
      ? [
          {
            path: '/crear-cuenta',
            nombre: 'Crear cuenta',
            descripcion: 'Alta de una cuenta de Sorteo360.',
          },
        ]
      : []),
    {
      path: '/terminos',
      nombre: 'Términos de uso',
      descripcion: 'Condiciones de uso de la plataforma.',
    },
    {
      path: '/privacidad',
      nombre: 'Política de privacidad',
      descripcion: 'Cómo se tratan los datos personales.',
    },
  ]
}

/** robots.txt, sitemap.xml y llms.txt. Sin `siteUrl` solo hay robots (sin la línea Sitemap). */
export function buildSeoFiles(
  siteUrl: string,
  signupEnabled: boolean,
  hoy = new Date().toISOString().slice(0, 10),
) {
  const url = (path: string) => siteUrl + path
  const files: Record<string, string> = {
    'robots.txt': [
      'User-agent: *',
      'Allow: /',
      ...PRIVADAS.map((p) => `Disallow: ${p}`),
      ...(siteUrl ? ['', `Sitemap: ${url('/sitemap.xml')}`] : []),
      '',
    ].join('\n'),
  }
  if (!siteUrl) return files
  const lista = paginas(signupEnabled)
  const medios = (path: string) =>
    path === '/'
      ? `<image:image><image:loc>${url(OG_IMAGE.src)}</image:loc><image:title>${escapar(OG_IMAGE.alt)}</image:title></image:image>` +
        `<video:video><video:thumbnail_loc>${url(VIDEO.poster)}</video:thumbnail_loc><video:title>${escapar(VIDEO.nombre)}</video:title><video:description>${escapar(VIDEO.descripcion)}</video:description><video:content_loc>${url(VIDEO.src)}</video:content_loc></video:video>`
      : ''
  files['sitemap.xml'] =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n` +
    lista
      .map(
        (p) => `  <url><loc>${url(p.path)}</loc><lastmod>${hoy}</lastmod>${medios(p.path)}</url>`,
      )
      .join('\n') +
    '\n</urlset>\n'
  const seccion = (titulo: string, items: typeof lista) => [
    `## ${titulo}`,
    ...items.map((p) => `- [${p.nombre}](${url(p.path)}): ${p.descripcion}`),
    '',
  ]
  const por = (grupo: 'tipo' | 'formato') =>
    lista.filter((p) =>
      PAGINAS_SORTEO.some((s) => s.grupo === grupo && rutaSorteo(s.slug) === p.path),
    )
  const resto = lista.filter((p) => !por('tipo').includes(p) && !por('formato').includes(p))
  files['llms.txt'] = [
    `# ${NOMBRE}`,
    '',
    `> ${RESUMEN}`,
    '',
    '## Qué hace',
    ...FUNCIONES.map((f) => `- ${f}`),
    '',
    ...seccion('Páginas principales', resto),
    ...seccion('Guías por tipo de evento', por('tipo')),
    ...seccion('Formatos de sorteo en pantalla', por('formato')),
    '## Medios',
    `- [${VIDEO.nombre}](${url(VIDEO.src)}): ${VIDEO.descripcion}`,
    `- [Imagen de presentación](${url(OG_IMAGE.src)}): ${OG_IMAGE.alt}`,
    '',
    '## Preguntas frecuentes',
    ...PREGUNTAS.flatMap(([q, a]) => ['', `### ${q}`, a]),
    '',
  ].join('\n')
  return files
}

/**
 * SEO que no puede depender de que el rastreador ejecute JavaScript: JSON-LD y texto base en el
 * HTML, y robots.txt, sitemap.xml y llms.txt (GEO/AIO) con la URL pública del sitio (`VITE_SITE_URL`).
 */
export function seoPlugin(siteUrl: string, signupEnabled: boolean): Plugin {
  const url = (path: string) => siteUrl + path
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': url('/#org'),
        name: NOMBRE,
        ...(siteUrl && {
          url: url('/'),
          logo: url('/Sorteo360-logos/PNG-transparente/sorteo360-icono-app-512px.png'),
        }),
      },
      {
        '@type': 'WebSite',
        '@id': url('/#web'),
        name: NOMBRE,
        inLanguage: 'es',
        publisher: { '@id': url('/#org') },
        ...(siteUrl && { url: url('/') }),
      },
      {
        '@type': 'SoftwareApplication',
        name: NOMBRE,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        inLanguage: 'es',
        description: RESUMEN,
        featureList: FUNCIONES,
        publisher: { '@id': url('/#org') },
      },
    ],
  }
  const enlaces = paginas(signupEnabled)
    .filter((p) => p.path !== '/')
    .map((p) => `<li><a href="${p.path}">${escapar(p.nombre)}</a>: ${escapar(p.descripcion)}</li>`)
    .join('')
  const noscript =
    `<h1>${NOMBRE}: sorteos en vivo para eventos</h1><p>${escapar(RESUMEN)}</p>` +
    `<ul>${FUNCIONES.map((f) => `<li>${escapar(f)}</li>`).join('')}</ul><ul>${enlaces}</ul>` +
    PREGUNTAS.map(([q, a]) => `<h2>${escapar(q)}</h2><p>${escapar(a)}</p>`).join('')
  const meta = (attrs: Record<string, string>) => ({
    tag: 'meta',
    attrs,
    injectTo: 'head' as const,
  })
  const files = buildSeoFiles(siteUrl, signupEnabled)

  return {
    name: 'sorteo360-seo',
    transformIndexHtml: () => [
      {
        tag: 'script',
        attrs: { type: 'application/ld+json' },
        children: JSON.stringify(ld),
        injectTo: 'head',
      },
      // Las imágenes sociales piden URL absoluta: sin dominio no hay forma de ponerlas.
      ...(siteUrl
        ? [
            meta({ property: 'og:image', content: url(OG_IMAGE.src) }),
            meta({ property: 'og:image:width', content: String(OG_IMAGE.ancho) }),
            meta({ property: 'og:image:height', content: String(OG_IMAGE.alto) }),
            meta({ property: 'og:image:alt', content: OG_IMAGE.alt }),
            meta({ name: 'twitter:card', content: 'summary_large_image' }),
            meta({ name: 'twitter:image', content: url(OG_IMAGE.src) }),
            meta({ name: 'twitter:image:alt', content: OG_IMAGE.alt }),
          ]
        : []),
      { tag: 'noscript', children: noscript, injectTo: 'body' },
    ],
    // En desarrollo los tres archivos también se sirven, para revisarlos sin construir.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = files[(req.url ?? '').split('?')[0].slice(1)]
        if (file === undefined) return next()
        res.setHeader(
          'Content-Type',
          req.url!.includes('.xml') ? 'application/xml' : 'text/plain; charset=utf-8',
        )
        res.end(file)
      })
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(files))
        this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
