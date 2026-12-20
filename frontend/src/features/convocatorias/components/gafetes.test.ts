import { describe, expect, it } from 'vitest'
import QRCode from 'qrcode'
import {
  OPCIONES_INICIALES,
  dibujarGafete,
  dibujarQr,
  lineasCabecera,
  tipoDeGafete,
} from './gafetes'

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

describe('lineasCabecera', () => {
  const base = { ...OPCIONES_INICIALES, fecha: '5 dic', ubicacion: 'Hotel Dominicano' }
  it('junta fecha y lugar y omite lo que se apagó', () => {
    expect(lineasCabecera('Fiesta', base)).toEqual(['Fiesta', '5 dic · Hotel Dominicano'])
    expect(
      lineasCabecera('Fiesta', { ...base, mostrarEvento: false, mostrarUbicacion: false }),
    ).toEqual(['5 dic'])
    expect(lineasCabecera('Fiesta', { ...base, linea: 'Salón B' })).toHaveLength(3)
  })
})

describe('dibujarGafete', () => {
  // JPEG de 1×1 píxel: basta para comprobar que la portada entra en el PDF sin romperlo.
  const JPEG_1PX =
    'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
  it('arma una hoja con y sin portada', async () => {
    const { default: jsPDF } = await import('jspdf')
    const persona = {
      nombre: 'Ana Pérez',
      empresa: 'ACME',
      tipo: 'VIP',
      codigo: 'p-1',
      etiquetaId: 'ID: P-1',
    }
    for (const portada of [null, JPEG_1PX]) {
      const doc = new jsPDF({ unit: 'mm', format: 'a4' })
      dibujarGafete(
        doc,
        12,
        15,
        persona,
        'Fiesta',
        { ...OPCIONES_INICIALES, portada, fecha: '5 dic' },
        [0, 100, 90],
      )
      expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1000)
    }
  })
})
