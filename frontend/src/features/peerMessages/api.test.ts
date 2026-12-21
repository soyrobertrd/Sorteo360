import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import { config } from '@/lib/config'
import {
  PEER_MESSAGE_ERROR_CODES,
  peerMessageErrorLabel,
  peerMessagesApi,
  resetPeerMessagesMockStore,
} from './api'

describe('peerMessagesApi (modo mock)', () => {
  beforeEach(() => {
    config.apiMode = 'mock'
    resetPeerMessagesMockStore()
  })

  it('busca compañeros solo con 3+ caracteres y sin exponer PII', async () => {
    expect(await peerMessagesApi.searchPeers('demo-event', 'QR-1', 'an')).toEqual([])

    const res = await peerMessagesApi.searchPeers('demo-event', 'QR-1', 'ana')
    expect(res.length).toBeGreaterThan(0)
    expect(res[0]).toHaveProperty('id')
    expect(res[0]).toHaveProperty('fullName')
    expect(res[0]).not.toHaveProperty('email')
    expect(res[0]).not.toHaveProperty('phone')
  })

  it('un mensaje privado reportado llega a la cola de reportados con su remitente', async () => {
    const sent = await peerMessagesApi.sendMessage('demo-event', 'QR-SENDER', {
      recipientParticipantId: 'p-1',
      body: 'Mensaje privado',
      visibility: 'private',
      isAnonymous: true,
    })

    await peerMessagesApi.reportMessage('demo-event', 'QR-1', sent.id)
    const reported = await peerMessagesApi.listModerationMessages('demo-event', {
      status: 'reported',
    })
    expect(reported.items.map((m) => m.id)).toContain(sent.id)

    await peerMessagesApi.moderateMessage('demo-event', sent.id, 'approve')
    const after = await peerMessagesApi.listModerationMessages('demo-event', { status: 'reported' })
    expect(after.items.map((m) => m.id)).not.toContain(sent.id)
  })

  it('aplica reglas de moderación según visibilityMode y permite aprobar/fijar', async () => {
    const sent = await peerMessagesApi.sendMessage('demo-event', 'QR-SENDER', {
      recipientParticipantId: 'p-1',
      body: '¡Excelente año equipo!',
      visibility: 'public',
      isAnonymous: false,
    })
    expect(sent.status).toBe('pending')

    // No aparece en el muro público hasta ser aprobado
    const wallBefore = await peerMessagesApi.getProjectorWall('demo-event')
    expect(wallBefore.some((m) => m.id === sent.id)).toBe(false)

    // Aprobar y fijar
    await peerMessagesApi.moderateMessage('demo-event', sent.id, 'approve')
    await peerMessagesApi.moderateMessage('demo-event', sent.id, 'pin')

    const wallAfter = await peerMessagesApi.getProjectorWall('demo-event')
    const found = wallAfter.find((m) => m.id === sent.id)
    expect(found).toBeDefined()
    expect(found?.pinned).toBe(true)
  })

  it('bloquea envíos públicos en private_only y respeta límite por remitente', async () => {
    await peerMessagesApi.updateConfig('ev-priv', {
      enabled: true,
      visibilityMode: 'private_only',
      allowAnonymous: false,
      maxMessagesPerSender: 2,
      cooldownSeconds: 0,
      maxLength: 280,
    })

    await expect(
      peerMessagesApi.sendMessage('ev-priv', 'QR-1', {
        recipientParticipantId: 'p-1',
        body: 'Hola muro',
        visibility: 'public',
        isAnonymous: false,
      }),
    ).rejects.toMatchObject({
      status: 409,
      code: PEER_MESSAGE_ERROR_CODES.PUBLIC_DISABLED,
    })

    await expect(
      peerMessagesApi.sendMessage('ev-priv', 'QR-1', {
        recipientParticipantId: 'p-1',
        body: 'Hola secreto',
        visibility: 'private',
        isAnonymous: true,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: PEER_MESSAGE_ERROR_CODES.ANONYMOUS_DISABLED,
    })

    const m1 = await peerMessagesApi.sendMessage('ev-priv', 'QR-1', {
      recipientParticipantId: 'p-1',
      body: 'Primero',
      visibility: 'private',
      isAnonymous: false,
    })
    expect(m1.status).toBe('approved')

    await peerMessagesApi.sendMessage('ev-priv', 'QR-1', {
      recipientParticipantId: 'p-2',
      body: 'Segundo',
      visibility: 'private',
      isAnonymous: false,
    })

    await expect(
      peerMessagesApi.sendMessage('ev-priv', 'QR-1', {
        recipientParticipantId: 'p-3',
        body: 'Tercero excede',
        visibility: 'private',
        isAnonymous: false,
      }),
    ).rejects.toMatchObject({
      status: 429,
      code: PEER_MESSAGE_ERROR_CODES.LIMIT_REACHED,
    })
  })

  it('rechaza operaciones cuando el módulo está apagado', async () => {
    await peerMessagesApi.updateConfig('ev-off', {
      enabled: false,
      visibilityMode: 'moderated_wall',
      allowAnonymous: true,
      maxMessagesPerSender: 5,
      cooldownSeconds: 30,
      maxLength: 280,
    })

    await expect(peerMessagesApi.getInbox('ev-off', 'QR-1')).rejects.toMatchObject({
      status: 409,
      code: PEER_MESSAGE_ERROR_CODES.DISABLED,
    })
  })
})

describe('peerMessagesApi (modo http)', () => {
  const originalMode = config.apiMode

  afterEach(() => {
    config.apiMode = originalMode
    vi.restoreAllMocks()
  })

  it('envía X-Participant-Code en rutas públicas y traduce PEER_MESSAGE_COOLDOWN', async () => {
    config.apiMode = 'http'
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: PEER_MESSAGE_ERROR_CODES.COOLDOWN,
          retryAfterSeconds: 25,
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      peerMessagesApi.sendMessage('ev-1', 'PASE-999', {
        recipientParticipantId: 'p-1',
        body: 'Hola',
        visibility: 'public',
        isAnonymous: false,
      }),
    ).rejects.toMatchObject({
      status: 429,
      code: PEER_MESSAGE_ERROR_CODES.COOLDOWN,
      message: 'Espera 25 segundos antes de enviar otro mensaje.',
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toContain('/v1/public/events/ev-1/peer-messages')
    expect((init.headers as Record<string, string>)['X-Participant-Code']).toBe('PASE-999')
  })

  it('traduce códigos máquina conocidos a mensajes en español', () => {
    expect(peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.SELF_NOT_ALLOWED)).toContain('ti mismo')
    expect(peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.RECIPIENT_NOT_FOUND)).toContain('padrón')
    expect(peerMessageErrorLabel('UNKNOWN_CODE')).toBeUndefined()
    expect(new ApiError('x', 400)).toBeInstanceOf(Error)
  })
})
