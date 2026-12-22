import { config } from '@/lib/config'

export type CampaignStatus = 'draft' | 'active' | 'paused' | 'closed'

export type BonusRuleKind = 'product' | 'product_line' | 'brand' | 'card_type' | 'payment_method'

export type BonusStackingMode = 'sum' | 'max'

export type CampaignMovementKind =
  | 'purchase'
  | 'interaction'
  | 'redeem_tickets'
  | 'redeem_prize'
  | 'redeem_cashier'
  | 'adjustment'
  | 'expiry'

export interface LoyaltyCampaignConfig {
  id: string
  accountId: string
  name: string
  status: CampaignStatus
  expiryMonths: number
  earnSpendUnit: number
  earnPointsPerUnit: number
  bonusStacking: BonusStackingMode
  pointValue: number
  ticketCost: number
  dailyCashierRedeemLimitPoints: number | null
  dailyCashierRedeemMaxTxns: number | null
}

export interface CampaignBonusRule {
  id: string
  campaignId: string
  kind: BonusRuleKind
  matchValue: string
  multiplier: number | null
  fixedPoints: number | null
  active: boolean
}

export interface CampaignBinType {
  id: string
  campaignId: string
  binPrefix: string
  cardType: string
}

export interface CampaignPrize {
  id: string
  campaignId: string
  name: string
  pointsCost: number
  stock: number
  active: boolean
}

export interface BonusBreakdownItem {
  ruleId: string
  kind: BonusRuleKind
  matchValue: string
  bonusPoints: number
}

export interface PointsCalculation {
  basePoints: number
  bonusPoints: number
  totalPoints: number
  resolvedCardType: string | null
  appliedBonuses: BonusBreakdownItem[]
}

export interface CampaignMovement {
  id: string
  campaignId: string
  accountId: string
  memberKey: string
  kind: CampaignMovementKind
  pointsDelta: number
  remaining: number
  description: string
  reference: string | null
  createdAt: string
  expiresAt: string | null
  voidedAt: string | null
  voidReason: string | null
  breakdown: PointsCalculation | null
}

export interface CampaignSummary {
  config: LoyaltyCampaignConfig
  startsAt: string | null
  endsAt: string | null
  createdAt: string
  updatedAt: string
}

export interface CampaignDetail extends CampaignSummary {
  bonusRules: CampaignBonusRule[]
  binTypes: CampaignBinType[]
  prizes: CampaignPrize[]
}

export interface MemberLoyaltySummary {
  campaignId: string
  memberKey: string
  balance: number
  availableTickets: number
  ticketCost: number
  pointValue: number
  movements: CampaignMovement[]
}

export interface UpsertCampaignRequest {
  name: string
  status?: CampaignStatus
  startsAt?: string | null
  endsAt?: string | null
  expiryMonths?: number
  earnSpendUnit?: number
  earnPointsPerUnit?: number
  bonusStacking?: BonusStackingMode
  pointValue?: number
  ticketCost?: number
  dailyCashierRedeemLimitPoints?: number | null
  dailyCashierRedeemMaxTxns?: number | null
}

export interface RecordTransactionRequest {
  memberKey: string
  reference: string
  amount: number
  description?: string | null
  productCode?: string | null
  productLine?: string | null
  brand?: string | null
  cardBin?: string | null
  paymentMethod?: string | null
}

export interface RecordInteractionRequest {
  memberKey: string
  interactionType: string
  points: number
  reference: string
  description?: string | null
}

export interface RedeemCashierRequest {
  memberKey: string
  points: number
  reference: string
  description?: string | null
}

export interface RedeemPrizeRequest {
  memberKey: string
  prizeId: string
  reference: string
  description?: string | null
}

export interface RedeemTicketsRequest {
  memberKey: string
  ticketCount: number
  reference: string
  description?: string | null
}

export interface VoidMovementRequest {
  reason: string
}

export interface LoyaltyCampaignClientOptions {
  baseUrl?: string
  mock?: boolean
  fetchFn?: typeof fetch
  headers?: Record<string, string>
}

export class LoyaltyCampaignApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code = 'LOYALTY_API_ERROR') {
    super(message)
    this.name = 'LoyaltyCampaignApiError'
    this.status = status
    this.code = code
  }
}

interface MockStore {
  campaigns: Map<string, CampaignDetail>
  movements: CampaignMovement[]
}

const DEFAULT_ACCOUNT_ID = '00000000-0000-0000-0000-000000000001'
let mockModeOverride: boolean | null = null

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `mock-${Math.random().toString(36).slice(2, 11)}-${Date.now()}`
}

