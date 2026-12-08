import { describe, expect, it } from 'vitest'
import { MockApiClient } from '@/api/mock/mockClient'
import { ApiError } from '@/api/client'
import { apiErrorCodeLabelFor } from '@/lib/labels'

describe('Planes y solicitudes de plan (mock y etiquetas)', () => {
  it('enriquece los mensajes de tope de plan con remaining, limit y resetsAt', () => {
    const msgPart = apiErrorCodeLabelFor('PLAN_PARTICIPANT_LIMIT', { limit: 25, remaining: 7 })
    expect(msgPart).toContain('25 participantes')
    expect(msgPart).toContain('7 espacios')

    const msgMonth = apiErrorCodeLabelFor('PLAN_MONTHLY_RAFFLE_LIMIT', {
      limit: 1,
      resetsAt: '2027-01-01T04:00:00Z',
    })
    expect(msgMonth).toContain('1 sorteo')
    expect(msgMonth).toContain('2027')
  })

  it('rechaza importar participantes por encima del tope del plan Gratis', async () => {
    const client = new MockApiClient()
    client.setMockAccountPlan('free')

    const summary = await client.getCurrentAccount()
    expect(summary.plan).toBe('free')
    expect(summary.limits.maxParticipantsPerRaffle).toBe(25)
    expect(summary.features.projector).toBe(false)

    const participantes = Array.from({ length: 26 }, (_, i) => ({
      fullName: `Persona ${i + 1}`,
      employeeCode: `EMP-${i + 1}`,
    }))

    await expect(
      client.importRaffleParticipants('ev-0001', {
        participants: participantes,
        replaceExisting: true,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ApiError &&
        err.code === 'PLAN_PARTICIPANT_LIMIT' &&
        err.extensions.limit === 25,
    )
  })

  it('permite solicitar cambio de plan, cancelar, aprobar y rechazar', async () => {
    const client = new MockApiClient()
    client.setMockAccountPlan('free')

    // Crear solicitud
    const req1 = await client.createAccountPlanRequest({
      plan: 'basic',
      transferReference: 'TRF-100',
    })
    expect(req1.status).toBe('pending')
    expect(req1.requestedPlan).toBe('basic')

    // No permite dos pendientes a la vez
    await expect(client.createAccountPlanRequest({ plan: 'pro' })).rejects.toSatisfy(
      (err: unknown) => err instanceof ApiError && err.code === 'PLAN_REQUEST_PENDING',
    )

    // Cancelar
    const cancelled = await client.cancelAccountPlanRequest(req1.id)
    expect(cancelled.status).toBe('cancelled')

    // Nueva solicitud y rechazo por platform-admin
    const req2 = await client.createAccountPlanRequest({ plan: 'pro' })
    const rejected = await client.rejectPlanRequest(req2.id, {
      reason: 'Transferencia no recibida',
    })
    expect(rejected.status).toBe('rejected')
    expect(rejected.rejectionReason).toBe('Transferencia no recibida')

    // Nueva solicitud y aprobación: activa el plan en la cuenta
    const req3 = await client.createAccountPlanRequest({
      plan: 'pro',
      transferReference: 'TRF-200',
    })
    const approved = await client.approvePlanRequest(req3.id, {
      paidPeriodStart: '2026-12-08T00:00:00Z',
      paidPeriodEnd: '2027-01-08T23:59:59Z',
    })
    expect(approved.status).toBe('approved')

    const updatedAccount = await client.getCurrentAccount()
    expect(updatedAccount.plan).toBe('pro')
    expect(updatedAccount.features.projector).toBe(true)
    expect(updatedAccount.limits.maxParticipantsPerRaffle).toBe(1000)
  })
})
