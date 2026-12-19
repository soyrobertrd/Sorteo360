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
