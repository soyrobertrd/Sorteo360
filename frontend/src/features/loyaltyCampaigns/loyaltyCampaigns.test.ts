import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createCampaign,
  getMemberBalance,
  listCampaigns,
  LoyaltyCampaignApiError,
  recordInteraction,
  recordTransaction,
  redeemCashier,
  redeemTickets,
  resetMockLoyaltyCampaigns,
  setMockLoyaltyCampaignsMode,
  updateCampaign,
  voidMovement,
} from './api'

describe('loyaltyCampaigns api (mock mode)', () => {
  beforeEach(() => {
    setMockLoyaltyCampaignsMode(true)
    resetMockLoyaltyCampaigns()
  })

  it('crea, lista y actualiza una campaña de fidelidad', async () => {
    const created = await createCampaign({
      name: 'Campaña Verano',
      status: 'active',
      pointValue: 2.5,
      earnSpendUnit: 50,
      earnPointsPerUnit: 2,
      ticketCost: 5,
      dailyCashierRedeemLimitPoints: 100,
      dailyCashierRedeemMaxTxns: 2,
    })

    expect(created.config.name).toBe('Campaña Verano')
    expect(created.config.pointValue).toBe(2.5)
    expect(created.config.dailyCashierRedeemLimitPoints).toBe(100)

    const list = await listCampaigns()
    expect(list).toHaveLength(1)

    const updated = await updateCampaign(created.config.id, {
      name: 'Campaña Verano Plus',
      ticketCost: 4,
    })
    expect(updated.config.name).toBe('Campaña Verano Plus')
    expect(updated.config.ticketCost).toBe(4)
  })

  it('acredita compra e interacción de forma idempotente por reference', async () => {
    const campaign = await createCampaign({
      name: 'Idempotencia',
      earnSpendUnit: 100,
      earnPointsPerUnit: 5,
      ticketCost: 10,
    })

    const tx1 = await recordTransaction(campaign.config.id, {
      memberKey: 'user-1',
      reference: 'tx-001',
      amount: 250,
    })
    const tx2 = await recordTransaction(campaign.config.id, {
      memberKey: 'user-1',
      reference: 'tx-001',
      amount: 250,
    })
    expect(tx1.id).toBe(tx2.id)
    expect(tx1.pointsDelta).toBe(10)

    const int1 = await recordInteraction(campaign.config.id, {
      memberKey: 'user-1',
      interactionType: 'checkin',
      points: 15,
      reference: 'int-001',
    })
    const int2 = await recordInteraction(campaign.config.id, {
      memberKey: 'user-1',
      interactionType: 'checkin',
      points: 15,
      reference: 'int-001',
    })
    expect(int1.id).toBe(int2.id)

    const summary = await getMemberBalance(campaign.config.id, 'user-1')
    expect(summary.balance).toBe(25)
    expect(summary.availableTickets).toBe(2)
  })

  it('respeta límites diarios de caja y devuelve LOYALTY_POINTS_SPENT al anular saldo consumido', async () => {
    const campaign = await createCampaign({
      name: 'Límites y Anulación',
      ticketCost: 5,
      dailyCashierRedeemLimitPoints: 20,
      dailyCashierRedeemMaxTxns: 1,
    })

    const earned = await recordInteraction(campaign.config.id, {
      memberKey: 'member-a',
      interactionType: 'survey',
      points: 30,
      reference: 'earn-1',
    })

    await redeemCashier(campaign.config.id, {
      memberKey: 'member-a',
      points: 10,
      reference: 'cash-1',
    })

    await expect(
      redeemCashier(campaign.config.id, {
        memberKey: 'member-a',
        points: 5,
        reference: 'cash-2',
      }),
    ).rejects.toThrow(LoyaltyCampaignApiError)

    await expect(
      voidMovement(campaign.config.id, earned.id, { reason: 'Error de carga' }),
    ).rejects.toMatchObject({ code: 'LOYALTY_POINTS_SPENT', status: 409 })

    await redeemTickets(campaign.config.id, {
      memberKey: 'member-a',
      ticketCount: 2,
      reference: 'tkt-1',
    })

    const summary = await getMemberBalance(campaign.config.id, 'member-a')
    expect(summary.balance).toBe(10)
  })
})

describe('loyaltyCampaigns api (fetch mode)', () => {
  it('envía POST a /v1/campaigns con el payload esperado', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        config: { id: 'c1', name: 'Live' },
      }),
    })

    await createCampaign(
      { name: 'Live', pointValue: 1, earnSpendUnit: 100, earnPointsPerUnit: 1, ticketCost: 1 },
      { mock: false, baseUrl: 'https://api.test', fetchFn: fetchMock as unknown as typeof fetch },
    )

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/v1/campaigns',
      expect.objectContaining({ method: 'POST' }),
    )
  })
})
