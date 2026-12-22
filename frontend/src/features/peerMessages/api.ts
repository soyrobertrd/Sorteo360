import { ApiError } from '@/api/client'
import { request } from '@/api/http'
import { config } from '@/lib/config'

export type PeerMessageVisibilityMode = 'public_wall' | 'moderated_wall' | 'private_only'
export type PeerMessageVisibility = 'public' | 'private'
export type PeerMessageStatus = 'pending' | 'approved' | 'rejected'
export type ModerationDecision = 'approve' | 'reject' | 'pin' | 'unpin'

export type PeerMessageOptions = Pick<
  PeerMessagesConfig,
  'visibilityMode' | 'allowAnonymous' | 'maxLength'
> & { closed?: boolean }

export interface PeerRecipientOption {
  id: string
  fullName: string
  area?: string | null
}

export interface PeerMessagesConfig {
  eventId: string
  enabled: boolean
  visibilityMode: PeerMessageVisibilityMode
  allowAnonymous: boolean
  maxMessagesPerSender: number
  cooldownSeconds: number
  maxLength: number
  updatedAt?: string
}

export interface UpdatePeerMessagesConfigRequest {
  enabled: boolean
  visibilityMode: PeerMessageVisibilityMode
  allowAnonymous: boolean
  maxMessagesPerSender: number
  cooldownSeconds: number
  maxLength: number
}

export interface SendPeerMessageRequest {
  recipientParticipantId: string
  body: string
  visibility: PeerMessageVisibility
  isAnonymous: boolean
}

export interface SendPeerMessageResponse {
  id: string
  status: PeerMessageStatus
  visibility: PeerMessageVisibility
  createdAt: string
}

export interface PeerInboxMessage {
  id: string
  body: string
  senderName: string
  isAnonymous: boolean
  visibility: PeerMessageVisibility
  status: PeerMessageStatus
  pinned?: boolean
  createdAt: string
}

export interface PeerWallMessage {
  id: string
  body: string
  senderName: string
  recipientName: string
  recipientArea?: string | null
  isAnonymous: boolean
  pinned?: boolean
  createdAt: string
}

export interface PeerModerationMessage {
  id: string
  senderName: string
  recipientName: string
  recipientArea?: string | null
  body: string
  isAnonymous: boolean
  visibility: PeerMessageVisibility
  status: PeerMessageStatus
  pinned?: boolean
  createdAt: string
  moderatedAt?: string | null
}

export interface PagedPeerMessages {
  items: PeerModerationMessage[]
  total: number
  page: number
  pageSize: number
}

export const PEER_MESSAGE_ERROR_CODES = {
  DISABLED: 'PEER_MESSAGES_DISABLED',
  PUBLIC_DISABLED: 'PEER_MESSAGE_PUBLIC_DISABLED',
  SELF_NOT_ALLOWED: 'PEER_MESSAGE_SELF_NOT_ALLOWED',
  RECIPIENT_NOT_FOUND: 'PEER_MESSAGE_RECIPIENT_NOT_FOUND',
  LIMIT_REACHED: 'PEER_MESSAGE_LIMIT_REACHED',
  COOLDOWN: 'PEER_MESSAGE_COOLDOWN',
  ANONYMOUS_DISABLED: 'PEER_MESSAGE_ANONYMOUS_DISABLED',
  SENDER_BLOCKED: 'PEER_MESSAGE_SENDER_BLOCKED',
} as const

export function peerMessageErrorLabel(
  code?: string,
  extensions: Readonly<Record<string, unknown>> = {},
): string | undefined {
  switch (code) {
    case PEER_MESSAGE_ERROR_CODES.DISABLED:
      return 'Los mensajes entre compañeros no están habilitados para este evento.'
    case PEER_MESSAGE_ERROR_CODES.PUBLIC_DISABLED:
      return 'Este evento solo permite mensajes privados al pase del compañero.'
    case PEER_MESSAGE_ERROR_CODES.SELF_NOT_ALLOWED:
      return 'No puedes enviarte un mensaje a ti mismo.'
    case PEER_MESSAGE_ERROR_CODES.RECIPIENT_NOT_FOUND:
      return 'No encontramos a ese compañero en el padrón de este evento.'
    case PEER_MESSAGE_ERROR_CODES.LIMIT_REACHED:
      return 'Alcanzaste el límite máximo de mensajes permitidos para este evento.'
    case PEER_MESSAGE_ERROR_CODES.COOLDOWN: {
      const retry = extensions.retryAfterSeconds
      return typeof retry === 'number' && retry > 0
        ? `Espera ${retry} segundos antes de enviar otro mensaje.`
        : 'Espera unos segundos antes de enviar otro mensaje.'
    }
    case PEER_MESSAGE_ERROR_CODES.ANONYMOUS_DISABLED:
      return 'El envío anónimo no está permitido en este evento.'
    case PEER_MESSAGE_ERROR_CODES.SENDER_BLOCKED:
      return 'El organizador bloqueó tus mensajes en este evento.'
    default:
      return undefined
  }
}

