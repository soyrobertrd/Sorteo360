import { useState } from 'react'
import { Ban, UserCheck, UserX } from 'lucide-react'
import { toast } from 'sonner'
import type { PrizeResponse, RaffleResponse } from '@/api/types'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'
import { formatDateTime } from '@/lib/format'
import { useSetPrizeDrawPresence, useVoidPrizeDraw } from '../hooks'
import { liveDraw, sinConfirmar } from '../raffleView'

/**
 * Los ganadores que no confirmaron su presencia a tiempo: no se anularon, quedan aquí con su nota.
 * Si aparece, se confirma; si no, se descarta (se anula por ausente y el premio vuelve al grupo).
 */
export function GanadoresSinConfirmar({
  eventId,
  sorteo,
  compacto = false,
}: {
  eventId: string
  sorteo: RaffleResponse
  /** En la consola: sin título grande. */
  compacto?: boolean
}) {
  const canDraw = useCan(ROLES.rafflesDraw).allowed
  const presencia = useSetPrizeDrawPresence(eventId)
  const anular = useVoidPrizeDraw(eventId)
  const [descartar, setDescartar] = useState<PrizeResponse | null>(null)
  const [nota, setNota] = useState('')
  const premios = sinConfirmar(sorteo)
  if (premios.length === 0) return null
  const enCurso = sorteo.state === 'in_progress'

  return (
    <Card
      className={
        compacto
          ? 'border border-amber-300 bg-amber-50/60 p-4 dark:border-amber-800 dark:bg-amber-950/30'
          : 'space-y-3 border border-amber-300 bg-amber-50/60 p-6 dark:border-amber-800 dark:bg-amber-950/30'
      }
    >
      <h3 className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
        <UserX className="h-4 w-4" aria-hidden /> Ganadores sin confirmar ({premios.length})
      </h3>
      {!compacto && (
        <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
          No se presentaron a tiempo. Siguen como ganadores hasta que los confirmes o los descartes;
          al descartarlos, su premio vuelve al grupo para volver a sortearlo.
        </p>
      )}
      <ul className="mt-2 divide-y divide-amber-200 dark:divide-amber-900">
        {premios.map((p) => {
          const d = liveDraw(p)!
          return (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
            >
              <span className="min-w-0">
                <span className="block font-semibold text-slate-900 dark:text-slate-100">
                  {d.winnerName}
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-400">
                  {p.name}
                  {d.presenceNote && ` · ${d.presenceNote}`}
                  {d.presenceResolvedAt && ` · ${formatDateTime(d.presenceResolvedAt)}`}
                </span>
              </span>
              {canDraw && enCurso && (
                <span className="flex shrink-0 gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    disabled={presencia.isPending}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                    onClick={() =>
                      presencia.mutate(
                        { prizeId: p.id, body: { status: 'confirmed', note: d.presenceNote } },
                        { onSuccess: () => toast.success(`${d.winnerName} confirmado.`) },
                      )
                    }
                  >
                    <UserCheck className="mr-1 h-3.5 w-3.5" /> Confirmar presente
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setNota(d.presenceNote ?? '')
                      setDescartar(p)
                    }}
                  >
                    <Ban className="mr-1 h-3.5 w-3.5" /> Descartar
                  </Button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      {presencia.error != null && <ErrorNote error={presencia.error} />}
      {descartar && (
        <ConfirmDialog
          title="Descartar ganador"
          confirmLabel="Descartar"
          destructive
          pending={anular.isPending}
          error={anular.error}
          onConfirm={() =>
            anular.mutate(
              {
                prizeId: descartar.id,
                body: { code: 'absent', note: nota.trim() || 'No se presentó.' },
              },
              {
                onSuccess: () => {
                  toast.success('Descartado. El premio vuelve al grupo.')
                  setDescartar(null)
                },
              },
            )
          }
          onCancel={() => setDescartar(null)}
        >
          <p className="mb-3">
            <strong>{liveDraw(descartar)?.winnerName}</strong> pierde {descartar.name} y el premio
            vuelve al grupo para sortearlo otra vez.
          </p>
          <Field label="Nota">
            <TextInput value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} />
          </Field>
        </ConfirmDialog>
      )}
    </Card>
  )
}
