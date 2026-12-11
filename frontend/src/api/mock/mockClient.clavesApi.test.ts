import { describe, expect, it } from 'vitest'
import { MockApiClient } from './mockClient'

describe('MockApiClient, claves de API', () => {
  it('muestra la clave una sola vez y revocarla la deja marcada', async () => {
    const api = new MockApiClient()
    const creada = await api.createApiKey({ name: ' POS ' })
    expect(creada.key).toContain(creada.apiKey.prefix)

    await api.revokeApiKey(creada.apiKey.id)
    const [guardada] = await api.listApiKeys()
    expect(guardada?.name).toBe('POS')
    expect(guardada?.revokedAt).not.toBeNull()
    expect(JSON.stringify(guardada)).not.toContain(creada.signingSecret)
  })
})
