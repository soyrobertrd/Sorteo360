// Los medios que los buscadores y la IA leen (SEO multimodal). Sin imports: seoPlugin.ts los usa
// para og:image, el sitemap de imágenes y de video, y llms.txt. Se generan con `scripts/generar-medios.mjs`.

export const OG_IMAGE = {
  src: '/media/sorteo360-og-1200x630.png',
  ancho: 1200,
  alto: 630,
  alt: 'Sorteo360: sorteo en vivo en pantalla grande con la ruleta y el nombre del ganador',
}

export const VIDEO = {
  src: '/media/sorteo360-sorteo-en-vivo.webm',
  poster: '/media/sorteo360-sorteo-en-vivo-poster.png',
  nombre: 'Así se hace un sorteo con Sorteo360',
  descripcion:
    'Recorrido de 11 segundos por el sorteo gratis de Sorteo360: se escriben los participantes y los premios, se sortea y aparecen los ganadores uno a uno.',
  /** Duración ISO 8601; se mide con ffmpeg al regenerar el video. */
  duracion: 'PT11S',
  subido: '2026-12-09',
}