interface ProblemDetails {
  title?: string
  detail?: string
  errors?: Record<string, string[]>
  code?: string
  [extension: string]: unknown
}

const PROBLEM_OWN_KEYS = new Set([
  'type',
  'title',
  'status',
  'detail',
  'instance',
  'errors',
  'code',
])

async function publicRequest<T>(
  path: string,
  participantCode: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${config.eventosApiUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Participant-Code': participantCode,
        ...(init?.headers as Record<string, string> | undefined),
      },
    })
  } catch {
    throw new ApiError(
      'No se pudo contactar el servicio. Verifique su conexión e intente nuevamente.',
      0,
    )
  }

  if (!response.ok) {
    let problem: ProblemDetails = {}
    try {
      problem = (await response.json()) as ProblemDetails
    } catch {
      // Sin cuerpo JSON
    }
    const extensions = Object.fromEntries(
      Object.entries(problem).filter(([key]) => !PROBLEM_OWN_KEYS.has(key)),
    )
    const message =
      peerMessageErrorLabel(problem.code, extensions) ??
      problem.detail ??
      problem.title ??
      (response.status === 404
        ? 'No se encontró el recurso solicitado.'
        : `Error ${response.status}`)
    throw new ApiError(message, response.status, problem.errors, problem.code, extensions)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

function normalizeWallResponse(
  raw: PeerWallMessage[] | { items: PeerWallMessage[] },
): PeerWallMessage[] {
  return Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
}

// ---------------------------------------------------------------------------
// Estado en memoria para modo mock (`VITE_API_MODE=mock`)
// ---------------------------------------------------------------------------

interface MockStoredMessage extends PeerModerationMessage {
  eventId: string
  senderCode: string
  recipientParticipantId: string
  /** Cuándo el destinatario reportó este mensaje privado (solo en el mock). */
  reportedAt?: string | null
}

const MOCK_PEERS: PeerRecipientOption[] = [
  { id: 'p-1', fullName: 'Ana López', area: 'Tecnología' },
  { id: 'p-2', fullName: 'Carlos Méndez', area: 'Finanzas' },
  { id: 'p-3', fullName: 'Laura Gómez', area: 'Talento Humano' },
  { id: 'p-4', fullName: 'Miguel Torres', area: 'Operaciones' },
  { id: 'p-5', fullName: 'Sofía Ramírez', area: 'Mercadeo' },
]

interface MockStore {
  configs: Map<string, PeerMessagesConfig>
  messages: MockStoredMessage[]
  seq: number
}

const createDefaultMockStore = (): MockStore => ({
  configs: new Map(),
  messages: [
    {
      id: 'pm-seed-1',
      eventId: 'demo-event',
      senderCode: 'QR-CARLOS',
      senderName: 'Carlos Méndez',
      recipientParticipantId: 'p-1',
      recipientName: 'Ana López',
      recipientArea: 'Tecnología',
      body: '¡Gracias por liderar el equipo con tanta energía este año!',
      isAnonymous: false,
      visibility: 'public',
      status: 'approved',
      pinned: true,
      createdAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
      moderatedAt: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
    },
    {
      id: 'pm-seed-2',
      eventId: 'demo-event',
      senderCode: 'QR-LAURA',
      senderName: 'Laura Gómez',
      recipientParticipantId: 'p-4',
      recipientName: 'Miguel Torres',
      recipientArea: 'Operaciones',
      body: 'Feliz cierre de año a todo el equipo de Operaciones. ¡A celebrar!',
      isAnonymous: false,
      visibility: 'public',
      status: 'pending',
      pinned: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
      moderatedAt: null,
    },
  ],
  seq: 3,
})

let mockStore = createDefaultMockStore()

export function resetPeerMessagesMockStore(): void {
  mockStore = createDefaultMockStore()
}

function getOrCreateMockConfig(eventId: string): PeerMessagesConfig {
  const existing = mockStore.configs.get(eventId)
  if (existing) return existing
  const created: PeerMessagesConfig = {
    eventId,
    enabled: true,
    visibilityMode: 'moderated_wall',
    allowAnonymous: true,
    maxMessagesPerSender: 5,
    cooldownSeconds: 30,
    maxLength: 280,
    updatedAt: new Date().toISOString(),
  }
  mockStore.configs.set(eventId, created)
  return created
}

const isMock = () => config.apiMode !== 'http'

// ---------------------------------------------------------------------------
// Cliente API
// ---------------------------------------------------------------------------

export const peerMessagesApi = {
  // --- Rutas públicas del pase del asistente ---

  async getOptions(eventId: string, participantCode: string): Promise<PeerMessageOptions> {
    if (isMock()) {
      const { enabled, visibilityMode, allowAnonymous, maxLength } = getOrCreateMockConfig(eventId)
      if (!enabled) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.DISABLED)!,
          409,
          undefined,
          PEER_MESSAGE_ERROR_CODES.DISABLED,
        )
      }
      return { visibilityMode, allowAnonymous, maxLength }
    }
    return publicRequest<PeerMessageOptions>(
      `/v1/public/events/${encodeURIComponent(eventId)}/peer-messages/options`,
      participantCode,
    )
  },

  async searchPeers(
    eventId: string,
    participantCode: string,
    queryText: string,
  ): Promise<PeerRecipientOption[]> {
    const trimmed = queryText.trim()
    if (trimmed.length < 3) return []

    if (isMock()) {
      const cfg = getOrCreateMockConfig(eventId)
      if (!cfg.enabled) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.DISABLED)!,
          409,
          undefined,
          PEER_MESSAGE_ERROR_CODES.DISABLED,
        )
      }
      const needle = trimmed.toLowerCase()
      return MOCK_PEERS.filter(
        (p) =>
          p.fullName.toLowerCase().includes(needle) ||
          (p.area && p.area.toLowerCase().includes(needle)),
      ).slice(0, 20)
    }

    return publicRequest<PeerRecipientOption[]>(
      `/v1/public/events/${encodeURIComponent(eventId)}/peer-messages/peers${buildQuery({ q: trimmed })}`,
      participantCode,
    )
  },

  async sendMessage(
    eventId: string,
    participantCode: string,
    body: SendPeerMessageRequest,
  ): Promise<SendPeerMessageResponse> {
    if (isMock()) {
      const cfg = getOrCreateMockConfig(eventId)
      if (!cfg.enabled) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.DISABLED)!,
          409,
          undefined,
          PEER_MESSAGE_ERROR_CODES.DISABLED,
        )
      }
      if (body.isAnonymous && !cfg.allowAnonymous) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.ANONYMOUS_DISABLED)!,
          400,
          undefined,
          PEER_MESSAGE_ERROR_CODES.ANONYMOUS_DISABLED,
        )
      }
      if (body.visibility === 'public' && cfg.visibilityMode === 'private_only') {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.PUBLIC_DISABLED)!,
          409,
          undefined,
          PEER_MESSAGE_ERROR_CODES.PUBLIC_DISABLED,
        )
      }
      if (
        body.recipientParticipantId === 'peer-self' ||
        body.recipientParticipantId === participantCode
      ) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.SELF_NOT_ALLOWED)!,
          400,
          undefined,
          PEER_MESSAGE_ERROR_CODES.SELF_NOT_ALLOWED,
        )
      }
      const recipient = MOCK_PEERS.find((p) => p.id === body.recipientParticipantId)
      if (!recipient) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.RECIPIENT_NOT_FOUND)!,
          404,
          undefined,
          PEER_MESSAGE_ERROR_CODES.RECIPIENT_NOT_FOUND,
        )
      }
      const trimmedBody = body.body.trim()
      if (!trimmedBody || trimmedBody.length > cfg.maxLength) {
        throw new ApiError(
          `El mensaje debe tener entre 1 y ${cfg.maxLength} caracteres.`,
          400,
          undefined,
          'PEER_MESSAGE_INVALID_LENGTH',
        )
      }
      const sentBySender = mockStore.messages.filter(
        (m) => m.eventId === eventId && m.senderCode === participantCode,
      )
      if (sentBySender.length >= cfg.maxMessagesPerSender) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.LIMIT_REACHED)!,
          429,
          undefined,
          PEER_MESSAGE_ERROR_CODES.LIMIT_REACHED,
        )
      }

      const status: PeerMessageStatus = body.visibility === 'private' ? 'approved' : 'pending'

      const createdAt = new Date().toISOString()
      const id = `pm-${mockStore.seq++}`
      mockStore.messages.unshift({
        id,
        eventId,
        senderCode: participantCode,
        senderName: body.isAnonymous ? 'Anónimo' : `Asistente (${participantCode})`,
        recipientParticipantId: recipient.id,
        recipientName: recipient.fullName,
        recipientArea: recipient.area ?? null,
        body: body.body.trim(),
        isAnonymous: body.isAnonymous,
        visibility: body.visibility,
        status,
        pinned: false,
        createdAt,
        moderatedAt: status === 'approved' ? createdAt : null,
      })

      return { id, status, visibility: body.visibility, createdAt }
    }

    return publicRequest<SendPeerMessageResponse>(
      `/v1/public/events/${encodeURIComponent(eventId)}/peer-messages`,
      participantCode,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    )
  },

  async getInbox(eventId: string, participantCode: string): Promise<PeerInboxMessage[]> {
    if (isMock()) {
      const cfg = getOrCreateMockConfig(eventId)
      if (!cfg.enabled) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.DISABLED)!,
          409,
          undefined,
          PEER_MESSAGE_ERROR_CODES.DISABLED,
        )
      }
      return mockStore.messages
        .filter(
          (m) =>
            m.eventId === eventId &&
            m.recipientParticipantId === participantCode &&
            m.status !== 'rejected' &&
            (m.visibility === 'private' || m.status === 'approved'),
        )
        .map((m) => ({
          id: m.id,
          body: m.body,
          senderName: m.isAnonymous ? 'Anónimo' : m.senderName,
          isAnonymous: m.isAnonymous,
          visibility: m.visibility,
          status: m.status,
          pinned: m.pinned,
          createdAt: m.createdAt,
        }))
    }

    return publicRequest<PeerInboxMessage[]>(
      `/v1/public/events/${encodeURIComponent(eventId)}/peer-messages/inbox`,
      participantCode,
    )
  },

  async reportMessage(eventId: string, participantCode: string, messageId: string): Promise<void> {
    if (isMock()) {
      const message = mockStore.messages.find(
        (m) => m.eventId === eventId && m.id === messageId && m.visibility === 'private',
      )
      if (!message)
        throw new ApiError('El mensaje no existe.', 404, undefined, 'PEER_MESSAGE_NOT_FOUND')
      message.reportedAt ??= new Date().toISOString()
      return
    }

    await publicRequest<void>(
      `/v1/public/events/${encodeURIComponent(eventId)}/peer-messages/${encodeURIComponent(messageId)}/report`,
      participantCode,
      { method: 'POST' },
    )
  },

  async getPublicWall(eventId: string, participantCode: string): Promise<PeerWallMessage[]> {
    if (isMock()) {
      const cfg = getOrCreateMockConfig(eventId)
      if (!cfg.enabled) {
        throw new ApiError(
          peerMessageErrorLabel(PEER_MESSAGE_ERROR_CODES.DISABLED)!,
          409,
          undefined,
          PEER_MESSAGE_ERROR_CODES.DISABLED,
        )
      }
      if (cfg.visibilityMode === 'private_only') return []
      return mockStore.messages
        .filter(
          (m) => m.eventId === eventId && m.visibility === 'public' && m.status === 'approved',
        )
        .map((m) => ({
          id: m.id,
          body: m.body,
          senderName: m.isAnonymous ? 'Anónimo' : m.senderName,
          recipientName: m.recipientName,
          recipientArea: m.recipientArea,
          isAnonymous: m.isAnonymous,
          pinned: m.pinned,
          createdAt: m.createdAt,
        }))
    }

    const res = await publicRequest<PeerWallMessage[] | { items: PeerWallMessage[] }>(
      `/v1/public/events/${encodeURIComponent(eventId)}/peer-messages/wall`,
      participantCode,
    )
    return normalizeWallResponse(res)
  },

  // --- Rutas de consola y proyector ---

  async getConfig(eventId: string): Promise<PeerMessagesConfig> {
    if (isMock()) {
      return { ...getOrCreateMockConfig(eventId) }
    }
    return request<PeerMessagesConfig>(
      `/v1/events/${encodeURIComponent(eventId)}/peer-messages/config`,
    )
  },

  async updateConfig(
    eventId: string,
    body: UpdatePeerMessagesConfigRequest,
  ): Promise<PeerMessagesConfig> {
    if (isMock()) {
      const next: PeerMessagesConfig = {
        eventId,
        ...body,
        updatedAt: new Date().toISOString(),
      }
      mockStore.configs.set(eventId, next)
      return { ...next }
    }
    return request<PeerMessagesConfig>(
      `/v1/events/${encodeURIComponent(eventId)}/peer-messages/config`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    )
  },

  async listModerationMessages(
    eventId: string,
    params: {
      status?: PeerMessageStatus | 'reported' | 'all'
      page?: number
      pageSize?: number
    } = {},
  ): Promise<PagedPeerMessages> {
    const page = params.page ?? 1
    const pageSize = params.pageSize ?? 30
    const statusParam = params.status && params.status !== 'all' ? params.status : undefined

    if (isMock()) {
      const filtered =
        statusParam === 'reported'
          ? mockStore.messages
              .filter(
                (m) =>
                  m.eventId === eventId &&
                  m.visibility === 'private' &&
                  m.reportedAt &&
                  m.status === 'approved',
              )
              .map((m) => ({ ...m, senderName: m.senderName, isAnonymous: false }))
          : mockStore.messages.filter(
              (m) =>
                m.eventId === eventId &&
                m.visibility === 'public' &&
                (!statusParam || m.status === statusParam),
            )
      const start = (page - 1) * pageSize
      return {
        items: filtered.slice(start, start + pageSize),
        total: filtered.length,
        page,
        pageSize,
      }
    }

    return request<PagedPeerMessages>(
      `/v1/events/${encodeURIComponent(eventId)}/peer-messages${buildQuery({
        status: statusParam,
        page,
        pageSize,
      })}`,
    )
  },

  async moderateMessage(
    eventId: string,
    messageId: string,
    decision: ModerationDecision,
  ): Promise<PeerModerationMessage> {
    if (isMock()) {
      const idx = mockStore.messages.findIndex((m) => m.eventId === eventId && m.id === messageId)
      if (idx === -1) {
        throw new ApiError('Mensaje no encontrado.', 404)
      }
      const current = mockStore.messages[idx]
      const now = new Date().toISOString()
      const updated: MockStoredMessage = {
        ...current,
        status:
          decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : current.status,
        // Aprobar uno reportado es descartar el reporte.
        reportedAt: decision === 'approve' ? null : current.reportedAt,
        pinned: decision === 'pin' ? true : decision === 'unpin' ? false : current.pinned,
        moderatedAt: now,
      }
      mockStore.messages[idx] = updated
      return updated
    }

    return request<PeerModerationMessage>(
      `/v1/events/${encodeURIComponent(eventId)}/peer-messages/${encodeURIComponent(messageId)}/moderate`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      },
    )
  },

  async getProjectorWall(eventId: string, since?: string): Promise<PeerWallMessage[]> {
    if (isMock()) {
      const sinceMs = since ? Date.parse(since) : Number.NaN
      return mockStore.messages
        .filter(
          (m) =>
            m.eventId === eventId &&
            m.visibility === 'public' &&
            m.status === 'approved' &&
            (Number.isNaN(sinceMs) || Date.parse(m.createdAt) > sinceMs),
        )
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
        .map((m) => ({
          id: m.id,
          body: m.body,
          senderName: m.isAnonymous ? 'Anónimo' : m.senderName,
          recipientName: m.recipientName,
          recipientArea: m.recipientArea,
          isAnonymous: m.isAnonymous,
          pinned: m.pinned,
          createdAt: m.createdAt,
        }))
    }

    const res = await request<PeerWallMessage[] | { items: PeerWallMessage[] }>(
      `/v1/events/${encodeURIComponent(eventId)}/peer-messages/wall${buildQuery({ since })}`,
    )
    return normalizeWallResponse(res)
  },
}
