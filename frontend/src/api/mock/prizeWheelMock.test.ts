import { describe, expect, it } from 'vitest'
import { PrizeWheelMockStore } from './prizeWheelMock'

describe('PrizeWheelMockStore', () => {
  it('con el evento se va su ruleta y no las de otros eventos', () => {
    const store = new PrizeWheelMockStore('evt-a', 'acc-1')
    expect(store.listByEvent('evt-a')).toHaveLength(1)
    store.deleteByEvent('evt-b')
    expect(store.listByEvent('evt-a')).toHaveLength(1)
    store.deleteByEvent('evt-a')
    expect(store.listByEvent('evt-a')).toHaveLength(0)
  })

  const wheelWith = (store: PrizeWheelMockStore, from: string | null, quotaNone: number) => {
    const w = store.create('evt-a', 'acc-1', {
      name: 'Prueba',
      participationMode: 'public_queue',
      maxAttemptsPerPerson: 1,
      quotaStrong: 1,
      quotaPromo: 0,
      quotaRetry: 0,
      quotaNone,
      termsText: '  Bases propias  ',
      segments: [
        { label: 'TV', category: 'strong', initialStock: 1, availableFrom: from },
        { label: 'Nada', category: 'none', initialStock: 0 },
      ],
    })
    store.setOpen(w.id, true)
    return w
  }
  const spin = (store: PrizeWheelMockStore, id: string) =>
    store.spin(id, crypto.randomUUID(), null, [])

  it('con la franja del premio fuerte cerrada no sale y su cupo queda para después', () => {
    const store = new PrizeWheelMockStore('evt-a', 'acc-1')
    const future = new Date(Date.now() + 3_600_000).toISOString()
    const w = wheelWith(store, future, 3)

    for (let i = 0; i < 5; i++) expect(spin(store, w.id).category).toBe('none')
    expect(store.getById(w.id).batchProgress.batchNumber).toBe(1)
  })

  it('sin franja, o con la franja abierta, el premio fuerte sale', () => {
    const store = new PrizeWheelMockStore('evt-a', 'acc-1')
    const past = new Date(Date.now() - 3_600_000).toISOString()
    expect(spin(store, wheelWith(store, past, 0).id).category).toBe('strong')
    expect(spin(store, wheelWith(store, null, 0).id).category).toBe('strong')
  })

  it('las bases se guardan recortadas y salen en la información pública', () => {
    const store = new PrizeWheelMockStore('evt-a', 'acc-1')
    const w = wheelWith(store, null, 1)
    expect(store.getById(w.id).termsText).toBe('Bases propias')
    expect(store.getPublicInfo(w.id, 'Evento').termsText).toBe('Bases propias')
  })
})
