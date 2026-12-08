import { describe, expect, it } from 'vitest'
import type { PrizeDrawSummary, RaffleResponse } from '@/api/types'
import { filasNoSePresentaron, presenciaDe } from './informe'

const draw = (extra: Partial<PrizeDrawSummary>) =>
  ({
    winnerName: 'Ana Pérez',
    winnerEmployeeCode: 'A1',
    drawnAt: '2027-01-10T20:00:00Z',
    void: null,
    ...extra,
  }) as PrizeDrawSummary

describe('informe de resultados', () => {
  it('dice la presencia con su nota', () => {
    expect(presenciaDe(draw({ presenceStatus: 'confirmed' }), true)).toEqual(['Confirmado', ''])
    expect(
      presenciaDe(
        draw({ presenceStatus: 'unconfirmed', presenceNote: 'No confirmó en 2:00 min.' }),
        true,
      ),
    ).toEqual(['Sin confirmar', 'No confirmó en 2:00 min.'])
    expect(presenciaDe(draw({}), false)).toEqual(['No aplica', ''])
    expect(presenciaDe(undefined, true)).toEqual(['N/D', ''])
  })

  it('lista a quien se descartó por ausente, y solo a ese', () => {
    const raffle = {
      rounds: [
        {
          name: 'Ronda final',
          prizes: [
            {
              name: 'Viaje',
              draws: [
                draw({
                  void: {
                    code: 'absent',
                    note: 'No se presentó.',
                    voidedAt: '2027-01-10T20:05:00Z',
                    voidedByName: 'María',
                  },
                }),
                draw({
                  winnerName: 'Luis',
                  void: { code: 'declined', note: null, voidedAt: '2027-01-10T20:06:00Z' },
                }),
                draw({ winnerName: 'Rosa' }),
              ],
            },
          ],
        },
      ],
    } as unknown as RaffleResponse

    const filas = filasNoSePresentaron(raffle)

    expect(filas).toHaveLength(1)
    expect(filas[0][0]).toBe('Viaje')
    expect(filas[0][3]).toBe('Ana Pérez')
    expect(filas[0][6]).toBe('No se presentó.')
    expect(filas[0][7]).toBe('María')
  })
})
