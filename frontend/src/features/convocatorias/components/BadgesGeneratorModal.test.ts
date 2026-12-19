import { describe, expect, it } from 'vitest'
import QRCode from 'qrcode'
import { dibujarQr } from './BadgesGeneratorModal'

describe('dibujarQr', () => {
  it('pinta un módulo por cada celda oscura del QR del código', () => {
    const rects: number[][] = []
    const doc = { setFillColor: () => doc, rect: (...a: number[]) => rects.push(a) } as never
    dibujarQr(doc, 'QR-ABC123', 0, 0, 38)

    const { size, data } = QRCode.create('QR-ABC123', { errorCorrectionLevel: 'M' }).modules
    expect(rects).toHaveLength(Array.from(data).filter(Boolean).length)
    expect(Math.max(...rects.map(([x, , w]) => x + w))).toBeCloseTo(38, 5)
    expect(size).toBeGreaterThan(20)
  })
})
