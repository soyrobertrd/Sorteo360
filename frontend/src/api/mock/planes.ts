// Mock: planes. Métodos de MockApiClient (se montan en el prototipo desde mockClient.ts).
import {
  AccountPlanRequestsResponse,
  AccountSummary,
  ApprovePlanRequestInput,
  CreatePlanRequestInput,
  PlanKey,
  PlanRequest,
  PlanRequestStatus,
  RejectPlanRequestInput,
} from '../types'
import { getPlanDefinition, isPaidPlan } from '@/features/cuenta/planes'
import { currentMockIdentity } from '@/auth/mockIdentity'
import { rechazo } from './mockShared'
import type { MockApiClient } from './mockClient'

export const planesMock = {
  async getCurrentAccount(this: MockApiClient): Promise<AccountSummary> {
    await this.delay()
    const account = this.currentAccountRecord()
    const plan = getPlanDefinition(account.plan)
    const period = this.planPeriods[account.id] ?? { startedAt: account.createdAt, expiresAt: null }
    const activeRaffles = Object.values(this.raffles).filter(
      (r) => r.state === 'draft' || r.state === 'in_progress',
    ).length
    const now = new Date()
    const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 4, 0, 0))
    return {
      id: account.id,
      name: account.name,
      plan: plan.key,
      planName: plan.displayName,
      status: account.status,
      planStartedAt: period.startedAt,
      planExpiresAt: period.expiresAt,
      usage: {
        activeRaffles,
        monthlyRafflesCreated: Object.keys(this.raffles).length,
        users: this.accountUsers.filter((u) => u.enabled).length,
      },
      limits: { ...plan.limits },
      resetsAt: nextMonth.toISOString(),
      features: { ...plan.features },
    }
  },

  async listAccountPlanRequests(this: MockApiClient): Promise<AccountPlanRequestsResponse> {
    await this.delay()
    this.assertUsersManage()
    const account = this.currentAccountRecord()
    const period = this.planPeriods[account.id]
    const requests = this.planRequests
      .filter((r) => r.accountId === account.id)
      .toSorted((a, b) => b.requestedAt.localeCompare(a.requestedAt))
    return {
      accountId: account.id,
      accountName: account.name,
      currentPlan: getPlanDefinition(account.plan).key,
      planExpiresAt: period?.expiresAt ?? null,
      bankTransfer: { ...this.mockBankTransfer },
      requests: structuredClone(requests),
    }
  },

  async createAccountPlanRequest(
    this: MockApiClient,
    body: CreatePlanRequestInput,
  ): Promise<PlanRequest> {
    await this.delay()
    this.assertUsersManage()
    if (!isPaidPlan(body.plan)) {
      throw rechazo('PLAN_REQUEST_INVALID_PLAN', 400)
    }
    const account = this.currentAccountRecord()
    if (this.planRequests.some((r) => r.accountId === account.id && r.status === 'pending')) {
      throw rechazo('PLAN_REQUEST_PENDING', 409)
    }
    const plan = getPlanDefinition(body.plan)
    const identity = currentMockIdentity()
    const req: PlanRequest = {
      id: crypto.randomUUID(),
      accountId: account.id,
      accountName: account.name,
      requestedPlan: plan.key,
      requestedPlanName: plan.displayName,
      monthlyPriceDop: plan.monthlyPriceDop,
      status: 'pending',
      transferReference: body.transferReference?.trim() || null,
      requestedAt: new Date().toISOString(),
      requestedById: identity.sub,
      requesterEmail: identity.email ?? null,
      decidedAt: null,
      decidedById: null,
      rejectionReason: null,
      paidPeriodStart: null,
      paidPeriodEnd: null,
    }
    this.planRequests.unshift(req)
    this.persistState()
    return structuredClone(req)
  },

  async cancelAccountPlanRequest(this: MockApiClient, id: string): Promise<PlanRequest> {
    await this.delay()
    this.assertUsersManage()
    const account = this.currentAccountRecord()
    const req = this.planRequests.find((r) => r.id === id && r.accountId === account.id)
    if (!req) throw rechazo('PLAN_REQUEST_NOT_FOUND', 404)
    if (req.status !== 'pending') throw rechazo('PLAN_REQUEST_NOT_PENDING', 409)
    req.status = 'cancelled'
    req.decidedAt = new Date().toISOString()
    req.decidedById = currentMockIdentity().sub
    this.persistState()
    return structuredClone(req)
  },

  async listAdminPlanRequests(
    this: MockApiClient,
    status?: PlanRequestStatus,
  ): Promise<PlanRequest[]> {
    await this.delay()
    this.assertPlatformAdmin()
    const list = status ? this.planRequests.filter((r) => r.status === status) : this.planRequests
    return structuredClone(list.toSorted((a, b) => b.requestedAt.localeCompare(a.requestedAt)))
  },

  async approvePlanRequest(
    this: MockApiClient,
    id: string,
    body?: ApprovePlanRequestInput,
  ): Promise<PlanRequest> {
    await this.delay()
    this.assertPlatformAdmin()
    const req = this.planRequests.find((r) => r.id === id)
    if (!req) throw rechazo('PLAN_REQUEST_NOT_FOUND', 404)
    if (req.status !== 'pending') throw rechazo('PLAN_REQUEST_NOT_PENDING', 409)
    const now = new Date()
    const start = body?.paidPeriodStart ? new Date(body.paidPeriodStart) : now
    const end = body?.paidPeriodEnd
      ? new Date(body.paidPeriodEnd)
      : new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000)
    if (end.getTime() <= start.getTime()) {
      throw rechazo('PLAN_REQUEST_INVALID_PERIOD', 400)
    }
    req.status = 'approved'
    req.decidedAt = now.toISOString()
    req.decidedById = currentMockIdentity().sub
    req.paidPeriodStart = start.toISOString()
    req.paidPeriodEnd = end.toISOString()
    const account = this.platformAccounts.find((a) => a.id === req.accountId)
    if (account) {
      account.plan = req.requestedPlan
      this.planPeriods[account.id] = {
        startedAt: req.paidPeriodStart,
        expiresAt: req.paidPeriodEnd,
      }
    }
    this.persistState()
    return structuredClone(req)
  },

  async rejectPlanRequest(
    this: MockApiClient,
    id: string,
    body: RejectPlanRequestInput,
  ): Promise<PlanRequest> {
    await this.delay()
    this.assertPlatformAdmin()
    const req = this.planRequests.find((r) => r.id === id)
    if (!req) throw rechazo('PLAN_REQUEST_NOT_FOUND', 404)
    if (req.status !== 'pending') throw rechazo('PLAN_REQUEST_NOT_PENDING', 409)
    const reason = body.reason?.trim()
    if (!reason) throw rechazo('PLAN_REQUEST_REJECTION_REASON_REQUIRED', 400)
    req.status = 'rejected'
    req.rejectionReason = reason
    req.decidedAt = new Date().toISOString()
    req.decidedById = currentMockIdentity().sub
    this.persistState()
    return structuredClone(req)
  },

  /** Solo para pruebas: cambia el plan de la cuenta activa en el mock. */
  setMockAccountPlan(this: MockApiClient, plan: PlanKey): void {
    const account = this.currentAccountRecord()
    account.plan = plan
  },
}

export type PlanesMock = typeof planesMock
