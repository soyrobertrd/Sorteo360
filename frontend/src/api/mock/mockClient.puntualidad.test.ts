import { describe, expect, it } from 'vitest'
import { toUpdateRaffleRequest } from '@/features/sorteo/raffleRequest'
import { MockApiClient } from './mockClient'

describe('MockApiClient, puntualidad', () => {
  it('con hora de corte: solo puntuales, o boletos dobles', async () => {
    const api = new MockApiClient()
    const eventId = await api.createEvento({
      type: 'Conference',
      name: 'Puntuales',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      language: 'es',
      city: 'Santo Domingo',
      country: 'República Dominicana',
      timeZone: 'America/Santo_Domingo',
    })
    await api.createRaffle(eventId)
    await api.importRaffleParticipants(eventId, {
      participants: [
        { fullName: 'Ana Llegó', employeeCode: 'E-1', checkedIn: true },
        { fullName: 'Juan Falta', employeeCode: 'E-2', checkedIn: false },
      ],
      replaceExisting: true,
      source: 'excel',
    })
    const guardar = async (earlyBirdMode: 'only' | 'double', earlyBirdUntil: string) => {
      const sorteo = await api.getRaffle(eventId)
      await api.updateRaffle(
        eventId,
        toUpdateRaffleRequest(sorteo, { earlyBirdMode, earlyBirdUntil, requiresCheckIn: false }),
      )
    }
    const enElBombo = async () =>
      (await api.getRaffleAttendees(eventId)).attendees?.length ?? 0
    const despues = new Date(Date.now() + 3_600_000).toISOString()
    const antes = new Date(Date.now() - 3_600_000).toISOString()

    // Nace apagada.
    await expect(guardar('only', despues)).rejects.toMatchObject({ code: 'FEATURE_DISABLED' })
    await api.setFeatureSwitch('sorteo.early-bird', { enabled: true })

    await guardar('only', despues)
    expect(await enElBombo()).toBe(1)
    await guardar('only', antes)
    expect(await enElBombo()).toBe(0)
    await guardar('double', despues)
    expect(await enElBombo()).toBe(2)

    const ronda = await api.createRaffleRound(eventId, { name: 'Ronda', description: null })
    const [premio] = await api.createPrizes(eventId, {
      roundId: ronda,
      name: 'Televisor',
      description: null,
      value: null,
      quantity: 1,
    })
    await api.startRaffle(eventId)
    expect(await api.getPrizeEligible(eventId, premio.id)).toMatchObject({ count: 2, tickets: 3 })
    // La lista ya se congeló: la regla no se cambia.
    await expect(guardar('only', despues)).rejects.toMatchObject({ code: 'RAFFLE_NOT_DRAFT' })
  }, 60_000)
})