function createInitialMockStore(): MockStore {
  return {
    campaigns: new Map(),
    movements: [],
  }
}

let mockStore: MockStore = createInitialMockStore()

export function isMockLoyaltyCampaignsEnabled(options?: LoyaltyCampaignClientOptions): boolean {
  if (options?.mock !== undefined) return options.mock
  if (mockModeOverride !== null) return mockModeOverride
  return config.apiMode === 'mock'
}

export function setMockLoyaltyCampaignsMode(enabled: boolean | null): void {
  mockModeOverride = enabled
}

export function resetMockLoyaltyCampaigns(seed?: CampaignDetail[]): void {
  mockStore = createInitialMockStore()
  if (seed) {
    for (const item of seed) {
      mockStore.campaigns.set(item.config.id, structuredClone(item))
    }
  }
}

function toSummary(detail: CampaignDetail): CampaignSummary {
  return {
    config: structuredClone(detail.config),
    startsAt: detail.startsAt,
    endsAt: detail.endsAt,
    createdAt: detail.createdAt,
    updatedAt: detail.updatedAt,
  }
}

function resolveBaseUrl(options?: LoyaltyCampaignClientOptions): string {
  const base = options?.baseUrl ?? config.eventosApiUrl ?? '/api'
  return base.replace(/\/+$/, '')
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
  options?: LoyaltyCampaignClientOptions,
): Promise<T> {
  const fetchFn = options?.fetchFn ?? fetch
  const url = `${resolveBaseUrl(options)}${path}`
  const response = await fetchFn(url, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
      ...(init.headers ?? {}),
    },
  })

  if (!response.ok) {
    let message = `Error ${response.status} al comunicarse con campañas de fidelidad.`
    let code = 'LOYALTY_API_ERROR'
    try {
      const problem = (await response.json()) as {
        detail?: string
        title?: string
        errorCode?: string
        code?: string
      }
      message = problem.detail || problem.title || message
      code = problem.errorCode || problem.code || code
    } catch {
      // Keep default message when response body is not JSON.
    }
    throw new LoyaltyCampaignApiError(message, response.status, code)
  }

  return (await response.json()) as T
}

function requireMockCampaign(campaignId: string): CampaignDetail {
  const campaign = mockStore.campaigns.get(campaignId)
  if (!campaign) {
    throw new LoyaltyCampaignApiError('Campaña no encontrada.', 404, 'CAMPAIGN_NOT_FOUND')
  }
  return campaign
}

function findMovementByReference(
  campaignId: string,
  reference: string,
): CampaignMovement | undefined {
  const normalized = reference.trim()
  return mockStore.movements.find((m) => m.campaignId === campaignId && m.reference === normalized)
}

