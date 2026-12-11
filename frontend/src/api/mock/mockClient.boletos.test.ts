import { describe, expect, it } from 'vitest'
import { MockApiClient } from './mockClient'

describe('MockApiClient, sorteo ponderado por boletos', () => {
  it('congela los boletos, los cuenta en el bombo y los deja en el sorteo del premio', async () => {
    const api = new MockApiClient()
    const eventId = await api.createEvento({
      type: 'Conference',
      name: 'Boletos',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      language: 'es',
      city: 'Santo Domingo',
      country: 'República Dominicana',
      timeZone: 'America/Santo_Domingo',
    })
    await api.createRaffle(eventId)
    const conBoletos = {
      participants: [{ fullName: 'Ana Uno', employeeCode: 'E-1', tickets: 9 }],
    }
    // Nace apagado.
    await expect(api.importRaffleParticipants(eventId, conBoletos)).rejects.toMatchObject({
      code: 'FEATURE_DISABLED',
    })
    await api.setFeatureSwitch('sorteo.weighted-tickets', { enabled: true })
    const res = await api.importRaffleParticipants(eventId, {
      participants: [
        { fullName: 'Ana Uno', employeeCode: 'E-1', checkedIn: true, tickets: 9 },
        { fullName: 'Juan Dos', employeeCode: 'E-2', checkedIn: true },
        { fullName: 'Mal Escrito', employeeCode: 'E-3', checkedIn: true, tickets: 0 },
      ],
      replaceExisting: true,
      source: 'excel',
    })
    expect(res.rejected).toEqual([{ row: 3, reason: 'invalid_tickets' }])
    expect(await api.listRaffleTicketHistory(eventId)).toMatchObject([
      { fullName: 'Ana Uno', previousTickets: 1, newTickets: 9 },
    ])
    const ronda = await api.createRaffleRound(eventId, { name: 'Ronda', description: null })
    const [premio] = await api.createPrizes(eventId, {
      roundId: ronda,
      name: 'Televisor',
      description: null,
      value: null,
      quantity: 1,
    })
    await api.startRaffle(eventId)

    expect(await api.getPrizeEligible(eventId, premio.id)).toMatchObject({ count: 2, tickets: 10 })
    const sorteado = await api.drawPrize(eventId, premio.id)
    const [draw] = sorteado.draws
    expect(draw.poolTickets).toBe(10)
    expect(draw.winnerTickets).toBe(draw.winnerName === 'Ana Uno' ? 9 : 1)
  })
})
