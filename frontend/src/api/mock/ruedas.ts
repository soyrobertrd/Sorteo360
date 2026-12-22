// Mock: ruedas. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import { PrizeWheelMockStore } from './prizeWheelMock'
import { ApiError } from '../client'
import {
  type PrizeWheel,
  type PrizeWheelIdentifiedPerson,
  type PrizeWheelPublicInfo,
  type PrizeWheelSpin,
  type RegisterPrizeWheelPlayerRequest,
  type RegisterPrizeWheelPlayerResponse,
  type SavePrizeWheelRequest,
} from '../types'
import { currentMockIdentity } from '@/auth/mockIdentity'
import type { MockApiClient } from './mockClient'

export const ruedasMock = {
  prizeWheels(this: MockApiClient): PrizeWheelMockStore {
    if (!this._prizeWheels) {
      const defaultEventId = this.eventos[0]?.id ?? 'evt-demo-1'
      const defaultAccountId = this.currentAccountRecord().id
      this._prizeWheels = new PrizeWheelMockStore(defaultEventId, defaultAccountId)
    }
    return this._prizeWheels
  },

  ensurePrizeWheelAvailable(this: MockApiClient): void {
    const enabled = this.featureSwitches.some((r) => r.key === 'sorteo.prize-wheel' && r.enabled)
    if (!enabled) {
      throw new ApiError(
        'La ruleta de premios en stand todavía no está activada.',
        403,
        undefined,
        'FEATURE_DISABLED',
      )
    }
    const plan = this.currentAccountRecord().plan
    if (plan !== 'pro' && plan !== 'advanced') {
      throw new ApiError(
        'Tu plan actual no incluye la función ruleta de premios.',
        403,
        undefined,
        'PLAN_FEATURE_NOT_INCLUDED',
      )
    }
  },

  wheelChannel(this: MockApiClient, wheelId: string): BroadcastChannel | null {
    return typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel(`sorteo360.ruleta.${wheelId}`)
  },

  async listEventPrizeWheels(this: MockApiClient, eventId: string): Promise<PrizeWheel[]> {
    return this.prizeWheels().listByEvent(eventId)
  },

  async createPrizeWheel(
    this: MockApiClient,
    eventId: string,
    body: SavePrizeWheelRequest,
  ): Promise<PrizeWheel> {
    this.ensurePrizeWheelAvailable()
    return this.prizeWheels().create(eventId, this.currentAccountRecord().id, body)
  },

  async getPrizeWheel(this: MockApiClient, wheelId: string): Promise<PrizeWheel> {
    return this.prizeWheels().getById(wheelId)
  },

  async updatePrizeWheel(
    this: MockApiClient,
    wheelId: string,
    body: SavePrizeWheelRequest,
  ): Promise<PrizeWheel> {
    this.ensurePrizeWheelAvailable()
    return this.prizeWheels().update(wheelId, body)
  },

  async openPrizeWheel(this: MockApiClient, wheelId: string): Promise<PrizeWheel> {
    this.ensurePrizeWheelAvailable()
    return this.prizeWheels().setOpen(wheelId, true)
  },

  async closePrizeWheel(this: MockApiClient, wheelId: string): Promise<PrizeWheel> {
    return this.prizeWheels().setOpen(wheelId, false)
  },

  async deletePrizeWheel(this: MockApiClient, wheelId: string): Promise<void> {
    this.prizeWheels().delete(wheelId)
  },

  async identifyPrizeWheelPerson(
    this: MockApiClient,
    wheelId: string,
    identifier: string,
  ): Promise<PrizeWheelIdentifiedPerson> {
    const wheel = this.prizeWheels().getById(wheelId)
    const participants = await this.listRaffleParticipants(wheel.eventId)
    return this.prizeWheels().identify(wheelId, identifier, participants)
  },

  async spinPrizeWheel(
    this: MockApiClient,
    wheelId: string,
    requestId: string,
    identifier?: string | null,
  ): Promise<PrizeWheelSpin> {
    this.ensurePrizeWheelAvailable()
    const wheel = this.prizeWheels().getById(wheelId)
    const participants = await this.listRaffleParticipants(wheel.eventId)
    return this.prizeWheels().spin(wheelId, requestId, identifier, participants)
  },

  async listPrizeWheelSpins(this: MockApiClient, wheelId: string): Promise<PrizeWheelSpin[]> {
    return this.prizeWheels().listSpins(wheelId)
  },

  async deliverPrizeWheelSpin(
    this: MockApiClient,
    wheelId: string,
    spinId: string,
  ): Promise<PrizeWheelSpin> {
    return this.prizeWheels().deliver(wheelId, spinId, currentMockIdentity().sub)
  },

  async exportPrizeWheelSpinsCsv(this: MockApiClient, wheelId: string): Promise<string> {
    return this.prizeWheels().exportCsv(wheelId)
  },

  async getPrizeWheelPublicInfo(
    this: MockApiClient,
    wheelId: string,
  ): Promise<PrizeWheelPublicInfo> {
    this.ensurePrizeWheelAvailable()
    const wheel = this.prizeWheels().getById(wheelId)
    const ev = this.eventos.find((e) => e.id === wheel.eventId)
    return this.prizeWheels().getPublicInfo(wheelId, ev?.name ?? 'Evento')
  },

  async registerPrizeWheelPublicPlayer(
    this: MockApiClient,
    wheelId: string,
    body: RegisterPrizeWheelPlayerRequest,
  ): Promise<RegisterPrizeWheelPlayerResponse> {
    this.ensurePrizeWheelAvailable()
    return this.prizeWheels().registerPublicPlayer(wheelId, body)
  },

  async publishPrizeWheelScreenState(
    this: MockApiClient,
    wheelId: string,
    state: Record<string, unknown>,
  ): Promise<void> {
    const ch = this.wheelChannel(wheelId)
    ch?.postMessage({ type: 'state', data: state })
    ch?.close()
  },

  async sendPrizeWheelScreenCommand(
    this: MockApiClient,
    wheelId: string,
    command: Record<string, unknown>,
  ): Promise<void> {
    const ch = this.wheelChannel(wheelId)
    if (!ch) {
      throw new ApiError('El canal de control remoto no está disponible en este navegador.', 503)
    }
    ch.postMessage({ type: 'command', data: command })
    ch.close()
  },

  openPrizeWheelScreenStream(
    this: MockApiClient,
    wheelId: string,
    onEvent: (type: 'state' | 'command', data: Record<string, unknown>) => void,
  ): () => void {
    const ch = this.wheelChannel(wheelId)
    if (!ch) return () => {}
    ch.onmessage = (ev) => {
      const msg = ev.data as { type?: 'state' | 'command'; data?: Record<string, unknown> }
      if ((msg.type === 'state' || msg.type === 'command') && msg.data) {
        onEvent(msg.type, msg.data)
      }
    }
    return () => ch.close()
  },
}

export type RuedasMock = typeof ruedasMock