function getActivePositiveLots(campaignId: string, memberKey: string): CampaignMovement[] {
  return mockStore.movements
    .filter(
      (m) =>
        m.campaignId === campaignId &&
        m.memberKey === memberKey &&
        !m.voidedAt &&
        m.pointsDelta > 0 &&
        m.remaining > 0,
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

function computeBalance(campaignId: string, memberKey: string): number {
  return getActivePositiveLots(campaignId, memberKey).reduce((sum, lot) => sum + lot.remaining, 0)
}

function consumeFifo(campaignId: string, memberKey: string, points: number): void {
  const lots = getActivePositiveLots(campaignId, memberKey)
  let remainingToSpend = points
  for (const lot of lots) {
    if (remainingToSpend <= 0) break
    const take = Math.min(lot.remaining, remainingToSpend)
    lot.remaining -= take
    remainingToSpend -= take
  }
}

function isSameUtcDay(isoA: string, isoB: string): boolean {
  return isoA.slice(0, 10) === isoB.slice(0, 10)
}

export async function listCampaigns(
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignSummary[]> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    return Array.from(mockStore.campaigns.values()).map(toSummary)
  }
  return requestJson<CampaignSummary[]>('/v1/campaigns', { method: 'GET' }, options)
}

export async function getCampaign(
  campaignId: string,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignDetail> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    return structuredClone(requireMockCampaign(campaignId))
  }
  return requestJson<CampaignDetail>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}`,
    { method: 'GET' },
    options,
  )
}

export async function createCampaign(
  request: UpsertCampaignRequest,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignSummary> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    if (!request.name?.trim()) {
      throw new LoyaltyCampaignApiError(
        'El nombre de la campaña es obligatorio.',
        400,
        'INVALID_NAME',
      )
    }
    const now = new Date().toISOString()
    const id = createId()
    const detail: CampaignDetail = {
      config: {
        id,
        accountId: DEFAULT_ACCOUNT_ID,
        name: request.name.trim(),
        status: request.status ?? 'draft',
        expiryMonths: request.expiryMonths ?? 12,
        earnSpendUnit: request.earnSpendUnit ?? 100,
        earnPointsPerUnit: request.earnPointsPerUnit ?? 1,
        bonusStacking: request.bonusStacking ?? 'sum',
        pointValue: request.pointValue ?? 1,
        ticketCost: request.ticketCost ?? 1,
        dailyCashierRedeemLimitPoints: request.dailyCashierRedeemLimitPoints ?? null,
        dailyCashierRedeemMaxTxns: request.dailyCashierRedeemMaxTxns ?? null,
      },
      startsAt: request.startsAt ?? null,
      endsAt: request.endsAt ?? null,
      createdAt: now,
      updatedAt: now,
      bonusRules: [],
      binTypes: [],
      prizes: [],
    }
    mockStore.campaigns.set(id, detail)
    return toSummary(detail)
  }
  return requestJson<CampaignSummary>(
    '/v1/campaigns',
    { method: 'POST', body: JSON.stringify(request) },
    options,
  )
}

export async function updateCampaign(
  campaignId: string,
  request: UpsertCampaignRequest,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignSummary> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    const existing = requireMockCampaign(campaignId)
    const now = new Date().toISOString()
    existing.config = {
      ...existing.config,
      name: request.name.trim(),
      status: request.status ?? existing.config.status,
      expiryMonths: request.expiryMonths ?? existing.config.expiryMonths,
      earnSpendUnit: request.earnSpendUnit ?? existing.config.earnSpendUnit,
      earnPointsPerUnit: request.earnPointsPerUnit ?? existing.config.earnPointsPerUnit,
      bonusStacking: request.bonusStacking ?? existing.config.bonusStacking,
      pointValue: request.pointValue ?? existing.config.pointValue,
      ticketCost: request.ticketCost ?? existing.config.ticketCost,
      dailyCashierRedeemLimitPoints:
        request.dailyCashierRedeemLimitPoints !== undefined
          ? request.dailyCashierRedeemLimitPoints
          : existing.config.dailyCashierRedeemLimitPoints,
      dailyCashierRedeemMaxTxns:
        request.dailyCashierRedeemMaxTxns !== undefined
          ? request.dailyCashierRedeemMaxTxns
          : existing.config.dailyCashierRedeemMaxTxns,
    }
    existing.startsAt = request.startsAt !== undefined ? request.startsAt : existing.startsAt
    existing.endsAt = request.endsAt !== undefined ? request.endsAt : existing.endsAt
    existing.updatedAt = now
    return toSummary(existing)
  }
  return requestJson<CampaignSummary>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}`,
    { method: 'PUT', body: JSON.stringify(request) },
    options,
  )
}

export async function getMemberBalance(
  campaignId: string,
  memberKey: string,
  options?: LoyaltyCampaignClientOptions,
): Promise<MemberLoyaltySummary> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    const campaign = requireMockCampaign(campaignId)
    const key = memberKey.trim()
    const movements = mockStore.movements
      .filter((m) => m.campaignId === campaignId && m.memberKey === key)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((m) => structuredClone(m))
    const balance = computeBalance(campaignId, key)
    const ticketCost = Math.max(1, campaign.config.ticketCost)
    return {
      campaignId,
      memberKey: key,
      balance,
      availableTickets: Math.floor(balance / ticketCost),
      ticketCost: campaign.config.ticketCost,
      pointValue: campaign.config.pointValue,
      movements,
    }
  }
  return requestJson<MemberLoyaltySummary>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/members/${encodeURIComponent(memberKey)}`,
    { method: 'GET' },
    options,
  )
}

export async function recordTransaction(
  campaignId: string,
  request: RecordTransactionRequest,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignMovement> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    const campaign = requireMockCampaign(campaignId)
    const existing = findMovementByReference(campaignId, request.reference)
    if (existing) return structuredClone(existing)

    const spendUnit = campaign.config.earnSpendUnit > 0 ? campaign.config.earnSpendUnit : 100
    const basePoints = Math.floor(request.amount / spendUnit) * campaign.config.earnPointsPerUnit
    const now = new Date().toISOString()
    const movement: CampaignMovement = {
      id: createId(),
      campaignId,
      accountId: campaign.config.accountId,
      memberKey: request.memberKey.trim(),
      kind: 'purchase',
      pointsDelta: basePoints,
      remaining: basePoints,
      description: request.description?.trim() || 'purchase',
      reference: request.reference.trim(),
      createdAt: now,
      expiresAt: null,
      voidedAt: null,
      voidReason: null,
      breakdown: {
        basePoints,
        bonusPoints: 0,
        totalPoints: basePoints,
        resolvedCardType: null,
        appliedBonuses: [],
      },
    }
    mockStore.movements.push(movement)
    return structuredClone(movement)
  }
  return requestJson<CampaignMovement>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/transactions`,
    { method: 'POST', body: JSON.stringify(request) },
    options,
  )
}

