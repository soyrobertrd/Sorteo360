import type jsPDF from 'jspdf'
import QRCode from 'qrcode'
import { PARTICIPANT_TYPES, type ParticipantType } from '../mockParticipants'

/** El tipo que trae la carga (`vip`, `prensa`…) como uno de los conocidos; otro valor, o ninguno, es invitado general. */
export function tipoDeGafete(crudo: string | null | undefined): ParticipantType {
  const buscado = crudo?.trim().toLowerCase()
  return PARTICIPANT_TYPES.find((t) => t.toLowerCase() === buscado) ?? 'Invitado General'
}

/** Dibuja `value` como QR real (matriz de módulos) dentro de un cuadrado de `size` mm. */
export function dibujarQr(
  doc: Pick<jsPDF, 'setFillColor' | 'rect'>,
  value: string,
  x: number,
  y: number,
  size: number,
) {
  const modules = QRCode.create(value, { errorCorrectionLevel: 'M' }).modules
  const n = modules.size
  const cell = size / n
  doc.setFillColor(15, 23, 42)
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++)
      if (modules.get(row, col)) doc.rect(x + col * cell, y + row * cell, cell, cell, 'F')
}

/** Lo que el organizador decide poner en el gafete. */
export interface OpcionesGafete {
  mostrarEvento: boolean
  mostrarFecha: boolean
  mostrarUbicacion: boolean
  mostrarTipo: boolean
  mostrarEmpresa: boolean
  mostrarId: boolean
  fecha: string
  ubicacion: string
  /** Línea libre bajo el nombre del evento (p. ej. "Salón Bávaro"). */
  linea: string
  /** Portada ya recortada a la proporción de la cabecera (data URL JPEG), o null. */
  portada: string | null
}

export const OPCIONES_INICIALES: OpcionesGafete = {
  mostrarEvento: true,
  mostrarFecha: true,
  mostrarUbicacion: true,
  mostrarTipo: true,
  mostrarEmpresa: true,
  mostrarId: true,
  fecha: '',
  ubicacion: '',
  linea: '',
  portada: null,
}

export const GAFETE = { w: 88, h: 125, cabecera: 44 } as const

/** Las líneas de texto que van en la cabecera, en orden, según lo elegido. */
export function lineasCabecera(nombreEvento: string, o: OpcionesGafete): string[] {
  return [
    o.mostrarEvento ? nombreEvento : '',
    o.linea,
    [o.mostrarFecha ? o.fecha : '', o.mostrarUbicacion ? o.ubicacion : '']
      .filter((t) => t.trim())
      .join(' · '),
  ].filter((t) => t.trim())
}

/** Recorta la imagen para que llene `ancho`×`alto` sin deformarse (como `object-fit: cover`). */
export function recortarPortada(dataUrl: string, ancho: number, alto: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const px = 8 // píxeles por mm: ~200 dpi, suficiente para imprimir
      const c = document.createElement('canvas')
      c.width = ancho * px
      c.height = alto * px
      const ctx = c.getContext('2d')
      if (!ctx) return reject(new Error('Sin canvas'))
      const escala = Math.max(c.width / img.width, c.height / img.height)
      const w = img.width * escala
      const h = img.height * escala
      ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => reject(new Error('Imagen no válida'))
    img.src = dataUrl
  })
}

/** Dibuja un gafete de 88×125 mm con su esquina superior izquierda en (x, y). */
export function dibujarGafete(
  doc: jsPDF,
  x: number,
  y: number,
  p: { nombre: string; empresa: string; tipo: string; codigo: string; etiquetaId: string },
  nombreEvento: string,
  o: OpcionesGafete,
  colorTipo: [number, number, number],
) {
  const { w, h, cabecera } = GAFETE
  doc.setDrawColor(203, 213, 225)
  doc.setFillColor(255, 255, 255)
  doc.roundedRect(x, y, w, h, 4, 4, 'FD')

  // Cabecera: portada con velo oscuro para que el texto se lea, o color liso.
  doc.setFillColor(15, 23, 42)
  doc.rect(x, y, w, cabecera, 'F')
  if (o.portada) {
    doc.addImage(o.portada, 'JPEG', x, y, w, cabecera)
    doc.setGState(doc.GState({ opacity: 0.5 }))
    doc.setFillColor(15, 23, 42)
    doc.rect(x, y, w, cabecera, 'F')
    doc.setGState(doc.GState({ opacity: 1 }))
  }

  const lineas = lineasCabecera(nombreEvento, o)
  doc.setTextColor(255, 255, 255)
  let ty = y + cabecera / 2 - (lineas.length - 1) * 3.5
  lineas.forEach((t, i) => {
    doc.setFont('helvetica', i === 0 && o.mostrarEvento ? 'bold' : 'normal')
    doc.setFontSize(i === 0 && o.mostrarEvento ? 11 : 8)
    const partes = doc.splitTextToSize(t, w - 10) as string[]
    doc.text(partes.slice(0, 2), x + w / 2, ty, { align: 'center' })
    ty += partes.length > 1 ? 9 : 7
  })

  if (o.mostrarTipo) {
    doc.setFillColor(colorTipo[0], colorTipo[1], colorTipo[2])
    doc.rect(x, y + cabecera, w, 8, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(8.5)
    doc.setFont('helvetica', 'bold')
    doc.text(p.tipo.toUpperCase(), x + w / 2, y + cabecera + 5.5, { align: 'center' })
  }

  doc.setTextColor(15, 23, 42)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  const nombre = doc.splitTextToSize(p.nombre, w - 10) as string[]
  doc.text(nombre.slice(0, 2), x + w / 2, y + 62, { align: 'center' })

  if (o.mostrarEmpresa && p.empresa) {
    doc.setTextColor(71, 85, 105)
    doc.setFontSize(8.5)
    doc.setFont('helvetica', 'normal')
    doc.text((doc.splitTextToSize(p.empresa, w - 10) as string[]).slice(0, 1), x + w / 2, y + 71, {
      align: 'center',
    })
  }

  const qr = 34
  const qx = x + (w - qr) / 2
  const qy = y + 76
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.roundedRect(qx - 2, qy - 2, qr + 4, qr + 4, 2, 2, 'FD')
  dibujarQr(doc, p.codigo, qx, qy, qr)

  if (o.mostrarId) {
    doc.setFontSize(7)
    doc.setFont('courier', 'bold')
    doc.setTextColor(100, 116, 139)
    doc.text(p.etiquetaId, x + w / 2, y + 119, { align: 'center' })
  }
}
