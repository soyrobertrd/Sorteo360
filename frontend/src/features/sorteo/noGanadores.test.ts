import { describe, expect, it } from 'vitest'
import type { PrizeDrawSummary, RaffleParticipantItem } from '@/api/types'
import { noGanadores } from './noGanadores'

const persona = (n: number, extra: Partial<RaffleParticipantItem> = {}): RaffleParticipantItem => ({
  id: `p${n}`,
  ticketNumber: `T-${n}`,
  fullName: `Persona ${n}`,
  email: null,
  identityKey: `id:e${n}`,
  company: null,
  employeeCode: `E${n}`,
  qrCode: `QR-${n}`,
  checkedIn: true,
  checkedInAt: null,
  source: 'excel',
  qualified: true,
  override: null,
  ...extra,
})

const draw = (extra: Partial<PrizeDrawSummary>): PrizeDrawSummary =>
  ({ id: 'd', winnerAttendeeId: 'a', winnerName: 'x', void: null, ...extra }) as PrizeDrawSummary

describe('noGanadores', () => {
  it('saca al ganador vivo por su boleto y deja pasar al anulado', () => {
    const r = noGanadores(
      [persona(1), persona(2), persona(3)],
      [
        draw({ winnerTicketNumber: 't-1' }),
        draw({ winnerTicketNumber: 'T-2', void: { code: 'absent' } as PrizeDrawSummary['void'] }),
      ],
    )
    expect(r.map((p) => p.employeeCode)).toEqual(['E2', 'E3'])
  })

  it('sin boleto, reconoce al ganador por su ID de empleado', () => {
    const r = noGanadores(
      [persona(1, { ticketNumber: null }), persona(2)],
      [draw({ winnerTicketNumber: null, winnerEmployeeCode: ' e1 ' })],
    )
    expect(r.map((p) => p.employeeCode)).toEqual(['E2'])
  })

  it('con la opción, deja fuera a quien se excluyó a mano', () => {
    const personas = [persona(1, { override: 'excluded' }), persona(2)]
    expect(noGanadores(personas, []).map((p) => p.employeeCode)).toEqual(['E1', 'E2'])
    expect(
      noGanadores(personas, [], { sinExcluidosAMano: true }).map((p) => p.employeeCode),
    ).toEqual(['E2'])
  })

  it('conserva los boletos de cada persona', () => {
    const r = noGanadores([persona(1, { tickets: 5 }), persona(2)], [])
    expect(r.map((p) => p.tickets)).toEqual([5, null])
  })
})