export async function recordInteraction(
  campaignId: string,
  request: RecordInteractionRequest,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignMovement> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    const campaign = requireMockCampaign(campaignId)
    const existing = findMovementByReference(campaignId, request.reference)
    if (existing) return structuredClone(existing)

    if (request.points <= 0) {
      throw new LoyaltyCampaignApiError(
        'Los puntos deben ser mayores a cero.',
        400,
        'INVALID_POINTS',
      )
    }
    const now = new Date().toISOString()
    const movement: CampaignMovement = {
      id: createId(),
      campaignId,
      accountId: campaign.config.accountId,
      memberKey: request.memberKey.trim(),
      kind: 'interaction',
      pointsDelta: request.points,
      remaining: request.points,
      description: request.description?.trim() || request.interactionType.trim(),
      reference: request.reference.trim(),
      createdAt: now,
      expiresAt: null,
      voidedAt: null,
      voidReason: null,
      breakdown: null,
    }
    mockStore.movements.push(movement)
    return structuredClone(movement)
  }
  return requestJson<CampaignMovement>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/interactions`,
    { method: 'POST', body: JSON.stringify(request) },
    options,
  )
}

export async function redeemCashier(
  campaignId: string,
  request: RedeemCashierRequest,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignMovement> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    const campaign = requireMockCampaign(campaignId)
    const existing = findMovementByReference(campaignId, request.reference)
    if (existing) return structuredClone(existing)

    const key = request.memberKey.trim()
    const balance = computeBalance(campaignId, key)
    if (request.points <= 0) {
      throw new LoyaltyCampaignApiError(
        'Los puntos a canjear deben ser mayores a cero.',
        400,
        'INVALID_POINTS',
      )
    }
    if (request.points > balance) {
      throw new LoyaltyCampaignApiError('Saldo insuficiente.', 409, 'INSUFFICIENT_BALANCE')
    }

    const now = new Date().toISOString()
    const todayTxns = mockStore.movements.filter(
      (m) =>
        m.campaignId === campaignId &&
        m.memberKey === key &&
        m.kind === 'redeem_cashier' &&
        !m.voidedAt &&
        isSameUtcDay(m.createdAt, now),
    )
    const maxTxns = campaign.config.dailyCashierRedeemMaxTxns
    if (maxTxns !== null && todayTxns.length >= maxTxns) {
      throw new LoyaltyCampaignApiError(
        'Se alcanzó el límite diario de transacciones en caja.',
        409,
        'DAILY_CASHIER_MAX_TXNS',
      )
    }
    const maxPoints = campaign.config.dailyCashierRedeemLimitPoints
    const todayPoints = todayTxns.reduce((sum, m) => sum + Math.abs(m.pointsDelta), 0)
    if (maxPoints !== null && todayPoints + request.points > maxPoints) {
      throw new LoyaltyCampaignApiError(
        'Se alcanzó el límite diario de puntos canjeados en caja.',
        409,
        'DAILY_CASHIER_LIMIT_EXCEEDED',
      )
    }

    consumeFifo(campaignId, key, request.points)
    const movement: CampaignMovement = {
      id: createId(),
      campaignId,
      accountId: campaign.config.accountId,
      memberKey: key,
      kind: 'redeem_cashier',
      pointsDelta: -request.points,
      remaining: 0,
      description: request.description?.trim() || 'redeem_cashier',
      reference: request.reference.trim(),
      createdAt: now,
      expiresAt: null,
      voidedAt: null,
      voidReason: null,
      breakdown: null,
    }
    mockStore.movements.push(movement)
    return structuredClone(movement)
  }
  return requestJson<CampaignMovement>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/redeem/cashier`,
    { method: 'POST', body: JSON.stringify(request) },
    options,
  )
}

