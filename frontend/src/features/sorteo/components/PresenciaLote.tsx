import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Ban, UserCheck } from 'lucide-react'
import type { PrizeResponse } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { useVoidPrizeDraw } from '../hooks'
import { liveDraw } from '../raffleView'
import { minutosYSegundos, useSegundosHasta } from '../presencia'
import type { FilaTablero } from '../tablero'

/**
 * La cuenta para que los ganadores del lote del tablero se presenten en la sala. Uno a uno se
 * confirma o se anula; al llegar a cero, quien no se confirmó se anula por ausente y su premio
 * vuelve al grupo. No se cierra con Escape ni con un clic fuera: hay que resolver a todos.
 */
export function PresenciaLote({
  eventId,
  premios,
  filas,
  hasta,
  segundosPresencia,
  onAnulado,
  onListo,
}: {
  eventId: string
  /** Los premios del lote con su ganador vivo. */
  premios: PrizeResponse[]
  filas: FilaTablero[]
  /** Hasta cuándo (ms de época): la misma hora que cuenta la pantalla del público. */
  hasta: number
  /** Solo para la nota de la anulación. */
  segundosPresencia: number
  onAnulado: (premio: PrizeResponse) => void
  onListo: () => void
}) {
  const voidDraw = useVoidPrizeDraw(eventId)
  const segundos = useSegundosHasta(hasta)
  const [confirmados, setConfirmados] = useState<string[]>([])
  const [anulando, setAnulando] = useState<string[]>([])

  const porResolver = premios.filter((p) => liveDraw(p) && !confirmados.includes(p.id))

  const anular = async (premio: PrizeResponse, automatico: boolean) => {
    setAnulando((a) => [...a, premio.id])
    try {
      await voidDraw.mutateAsync({
        prizeId: premio.id,
        body: {
          code: 'absent',
          note: automatico
            ? `No confirmó su presencia en ${minutosYSegundos(segundosPresencia)} min.`
            : 'No se presentó en la sala.',
        },
      })
      onAnulado(premio)
    } catch {
      toast.error(`No se pudo anular a ${filaDe(premio)?.nombre ?? 'este ganador'}.`, {
        description: 'Vuelve a intentarlo con «No se presentó».',
      })
    } finally {
      setAnulando((a) => a.filter((id) => id !== premio.id))
    }
  }

  // Al llegar a cero se anula a quien falte, una sola vez.
  const agotadoRef = useRef(false)
  useEffect(() => {
    if (segundos > 0 || agotadoRef.current) return
    agotadoRef.current = true
    const ausentes = porResolver
    if (ausentes.length === 0) return
    void (async () => {
      for (const p of ausentes) await anular(p, true)
      toast.warning(
        ausentes.length === 1
          ? '1 ganador no se presentó a tiempo.'
          : `${ausentes.length} ganadores no se presentaron a tiempo.`,
        { description: 'Sus premios vuelven al grupo para el próximo lote.' },
      )
    })()
    // Solo al llegar a cero.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segundos])

  // Todos resueltos: se cierra sola.
  const listo = porResolver.length === 0
  useEffect(() => {
    if (listo) onListo()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo])

  function filaDe(premio: PrizeResponse) {
    const d = liveDraw(premio)
    return filas.find((f) => f.id === d?.id)
  }

  const urgente = segundos <= 15
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="presencia-titulo"
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-card text-card-foreground shadow-2xl"
      >
        <div className="flex items-center gap-4 border-b border-border px-5 py-4">
          <div
            role="timer"
            aria-live="off"
            className={`font-mono text-3xl font-black tabular-nums ${
              urgente ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'
            }`}
          >
            {minutosYSegundos(segundos)}
          </div>
          <div className="min-w-0">
            <h2 id="presencia-titulo" className="text-base font-black text-foreground">
              {segundos === 0 ? 'Se acabó el tiempo' : '¿Están en la sala?'}
            </h2>
            <p className="text-xs text-muted-foreground">
              Confirma a cada ganador cuando se presente. Al acabarse el tiempo, quien falte se
              anula y su premio vuelve al grupo.
            </p>
          </div>
        </div>
        <ul className="divide-y divide-border overflow-y-auto px-5">
          {premios.map((p) => {
            const fila = filaDe(p)
            if (!liveDraw(p) || !fila) return null
            const confirmado = confirmados.includes(p.id)
            const enCurso = anulando.includes(p.id)
            return (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-foreground">
                    {fila.nombre}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    <span className="font-mono tabular-nums">{fila.numero}</span>
                    {fila.detalle && ` · ${fila.detalle}`}
                  </span>
                </span>
                {confirmado ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    <UserCheck className="h-4 w-4" /> Presente
                  </span>
                ) : (
                  <span className="flex shrink-0 gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setConfirmados((c) => [...c, p.id])}
                      disabled={enCurso}
                      className="bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <UserCheck className="mr-1 h-3.5 w-3.5" /> Presente
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void anular(p, false)}
                      disabled={enCurso}
                    >
                      <Ban className="mr-1 h-3.5 w-3.5" /> No se presentó
                    </Button>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        <div className="flex justify-end border-t border-border px-5 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmados(porResolver.map((p) => p.id))}
            disabled={anulando.length > 0}
          >
            Todos presentes
          </Button>
        </div>
      </div>
    </div>
  )
}
