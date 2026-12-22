// Mock: plataforma. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  AccountAsset,
  BrandingResponse,
  EventoDetail,
  PlatformAccount,
  ScreenTemplateResponse,
  type FeatureSwitchResponse,
  type SetFeatureSwitchRequest,
} from '../types'
import { ApiError } from '../client'
import { ROLES } from '@/auth/roles'
import { isWellFormedSwitchKey } from '@/lib/validation/switchKey'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { FORBIDDEN_MESSAGE } from '@/lib/labels'
import { LATENCY_MS, rechazo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const plataformaMock = {
  screenTemplateOf(this: MockApiClient, accountId: string): ScreenTemplateResponse {
    const found = this.screenTemplates.get(accountId)
    if (!found) return { template: null, updatedAt: null, customScreen: null }
    const key = found.template.pantallaPropia
    return {
      template: structuredClone(found.template),
      updatedAt: found.updatedAt,
      customScreen: typeof key === 'string' ? key : null,
    }
  },

  /** Como `ScreenTemplateRules.Normalize`: objeto de hasta 16 KB y clave de pantalla a la medida válida. */
  normalizeScreenTemplate(
    this: MockApiClient,
    template: Record<string, unknown>,
    customScreen: string | null,
  ): Record<string, unknown> {
    if (customScreen !== null && !/^[a-z0-9][a-z0-9-]{0,39}$/.test(customScreen))
      throw new ApiError(
        'La pantalla a la medida lleva solo minúsculas, números y guiones (hasta 40).',
        400,
      )
    const { pantallaPropia: _quitada, ...resto } = template
    void _quitada
    const limpia = customScreen === null ? resto : { ...resto, pantallaPropia: customScreen }
    if (JSON.stringify(limpia).length > 16 * 1024)
      throw new ApiError('La plantilla admite hasta 16 KB.', 400)
    return structuredClone(limpia)
  },

  async getScreenTemplate(this: MockApiClient): Promise<ScreenTemplateResponse> {
    await this.delay()
    return this.screenTemplateOf(this.currentAccountRecord().id)
  },

  async saveScreenTemplate(
    this: MockApiClient,
    template: Record<string, unknown>,
  ): Promise<ScreenTemplateResponse> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const id = this.currentAccountRecord().id
    // La empresa no cambia su pantalla a la medida: se queda la asignada.
    const asignada = this.screenTemplateOf(id).customScreen
    this.screenTemplates.set(id, {
      template: this.normalizeScreenTemplate(template, asignada),
      updatedAt: new Date().toISOString(),
    })
    return this.screenTemplateOf(id)
  },

  async getAccountScreenTemplate(
    this: MockApiClient,
    accountId: string,
  ): Promise<ScreenTemplateResponse> {
    await this.delay()
    this.assertPlatformAdmin()
    return this.screenTemplateOf(accountId)
  },

  async saveAccountScreenTemplate(
    this: MockApiClient,
    accountId: string,
    template: Record<string, unknown>,
  ): Promise<ScreenTemplateResponse> {
    await this.delay()
    this.assertPlatformAdmin()
    if (!this.platformAccounts.some((a) => a.id === accountId))
      throw new ApiError('La cuenta no existe.', 404)
    const clave = template.pantallaPropia
    this.screenTemplates.set(accountId, {
      template: this.normalizeScreenTemplate(template, typeof clave === 'string' ? clave : null),
      updatedAt: new Date().toISOString(),
    })
    return this.screenTemplateOf(accountId)
  },

  async listAccountFeatureSwitches(
    this: MockApiClient,
    accountId: string,
  ): Promise<{ key: string; enabled: boolean; scope: 'global' | 'account' }[]> {
    await this.delay()
    this.assertPlatformAdmin()
    const map = new Map<string, { key: string; enabled: boolean; scope: 'global' | 'account' }>()
    for (const s of this.featureSwitches) {
      map.set(s.key, { key: s.key, enabled: s.enabled, scope: 'global' })
    }
    const overrides = this.accountFeatureOverrides.get(accountId)
    if (overrides) {
      for (const [k, v] of overrides.entries()) {
        map.set(k, { key: k, enabled: v, scope: 'account' })
      }
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
  },

  async setAccountFeatureSwitch(
    this: MockApiClient,
    accountId: string,
    key: string,
    enabled: boolean,
  ): Promise<{ key: string; enabled: boolean; scope: 'global' | 'account' }> {
    await this.delay()
    this.assertPlatformAdmin()
    const clean = key.trim().toLowerCase()
    if (!isWellFormedSwitchKey(clean))
      throw new ApiError('La clave del interruptor no es válida.', 400)
    const overrides = this.accountFeatureOverrides.get(accountId) ?? new Map<string, boolean>()
    overrides.set(clean, enabled)
    this.accountFeatureOverrides.set(accountId, overrides)
    this.persistState()
    return { key: clean, enabled, scope: 'account' }
  },

  async clearAccountFeatureSwitch(
    this: MockApiClient,
    accountId: string,
    key: string,
  ): Promise<void> {
    await this.delay()
    this.assertPlatformAdmin()
    this.accountFeatureOverrides.get(accountId)?.delete(key.trim().toLowerCase())
    this.persistState()
  },

  async listAccountAssets(this: MockApiClient): Promise<AccountAsset[]> {
    await this.delay()
    return structuredClone(this.accountAssets)
  },

  /** Como `AccountAssetService.UploadAsync`: tipografía o imagen según la clase, y nombre corto. */
  async uploadAccountAsset(
    this: MockApiClient,
    kind: AccountAsset['kind'],
    name: string,
    file: File,
  ): Promise<AccountAsset> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    const esFuente = /\.(woff2?|otf|ttf)$/i.test(file.name)
    const esImagen = /^image\/(png|jpeg|webp)$/.test(file.type)
    if (kind === 'font' ? !esFuente : !esImagen) throw rechazo('FILE_TYPE_NOT_ALLOWED', 400)
    if (kind === 'font' && file.size > 2 * 1024 * 1024)
      throw new ApiError('El archivo supera el tamaño máximo permitido de 2 MB.', 400)
    const nombre = name.trim() || file.name.replace(/\.[^.]+$/, '')
    if (nombre.length > 80) throw new ApiError('El nombre debe tener entre 1 y 80 caracteres.', 400)
    const asset: AccountAsset = {
      id: crypto.randomUUID(),
      kind,
      name: nombre,
      contentType: file.type || 'application/octet-stream',
      url: URL.createObjectURL(file),
      createdAt: new Date().toISOString(),
    }
    this.accountAssets.push(asset)
    return structuredClone(asset)
  },

  async deleteAccountAsset(this: MockApiClient, id: string): Promise<void> {
    await this.delay()
    this.assertRaffleRole(ROLES.rafflesWrite)
    if (!this.accountAssets.some((a) => a.id === id))
      throw new ApiError('El archivo no está en la biblioteca.', 404)
    this.accountAssets = this.accountAssets.filter((a) => a.id !== id)
  },

  async setPlatformAccountEnabled(
    this: MockApiClient,
    accountId: string,
    enabled: boolean,
  ): Promise<PlatformAccount> {
    await this.delay()
    this.assertPlatformAdmin()
    const account = this.platformAccounts.find((a) => a.id === accountId)
    if (!account) throw new ApiError('La cuenta no existe.', 404)
    if (!enabled && accountId === '00000000-0000-0000-0000-000000000001') {
      throw new ApiError('La cuenta principal de la plataforma no se puede suspender.', 409)
    }
    account.status = enabled ? 'Active' : 'Suspended'
    return structuredClone({ ...account, eventsCount: null })
  },

  /** Como el servicio: soft-delete del evento; con él se va su sorteo, en cualquier estado. */
  async deleteEvento(this: MockApiClient, eventId: string): Promise<void> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.eventsDelete)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
    this.findEvento(eventId)
    if (this.eventos.some((e) => e.parentEventId === eventId)) throw rechazo('EVENT_HAS_RAFFLES')
    this.eventos = this.eventos.filter((e) => e.id !== eventId)
    this.raffles = this.raffles.filter((r) => r.eventId !== eventId)
    this.prizeWheels().deleteByEvent(eventId)
    this.persistState()
  },

  /** Como `FeatureSwitchService.ListAsync`: las filas guardadas, solo para `platform:staff`. */
  async listFeatureSwitches(this: MockApiClient): Promise<FeatureSwitchResponse[]> {
    await this.delay()
    if (!currentMockIdentity().roles.includes(ROLES.platformStaff)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
    return structuredClone(this.featureSwitches)
  },

  /**
   * Como `FeatureSwitchService.SetAsync`: `feature-switches:write`, la forma de la clave y nunca si
   * existe; la fila queda a nombre de quien llama.
   */
  // ---------- Marca ----------
  // En modo demo la marca vive solo en el navegador (src/lib/branding.ts no sincroniza).

  async getBranding(this: MockApiClient): Promise<BrandingResponse> {
    throw new ApiError('La marca del servidor no existe en modo demo.', 404)
  },

  async updateBranding(this: MockApiClient): Promise<void> {},

  async updateEventBranding(this: MockApiClient): Promise<void> {},

  async setFeatureSwitch(
    this: MockApiClient,
    key: string,
    body: SetFeatureSwitchRequest,
  ): Promise<void> {
    await this.delay()
    const identity = currentMockIdentity()
    if (!identity.roles.includes(ROLES.featureSwitchesWrite)) {
      throw new ApiError(FORBIDDEN_MESSAGE, 403)
    }
    if (!isWellFormedSwitchKey(key)) {
      throw rechazo('feature_switch.invalid_key', 400)
    }
    const row: FeatureSwitchResponse = {
      key,
      enabled: body.enabled,
      changedById: identity.sub,
      changedByName: identity.nombre,
      changedAt: new Date().toISOString(),
    }
    this.featureSwitches = [...this.featureSwitches.filter((r) => r.key !== key), row]
    this.persistState()
  },

  /** La fecha de hoy como la compara el servicio: `YYYY-MM-DD`, en UTC. */
  today(this: MockApiClient): string {
    return this.now().slice(0, 10)
  },

  async delay(this: MockApiClient): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, LATENCY_MS))
  },

  newId(this: MockApiClient, prefix: string): string {
    this.sequence += 1
    return `${prefix}-${this.sequence}`
  },

  now(this: MockApiClient): string {
    return new Date().toISOString()
  },

  findEvento(this: MockApiClient, id: string): EventoDetail {
    const evento = this.eventos.find((e) => e.id === id)
    if (!evento) throw new ApiError('Evento no encontrado.', 404)
    return evento
  },

  assertEditable(this: MockApiClient, evento: EventoDetail): void {
    if (evento.status === 'closed' || evento.status === 'cancelled') {
      throw new ApiError('El evento está cerrado o cancelado y no admite cambios.', 409)
    }
  },
}

export type PlataformaMock = typeof plataformaMock