export async function redeemPrize(
  campaignId: string,
  request: RedeemPrizeRequest,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignMovement> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    const campaign = requireMockCampaign(campaignId)
    const existing = findMovementByReference(campaignId, request.reference)
    if (existing) return structuredClone(existing)

    const prize = campaign.prizes.find((p) => p.id === request.prizeId && p.active)
    if (!prize) {
      throw new LoyaltyCampaignApiError('Premio no encontrado.', 404, 'PRIZE_NOT_FOUND')
    }
    if (prize.stock <= 0) {
      throw new LoyaltyCampaignApiError('Premio sin stock.', 409, 'PRIZE_OUT_OF_STOCK')
    }
    const key = request.memberKey.trim()
    const balance = computeBalance(campaignId, key)
    if (prize.pointsCost > balance) {
      throw new LoyaltyCampaignApiError('Saldo insuficiente.', 409, 'INSUFFICIENT_BALANCE')
    }

    consumeFifo(campaignId, key, prize.pointsCost)
    prize.stock -= 1
    const movement: CampaignMovement = {
      id: createId(),
      campaignId,
      accountId: campaign.config.accountId,
      memberKey: key,
      kind: 'redeem_prize',
      pointsDelta: -prize.pointsCost,
      remaining: 0,
      description: request.description?.trim() || prize.name,
      reference: request.reference.trim(),
      createdAt: new Date().toISOString(),
      expiresAt: null,
      voidedAt: null,
      voidReason: null,
      breakdown: null,
    }
    mockStore.movements.push(movement)
    return structuredClone(movement)
  }
  return requestJson<CampaignMovement>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/redeem/prize`,
    { method: 'POST', body: JSON.stringify(request) },
    options,
  )
}

export async function redeemTickets(
  campaignId: string,
  request: RedeemTicketsRequest,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignMovement> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    const campaign = requireMockCampaign(campaignId)
    const existing = findMovementByReference(campaignId, request.reference)
    if (existing) return structuredClone(existing)

    if (request.ticketCount <= 0) {
      throw new LoyaltyCampaignApiError(
        'La cantidad de boletos debe ser mayor a cero.',
        400,
        'INVALID_TICKET_COUNT',
      )
    }
    const cost = request.ticketCount * campaign.config.ticketCost
    const key = request.memberKey.trim()
    const balance = computeBalance(campaignId, key)
    if (cost > balance) {
      throw new LoyaltyCampaignApiError('Saldo insuficiente.', 409, 'INSUFFICIENT_BALANCE')
    }

    consumeFifo(campaignId, key, cost)
    const movement: CampaignMovement = {
      id: createId(),
      campaignId,
      accountId: campaign.config.accountId,
      memberKey: key,
      kind: 'redeem_tickets',
      pointsDelta: -cost,
      remaining: 0,
      description: request.description?.trim() || `Canje de ${request.ticketCount} boletos`,
      reference: request.reference.trim(),
      createdAt: new Date().toISOString(),
      expiresAt: null,
      voidedAt: null,
      voidReason: null,
      breakdown: null,
    }
    mockStore.movements.push(movement)
    return structuredClone(movement)
  }
  return requestJson<CampaignMovement>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/redeem/tickets`,
    { method: 'POST', body: JSON.stringify(request) },
    options,
  )
}

export async function voidMovement(
  campaignId: string,
  movementId: string,
  request: VoidMovementRequest,
  options?: LoyaltyCampaignClientOptions,
): Promise<CampaignMovement> {
  if (isMockLoyaltyCampaignsEnabled(options)) {
    requireMockCampaign(campaignId)
    const movement = mockStore.movements.find(
      (m) => m.campaignId === campaignId && m.id === movementId,
    )
    if (!movement) {
      throw new LoyaltyCampaignApiError('Movimiento no encontrado.', 404, 'MOVEMENT_NOT_FOUND')
    }
    if (movement.voidedAt) {
      return structuredClone(movement)
    }
    if (movement.pointsDelta > 0 && movement.remaining < movement.pointsDelta) {
      throw new LoyaltyCampaignApiError(
        'No se puede anular un movimiento cuyos puntos ya fueron consumidos.',
        409,
        'LOYALTY_POINTS_SPENT',
      )
    }
    movement.voidedAt = new Date().toISOString()
    movement.voidReason = request.reason.trim()
    movement.remaining = 0
    return structuredClone(movement)
  }
  return requestJson<CampaignMovement>(
    `/v1/campaigns/${encodeURIComponent(campaignId)}/movements/${encodeURIComponent(movementId)}/void`,
    { method: 'POST', body: JSON.stringify(request) },
    options,
  )
}
