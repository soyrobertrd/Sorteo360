import type { PrizeDrawSummary, RaffleResponse } from '@/api/types'

/** Las dos columnas de presencia del informe: estado y nota. */
export function presenciaDe(
  draw: PrizeDrawSummary | undefined,
  pidePresencia: boolean,
): [string, string] {
  if (!draw) return ['N/D', '']
  if (draw.presenceStatus === 'confirmed') return ['Confirmado', draw.presenceNote ?? '']
  if (draw.presenceStatus === 'unconfirmed') return ['Sin confirmar', draw.presenceNote ?? '']
  return [pidePresencia ? 'Sin marcar' : 'No aplica', '']
}

const fecha = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString() : '')

/**
 * Quien ganó y se descartó por no presentarse (anulado con motivo `absent`): una fila por sorteo
 * anulado, con premio, ronda, ID, nombre, cuándo ganó, cuándo se descartó, la nota y quién.
 */
export function filasNoSePresentaron(raffle: RaffleResponse): string[][] {
  return raffle.rounds.flatMap((ronda) =>
    ronda.prizes.flatMap((p) =>
      p.draws
        .filter((d) => d.void?.code === 'absent')
        .map((d) => [
          p.name,
          ronda.name,
          d.winnerEmployeeCode ?? '',
          d.winnerName,
          fecha(d.drawnAt),
          fecha(d.void?.voidedAt),
          d.void?.note ?? '',
          d.void?.voidedByName ?? '',
        ]),
    ),
  )
}
