import { describe, expect, it } from 'vitest'
import QRCode from 'qrcode'
import { dibujarQr, tipoDeGafete } from './gafetes'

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

describe('tipoDeGafete', () => {
  it('reconoce el tipo de la carga sin importar mayúsculas y manda lo demás a invitado general', () => {
    expect(tipoDeGafete('vip')).toBe('VIP')
    expect(tipoDeGafete(' Prensa ')).toBe('Prensa')
    expect(tipoDeGafete('desconocido')).toBe('Invitado General')
    expect(tipoDeGafete(null)).toBe('Invitado General')
  })
})
