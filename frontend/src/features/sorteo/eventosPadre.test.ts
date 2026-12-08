import { describe, expect, it } from 'vitest'
import { cuandoEs } from './eventosPadre'

describe('cuandoEs', () => {
  it('muestra un día con su horario, o varios días con sus horas', () => {
    expect(cuandoEs({ startDate: '2026-12-20', endDate: '2026-12-20' })).toBe('20/12/2026')
    expect(
      cuandoEs({
        startDate: '2026-12-20',
        endDate: '2026-12-20',
        startTime: '19:00:00',
        endTime: '23:30:00',
      }),
    ).toBe('20/12/2026, 19:00 a 23:30')
    expect(
      cuandoEs({ startDate: '2026-12-20', endDate: '2026-12-22', startTime: '09:00:00' }),
    ).toBe('20/12/2026, 09:00 al 22/12/2026')
  })
})
