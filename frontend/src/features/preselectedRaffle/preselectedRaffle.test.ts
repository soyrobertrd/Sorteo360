import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_PHOTO_SIZE_BYTES,
  preselectedWinnersStore,
  sortWinnersByOrder,
  validatePhotoFile,
  validateSafePhotoUrl,
} from './storage'
import type { PreselectedWinner } from './types'

describe('validatePhotoFile', () => {
  it('acepta JPEG, PNG y WebP dentro del límite de 2 MB', () => {
    expect(validatePhotoFile({ type: 'image/jpeg', size: 1024, name: 'a.jpg' })).toEqual({
      valid: true,
    })
    expect(validatePhotoFile({ type: 'image/png', size: 2048, name: 'b.png' })).toEqual({
      valid: true,
    })
    expect(
      validatePhotoFile({ type: 'image/webp', size: MAX_PHOTO_SIZE_BYTES, name: 'c.webp' }),
    ).toEqual({ valid: true })
  })

  it('rechaza archivos SVG por MIME o extensión', () => {
    expect(validatePhotoFile({ type: 'image/svg+xml', size: 512, name: 'icon.svg' }).valid).toBe(
      false,
    )
    expect(validatePhotoFile({ type: 'image/png', size: 512, name: 'trampa.svg' }).valid).toBe(
      false,
    )
  })

  it('rechaza no-imágenes, archivos vacíos y mayores a 2 MB', () => {
    expect(validatePhotoFile({ type: 'application/pdf', size: 1000, name: 'doc.pdf' }).valid).toBe(
      false,
    )
    expect(validatePhotoFile({ type: 'image/jpeg', size: 0, name: 'vacio.jpg' }).valid).toBe(false)
    expect(
      validatePhotoFile({
        type: 'image/jpeg',
        size: MAX_PHOTO_SIZE_BYTES + 1,
        name: 'grande.jpg',
      }).valid,
    ).toBe(false)
  })
})

describe('validateSafePhotoUrl', () => {
  it('permite URLs https:// y data URLs de imagen raster válida', () => {
    expect(validateSafePhotoUrl('https://cdn.ejemplo.com/foto.jpg')).toEqual({ valid: true })
    expect(validateSafePhotoUrl('data:image/png;base64,iVBORw0KGgo=')).toEqual({ valid: true })
    expect(validateSafePhotoUrl('')).toEqual({ valid: true })
  })

  it('rechaza http://, javascript: y SVG en data URL', () => {
    expect(validateSafePhotoUrl('http://inseguro.com/foto.jpg').valid).toBe(false)
    expect(validateSafePhotoUrl('javascript:alert(1)').valid).toBe(false)
    expect(validateSafePhotoUrl('data:image/svg+xml;base64,PHN2Zz4=').valid).toBe(false)
  })
})

describe('preselectedWinnersStore', () => {
  const eventId = 'evt-test-preselected'

  beforeEach(() => {
    preselectedWinnersStore.clear(eventId)
  })

  it('permite crear, listar, actualizar y eliminar ganadores', () => {
    const first = preselectedWinnersStore.create(eventId, {
      name: 'Ana Gómez',
      prize: 'Premio Oro',
      company: 'Operaciones',
      photoUrl: 'https://cdn.ejemplo.com/ana.jpg',
    })
    const second = preselectedWinnersStore.create(eventId, {
      name: 'Luis Díaz',
      prize: 'Premio Plata',
    })

    expect(preselectedWinnersStore.list(eventId).map((w) => w.id)).toEqual([first.id, second.id])

    const updated = preselectedWinnersStore.update(eventId, first.id, {
      prize: 'Premio Platino',
      message: 'Excelente año',
    })
    expect(updated?.prize).toBe('Premio Platino')
    expect(updated?.message).toBe('Excelente año')

    expect(preselectedWinnersStore.remove(eventId, first.id)).toBe(true)
    expect(preselectedWinnersStore.remove(eventId, 'no-existe')).toBe(false)
    expect(preselectedWinnersStore.list(eventId)).toHaveLength(1)
    expect(preselectedWinnersStore.list(eventId)[0].displayOrder).toBe(0)
  })

  it('reordena y mueve ganadores manteniendo displayOrder secuencial', () => {
    const a = preselectedWinnersStore.create(eventId, { name: 'A', prize: 'P1' })
    const b = preselectedWinnersStore.create(eventId, { name: 'B', prize: 'P2' })
    const c = preselectedWinnersStore.create(eventId, { name: 'C', prize: 'P3' })

    const movedUp = preselectedWinnersStore.move(eventId, c.id, 'up')
    expect(movedUp.map((w) => w.name)).toEqual(['A', 'C', 'B'])
    expect(movedUp.map((w) => w.displayOrder)).toEqual([0, 1, 2])

    const reordered = preselectedWinnersStore.reorder(eventId, [b.id, a.id, c.id])
    expect(reordered.map((w) => w.name)).toEqual(['B', 'A', 'C'])
  })

  it('sortWinnersByOrder ordena correctamente por displayOrder y createdAt', () => {
    const items: PreselectedWinner[] = [
      {
        id: '2',
        eventId,
        name: 'Segundo',
        prize: 'P2',
        displayOrder: 2,
        createdAt: '2026-01-01T10:00:00Z',
        updatedAt: '2026-01-01T10:00:00Z',
      },
      {
        id: '1b',
        eventId,
        name: 'Uno B',
        prize: 'P1b',
        displayOrder: 1,
        createdAt: '2026-01-01T09:05:00Z',
        updatedAt: '2026-01-01T09:05:00Z',
      },
      {
        id: '1a',
        eventId,
        name: 'Uno A',
        prize: 'P1a',
        displayOrder: 1,
        createdAt: '2026-01-01T09:00:00Z',
        updatedAt: '2026-01-01T09:00:00Z',
      },
    ]

    expect(sortWinnersByOrder(items).map((w) => w.id)).toEqual(['1a', '1b', '2'])
  })
})
