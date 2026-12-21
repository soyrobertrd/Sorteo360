import { describe, it, expect } from 'vitest'
import { peerMessagesApi } from '@/features/peerMessages/api'

describe('peerMessagesApi mock parity', () => {
  it('sendMessage valida SELF_NOT_ALLOWED cuando el destinatario es el propio remitente', async () => {
    await expect(
      peerMessagesApi.sendMessage('ev-1', 'peer-1', {
        recipientParticipantId: 'peer-1',
        body: 'hola',
        visibility: 'public',
        isAnonymous: false,
      }),
    ).rejects.toMatchObject({ code: 'PEER_MESSAGE_SELF_NOT_ALLOWED' })
  })
})
