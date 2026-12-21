import { describe, it, expect } from 'vitest'
import { MockApiClient } from '@/api/mock/mockClient'

describe('Door BE-FE contracts & mockClient', () => {
  it('createDoor envía allowedTypes (no allowedAttendeeTypes) y batchCheckIn deduplica idempotencyKey', async () => {
    const mockClient = new MockApiClient()
    const eventos = await mockClient.listEventos({ page: 1, pageSize: 10 })
    const eventId = eventos.items[0].id
    const door = await mockClient.createDoor(eventId, 'VIP', null, 'participants', {
      capacity: 50,
      allowedTypes: ['vip'],
    })
    expect(door.allowedTypes).toEqual(['vip'])

    const item = {
      idempotencyKey: 'idem-1',
      code: 'QR-1',
      doorId: door.id,
      action: 'in' as const,
      actionAt: new Date().toISOString(),
      method: 'qr' as const,
    }
    const r1 = await mockClient.batchCheckIn(eventId, { items: [item] })
    const r2 = await mockClient.batchCheckIn(eventId, { items: [item] })
    expect(r1.results[0].idempotencyKey).toBe('idem-1')
    expect(r2.results[0].status).toBe('duplicate')
  })
})
