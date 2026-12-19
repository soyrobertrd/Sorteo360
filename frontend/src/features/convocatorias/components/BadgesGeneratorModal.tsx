import { toast } from 'sonner'
import { getBrandPalette, hexToRgb } from '@/lib/branding'
import { useState } from 'react'
import { Download, QrCode } from 'lucide-react'
import jsPDF from 'jspdf'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { PARTICIPANT_TYPES, type Invitado, type ParticipantType } from '../mockParticipants'
import { dibujarQr } from './gafetes'

interface BadgesGeneratorModalProps {
  eventoNombre: string
  invitados: Invitado[]
  isOpen: boolean
  onClose: () => void
}

// Cada tipo de invitado toma un tono de la marca, en el orden de `PARTICIPANT_TYPES`.

function colorDelTipo(tipo: string): [number, number, number] {
  const paleta = getBrandPalette()
  const i = Math.max(0, PARTICIPANT_TYPES.indexOf(tipo as ParticipantType))
  return hexToRgb(paleta[i % paleta.length])
}

export function BadgesGeneratorModal({
  eventoNombre,
  invitados,
  isOpen,
  onClose,
}: BadgesGeneratorModalProps) {
  const [generandoPdf, setGenerandoPdf] = useState(false)
  // Generar PDF Masivo de Badges / Gafetes con QR (Formato Estándar A4 con múltiples badges por hoja o tamaño credencial)
  const handleDescargarBadgesPDF = () => {
    setGenerandoPdf(true)
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      })

      // Dimensiones de Badge: 85mm x 120mm (2 columnas x 2 filas por hoja A4)
      const badgeW = 88
      const badgeH = 125
      const marginX = 12
      const marginY = 15
      const gapX = 10
      const gapY = 12

      invitados.forEach((inv, index) => {
        const itemOnPage = index % 4
        if (index > 0 && itemOnPage === 0) {
          doc.addPage()
        }

        const col = itemOnPage % 2
        const row = Math.floor(itemOnPage / 2)
        const x = marginX + col * (badgeW + gapX)
        const y = marginY + row * (badgeH + gapY)

        const header = colorDelTipo(inv.tipo)

        // Borde exterior y fondo del gafete
        doc.setDrawColor(203, 213, 225) // slate-300
        doc.setFillColor(255, 255, 255)
        doc.roundedRect(x, y, badgeW, badgeH, 4, 4, 'FD')

        // Cabecera Institucional Marca Blanca
        doc.setFillColor(15, 23, 42) // slate-900
        doc.rect(x, y, badgeW, 20, 'F')

        doc.setTextColor(255, 255, 255)
        doc.setFontSize(8)
        doc.setFont('helvetica', 'bold')
        doc.text('ACREDITACIÓN OFICIAL', x + badgeW / 2, y + 8, { align: 'center' })
        doc.setFontSize(6.5)
        doc.setFont('helvetica', 'normal')
        doc.text('CONTROL DE ACCESO & QR', x + badgeW / 2, y + 13, { align: 'center' })

        // Franja de Tipo de Participante
        doc.setFillColor(header[0], header[1], header[2])
        doc.rect(x, y + 20, badgeW, 8, 'F')
        doc.setTextColor(255, 255, 255)
        doc.setFontSize(8.5)
        doc.setFont('helvetica', 'bold')
        doc.text(inv.tipo.toUpperCase(), x + badgeW / 2, y + 25.5, { align: 'center' })

        // Nombre del Participante
        doc.setTextColor(15, 23, 42)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'bold')
        const splitNombre = doc.splitTextToSize(inv.nombre, badgeW - 10)
        doc.text(splitNombre, x + badgeW / 2, y + 37, { align: 'center' })

        // Empresa / Cargo
        doc.setTextColor(71, 85, 105)
        doc.setFontSize(8.5)
        doc.setFont('helvetica', 'normal')
        const splitEmpresa = doc.splitTextToSize(inv.empresa || 'Invitado Oficial', badgeW - 10)
        doc.text(splitEmpresa, x + badgeW / 2, y + 46, { align: 'center' })

        // Marco del Código QR
        const qrSize = 38
        const qrX = x + (badgeW - qrSize) / 2
        const qrY = y + 54

        doc.setFillColor(248, 250, 252) // slate-50
        doc.setDrawColor(226, 232, 240)
        doc.roundedRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 4, 2, 2, 'FD')

        // El QR que lee la puerta: el código del participante, como matriz real.
        dibujarQr(doc, inv.id, qrX, qrY, qrSize)

        // Código de Acceso / ID
        doc.setFontSize(7)
        doc.setFont('courier', 'bold')
        doc.setTextColor(100, 116, 139)
        doc.text(
          inv.boleto ? `BOLETO ${inv.boleto}` : `ID: ${inv.id.toUpperCase()}`,
          x + badgeW / 2,
          y + 101,
          { align: 'center' },
        )

        // Pie del Badge con Nombre del Evento
        doc.setFontSize(6.5)
        doc.setFont('helvetica', 'italic')
        doc.setTextColor(148, 163, 184)
        const splitEvento = doc.splitTextToSize(eventoNombre, badgeW - 8)
        doc.text(splitEvento, x + badgeW / 2, y + 109, { align: 'center' })

        // Línea punteada de corte
        doc.setDrawColor(226, 232, 240)
        doc.setLineDashPattern([2, 2], 0)
        doc.rect(x - 1, y - 1, badgeW + 2, badgeH + 2)
        doc.setLineDashPattern([], 0)
      })

      doc.save(`Gafetes_Acceso_${eventoNombre.replace(/\s+/g, '_')}.pdf`)
    } catch (err) {
      console.error('Error generando badges PDF:', err)
      toast.error('Ocurrió un error al compilar los gafetes en PDF.')
    } finally {
      setGenerandoPdf(false)
    }
  }

  if (!isOpen) return null

  return (
    <Modal title="Gafetes con QR" onClose={onClose} wide>
      <div className="space-y-5 text-xs">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Planchas listas para imprimir de <b>{eventoNombre}</b>, con el código QR que lee la
          puerta.
        </p>

        <div className="grid gap-6 sm:grid-cols-[1fr_240px]">
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                {invitados.length} {invitados.length === 1 ? 'gafete' : 'gafetes'}
              </h4>
              <p className="mt-1 text-slate-500 dark:text-slate-400">
                Un color por tipo de asistente; el color sale de la marca.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2">
              {PARTICIPANT_TYPES.map((tipo) => {
                const cantidad = invitados.filter((i) => i.tipo === tipo).length
                if (cantidad === 0) return null
                const [r, g, b] = colorDelTipo(tipo)
                return (
                  <li
                    key={tipo}
                    className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <span
                      aria-hidden
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: `rgb(${r} ${g} ${b})` }}
                    />
                    {tipo} · {cantidad}
                  </li>
                )
              })}
            </ul>
          </div>

          {/* Vista previa con el primer asistente */}
          <div className="rounded-2xl bg-slate-100 p-4 text-center dark:bg-slate-950">
            <span className="mb-3 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Vista previa
            </span>
            <div className="select-none rounded-2xl bg-white p-4 text-slate-900 shadow-xl">
              <span
                className="inline-block rounded-full px-3 py-0.5 text-[10px] font-bold text-white"
                style={{
                  backgroundColor: `rgb(${colorDelTipo(invitados[0]?.tipo ?? '').join(' ')})`,
                }}
              >
                {invitados[0]?.tipo || 'Invitado'}
              </span>
              <p className="mt-3 text-sm font-black">
                {invitados[0]?.nombre || 'Nombre del asistente'}
              </p>
              <p className="text-[11px] text-slate-500">{invitados[0]?.empresa || 'Empresa'}</p>
              <div className="mx-auto mt-3 flex h-20 w-20 items-center justify-center rounded-xl bg-slate-50">
                <QrCode className="h-14 w-14 text-slate-900" />
              </div>
              <p className="mt-2 font-mono text-[9px] text-slate-400">
                ID: {invitados[0]?.id || 'EVT-INV-001'}
              </p>
            </div>
          </div>
        </div>

        {/* Botones de Acción */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            onClick={handleDescargarBadgesPDF}
            disabled={generandoPdf || invitados.length === 0}
            className="flex-1 gap-1.5 rounded-xl py-2.5 font-bold"
          >
            <Download className="w-4 h-4" />
            <span>{generandoPdf ? 'Generando PDF...' : 'Descargar Plancha PDF de Gafetes'}</span>
          </Button>
        </div>
      </div>
    </Modal>
  )
}
