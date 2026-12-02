import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useDeleteRaffle, useRaffleAttendees, useResetRaffle } from '../hooks'

type Accion =
  | { tipo: 'reiniciar' }
  /** `conEvento`: el sorteo ya empezó y se va con su evento. */
  | { tipo: 'eliminar'; nombreEvento: string; conEvento: boolean }

/**
 * Reiniciar o eliminar un sorteo, con la cuenta de los excluidos a mano. Al reiniciar se elige si
 * siguen fuera (por omisión, para no meter al bombo por descuido a quien se sacó a propósito) o
 * vuelven al bombo. Al eliminar solo se informa: las exclusiones son del sorteo y se van con él.
 */
export function AccionSorteoModal({
  eventId,
  accion,
  onClose,
  onDone,
}: {
  eventId: string
  accion: Accion
  onClose: () => void
  onDone?: () => void
}) {
  const resetRaffle = useResetRaffle(eventId)
  const deleteRaffle = useDeleteRaffle()
  const { data } = useRaffleAttendees(eventId)
  const excluidos = (data?.attendees ?? []).filter((a) => a.manualDecision === 'excluded')
  const [mantenerFuera, setMantenerFuera] = useState(true)
  const n = excluidos.length
  const reiniciar = accion.tipo === 'reiniciar'
  const mutation = reiniciar ? resetRaffle : deleteRaffle

  const confirmar = () => {
    const onSuccess = () => {
      onClose()
      onDone?.()
      toast.success(
        reiniciar
          ? 'Sorteo reiniciado: todos los premios quedan por sortear.'
          : 'Sorteo eliminado.',
      )
    }
    if (accion.tipo === 'reiniciar') resetRaffle.mutate(mantenerFuera, { onSuccess })
    else deleteRaffle.mutate({ eventId, conEvento: accion.conEvento }, { onSuccess })
  }

  const nombres = n > 0 && (
    <p className="mt-3 text-xs text-slate-500">
      {excluidos
        .slice(0, 5)
        .map((a) => `${a.firstName} ${a.lastName}`.trim())
        .join(', ')}
      {n > 5 && ` y ${n - 5} más`}.
    </p>
  )

  return (
    <ConfirmDialog
      title={reiniciar ? 'Reiniciar el sorteo' : 'Eliminar sorteo'}
      confirmLabel={reiniciar ? 'Reiniciar sorteo' : 'Eliminar sorteo'}
      destructive
      pending={mutation.isPending}
      error={mutation.error}
      onConfirm={confirmar}
      onCancel={() => {
        mutation.reset()
        onClose()
      }}
    >
      {accion.tipo === 'reiniciar' ? (
        <p>
          Se borran <strong>todos los ganadores, anulaciones y entregas</strong>. Los premios quedan
          disponibles para sortear y entregar, y los incluidos a mano se conservan.
        </p>
      ) : accion.conEvento ? (
        <p>
          El sorteo de <strong>{accion.nombreEvento}</strong> ya empezó: se eliminará junto con su
          evento, sus ganadores y su acta. Dejarán de verse en la plataforma, pero los datos quedan
          guardados para auditoría.
        </p>
      ) : (
        <p>
          Se eliminará el sorteo de <strong>{accion.nombreEvento}</strong> con sus rondas y premios.
          El evento podrá tener un sorteo nuevo.
        </p>
      )}

      <fieldset className="mt-4 rounded-xl border border-border p-3">
        <legend className="px-1 text-sm font-semibold">
          Excluidos a mano {data ? `(${n})` : ''}
        </legend>
        {reiniciar ? (
          <>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="radio"
                name="excluidos"
                className="mt-1"
                checked={mantenerFuera}
                onChange={() => setMantenerFuera(true)}
              />
              <span>
                <strong>Dejarlos fuera.</strong> Siguen sin participar en el sorteo nuevo.
              </span>
            </label>
            <label className="mt-2 flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="radio"
                name="excluidos"
                className="mt-1"
                checked={!mantenerFuera}
                onChange={() => setMantenerFuera(false)}
              />
              <span>
                <strong>Agregarlos al bombo.</strong> Se quitan sus exclusiones y vuelven a
                participar.
              </span>
            </label>
          </>
        ) : (
          <p className="text-sm">
            {!data
              ? 'Las exclusiones a mano se eliminan con el sorteo.'
              : n === 0
                ? 'Este sorteo no tiene excluidos a mano.'
                : 'Sus exclusiones se eliminan con el sorteo; en un sorteo nuevo habrá que excluirlos otra vez.'}
          </p>
        )}
        {nombres}
      </fieldset>

      {reiniciar && (
        <p className="mt-4">
          El sorteo vuelve a borrador; para sortear, hay que iniciarlo de nuevo. Esto no se puede
          deshacer.
        </p>
      )}
    </ConfirmDialog>
  )
}
