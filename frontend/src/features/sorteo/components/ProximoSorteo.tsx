import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { RaffleListItem } from '@/api/types'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useRaffle, useRaffleParticipants } from '../hooks'
import { rutaProyector } from '../proyeccion'
import { pasosDePreparacion } from '../raffleView'
import { diasHasta } from './proximo'

export function ProximoSorteo({
  sorteo,
  onEjecutar,
}: {
  sorteo: RaffleListItem
  onEjecutar: () => void
}) {
  const { data: detalle } = useRaffle(sorteo.eventId)
  const { data: participantes } = useRaffleParticipants(sorteo.eventId)
  const canDraw = useCan(ROLES.rafflesDraw)
  const pasos = detalle && participantes ? pasosDePreparacion(detalle, participantes) : []
  const listos = pasos.filter((p) => p.listo).length
  const pendiente = pasos.find((p) => !p.listo)
  const dias = diasHasta(sorteo.eventStartDate)
  const ficha = `/sorteo/sorteos/${sorteo.eventId}`
  const enCurso = sorteo.state === 'in_progress'
  const principal =
    'inline-flex cursor-pointer items-center justify-center rounded-xl bg-white px-5 py-3 text-sm font-bold text-brand-deep hover:bg-white/90'

  return (
    <Card className="grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col justify-between gap-8 bg-brand-deep p-6 text-white sm:p-8">
        <div>
          <p className="text-sm font-semibold text-brand-accent">
            {formatDate(sorteo.eventStartDate)}
            {enCurso
              ? ' · en curso ahora'
              : dias === 0
                ? ' · es hoy'
                : dias > 0
                  ? ` · ${dias === 1 ? 'falta 1 día' : `faltan ${dias} días`}`
                  : ''}
          </p>
          <h2 className="mt-2 text-balance text-2xl font-extrabold [overflow-wrap:anywhere] sm:text-3xl">
            {sorteo.eventName}
          </h2>
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 tabular-nums">
            {[
              ['premios', sorteo.prizeCount],
              ['participantes', participantes?.length ?? '—'],
              ['rondas', detalle?.rounds.length ?? '—'],
            ].map(([etiqueta, valor]) => (
              <div key={etiqueta} className="flex flex-col-reverse">
                <dt className="text-sm text-white/75">{etiqueta}</dt>
                <dd className="text-3xl font-black">{valor}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-wrap gap-3">
          {pendiente && !enCurso ? (
            <Link to={`${ficha}?tab=${pendiente.pestana}`} className={principal}>
              Completar preparación
            </Link>
          ) : (
            <button
              type="button"
              onClick={onEjecutar}
              disabled={!canDraw.allowed}
              title={canDraw.title}
              className={cn(principal, 'disabled:cursor-not-allowed disabled:opacity-60')}
            >
              Ejecutar en vivo
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              window.open(
                rutaProyector(sorteo.eventId),
                'sorteo360-proyector',
                'width=1366,height=768',
              )
            }
            className="cursor-pointer rounded-xl border border-white/40 px-5 py-3 text-sm font-bold hover:bg-white/10"
          >
            Abrir pantalla
          </button>
          <Link to={ficha} className="self-center text-sm font-semibold underline">
            Ver sorteo
          </Link>
        </div>
      </div>

      {pasos.length > 0 && (
        <div className="p-6">
          <h2 className="text-base font-bold">
            Preparación: {listos} de {pasos.length} listos
          </h2>
          <div aria-hidden className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-brand"
              style={{ width: `${(listos / pasos.length) * 100}%` }}
            />
          </div>
          <ul className="mt-3 divide-y divide-border">
            {pasos.map((paso) => (
              <li key={paso.texto}>
                <Link
                  to={`${ficha}?tab=${paso.pestana}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm hover:underline"
                >
                  <span>{paso.texto}</span>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-bold',
                      paso.listo
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
                    )}
                  >
                    {paso.listo && <Check className="h-3 w-3" aria-hidden />}
                    {paso.listo ? 'Listo' : 'Pendiente'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
