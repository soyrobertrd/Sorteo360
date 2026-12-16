import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpApiClient } from './http'

describe('HttpApiClient.openPrizeWheelScreenStream', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('stops retrying immediately on definitive 4xx responses (e.g. 403)', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 403 }))
    vi.stubGlobal('fetch', fetchMock)

    const client = new HttpApiClient()
    const close = client.openPrizeWheelScreenStream('wheel-1', vi.fn())

    await vi.advanceTimersByTimeAsync(10_000)
    close()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('clears the backoff timer immediately when closed during a transient 500 retry wait', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)

    const client = new HttpApiClient()
    const close = client.openPrizeWheelScreenStream('wheel-2', vi.fn())

    // Flush microtasks so the initial 500 response schedules the backoff setTimeout.
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
    expect(vi.getTimerCount()).toBe(1)

    close()
    expect(vi.getTimerCount()).toBe(0)
  })
})
