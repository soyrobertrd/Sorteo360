import { describe, it, expect, vi, beforeEach } from 'vitest'
import { HttpApiClient } from '@/api/http'

describe('fetchWithSession header merging', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('preserva Idempotency-Key de init.headers junto con Content-Type', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ results: [] }), { status: 200 }))
    const client = new HttpApiClient()
    await client.batchCheckIn('ev-1', { items: [] }, 'batch-key-123')
    const [, init] = fetchSpy.mock.calls[0]
    const hdrs = new Headers(init?.headers)
    expect(hdrs.get('Idempotency-Key')).toBe('batch-key-123')
    expect(hdrs.get('Content-Type')).toBe('application/json')
  })
})
