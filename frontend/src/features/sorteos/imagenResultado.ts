import { getBrandColors } from '@/lib/branding'

export type FilaImagen = { etiqueta: string; valor: string }

/** El resultado como PNG con la marca, para compartirlo o descargarlo. */
export function imagenResultado(titulo: string, filas: FilaImagen[]): Promise<Blob | null> {
  const ancho = 1080
  const alto = Math.max(1080, 300 + filas.length * 130)
  const c = document.createElement('canvas')
  c.width = ancho
  c.height = alto
  const g = c.getContext('2d')
  if (!g) return Promise.resolve(null)
  const { primary, accent } = getBrandColors()
  g.fillStyle = primary
  g.fillRect(0, 0, ancho, alto)
  g.textAlign = 'center'
  g.fillStyle = '#fff'
  g.font = '900 64px system-ui, sans-serif'
  g.fillText(titulo, ancho / 2, 130, ancho - 120)
  g.fillStyle = accent
  g.fillRect(ancho / 2 - 60, 170, 120, 6)
  filas.forEach((f, i) => {
    const y = 270 + i * 130
    g.fillStyle = 'rgba(255,255,255,0.12)'
    g.fillRect(80, y - 60, ancho - 160, 110)
    g.fillStyle = accent
    g.font = '700 28px system-ui, sans-serif'
    g.fillText(f.etiqueta, ancho / 2, y - 20, ancho - 200)
    g.fillStyle = '#fff'
    g.font = '900 48px system-ui, sans-serif'
    g.fillText(f.valor, ancho / 2, y + 30, ancho - 200)
  })
  g.fillStyle = 'rgba(255,255,255,0.6)'
  g.font = '600 26px system-ui, sans-serif'
  g.fillText('Sorteado con Sorteo360', ancho / 2, alto - 40)
  return new Promise((r) => c.toBlob(r, 'image/png'))
}

/** Comparte la imagen si el dispositivo puede; si no, la descarga. */
export async function compartirImagen(
  blob: Blob,
  nombre: string,
  descargar: (b: Blob, n: string) => void,
) {
  const archivo = new File([blob], nombre, { type: 'image/png' })
  if (navigator.canShare?.({ files: [archivo] })) {
    // Cerrar la hoja de compartir rechaza la promesa: no es un error.
    await navigator.share({ files: [archivo] }).catch(() => {})
  } else descargar(blob, nombre)
}
