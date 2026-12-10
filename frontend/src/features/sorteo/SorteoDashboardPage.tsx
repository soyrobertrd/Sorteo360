import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Plus } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import type { RaffleListItem } from '@/api/types'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { FeatureGate } from '@/features/admin/FeatureGate'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useRaffle, useRaffleList, useRaffleParticipants } from './hooks'
import { EstadoSorteoBadge } from './components/EstadoSorteoBadge'
import { NuevoSorteoModal } from './components/NuevoSorteoModal'
import { IniciarSorteoModal } from './components/IniciarSorteoModal'
import { rutaProyector } from './proyeccion'
import { pasosDePreparacion } from './raffleView'

/** Días de calendario desde hoy hasta una fecha `YYYY-MM-DD`; negativo si ya pasó. */
function diasHasta(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number)
  const hoy = new Date()
  const base = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  return Math.round((Date.UTC(a, m - 1, d) - base) / 86_400_000)
}

/** El sorteo en curso; si no, el borrador con la fecha más cercana por venir. */
function elegirProximo(sorteos: RaffleListItem[]): RaffleListItem | undefined {
  const borradores = sorteos
    .filter((s) => s.state === 'draft')
    .sort((x, y) => x.eventStartDate.localeCompare(y.eventStartDate))
  return (
    sorteos.find((s) => s.state === 'in_progress') ??
    borradores.find((s) => diasHasta(s.eventStartDate) >= 0) ??
    borradores.at(-1)
  )
}

function entregas(s: RaffleListItem): string {
  if (s.drawnCount === 0) return 'Aún no empieza'
  const pendientes = s.drawnCount - s.redeemedCount
  return `${s.redeemedCount} ${s.redeemedCount === 1 ? 'entregado' : 'entregados'}, ${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}`
}

function ProximoSorteo({ sorteo, onEjecutar }: { sorteo: RaffleListItem; onEjecutar: () => void }) {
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
                      'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold',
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

export function SorteoDashboardPage() {
  const { data } = useRaffleList()
  const canWrite = useCan(ROLES.rafflesWrite)
  const [showNuevoModal, setShowNuevoModal] = useState(false)
  const [sorteoParaEjecutar, setSorteoParaEjecutar] = useState<RaffleListItem | null>(null)

  const sorteos = data?.items ?? []
  const proximoSorteo = elegirProximo(sorteos)
  const otros = sorteos.filter((s) => s.raffleId !== proximoSorteo?.raffleId).slice(0, 5)
  const navigate = useNavigate()

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Inicio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Tu próximo sorteo y lo que le falta.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => setShowNuevoModal(true)}
          disabled={!canWrite.allowed}
          title={canWrite.title}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold max-lg:hidden"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Nuevo sorteo
        </Button>
      </div>

      {proximoSorteo && (
        <ProximoSorteo
          sorteo={proximoSorteo}
          onEjecutar={() => setSorteoParaEjecutar(proximoSorteo)}
        />
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground">
            {proximoSorteo ? 'Otros sorteos y entregas' : 'Sorteos y entregas'}
          </h2>
          <FeatureGate featureKey="sorteo.raffles">
            <Link
              to="/sorteo/sorteos"
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-brand hover:bg-brand/10 dark:text-brand-accent"
            >
              Ver todos ({data?.total ?? 0})
            </Link>
          </FeatureGate>
        </div>

        {otros.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            <p>
              {proximoSorteo ? 'No hay otros sorteos.' : 'No hay sorteos configurados todavía.'}
            </p>
          </Card>
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-xs font-semibold text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Sorteo</th>
                  <th className="px-5 py-3 max-sm:hidden">Premios sorteados</th>
                  <th className="px-5 py-3 max-md:hidden">Entregas</th>
                  <th className="px-5 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {otros.map((sorteo) => (
                  <tr key={sorteo.raffleId}>
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/sorteo/sorteos/${sorteo.eventId}`}
                        className="font-semibold text-foreground hover:text-brand dark:hover:text-brand-accent"
                      >
                        {sorteo.eventName}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(sorteo.eventStartDate)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 max-sm:hidden">
                      {sorteo.drawnCount} de {sorteo.prizeCount}
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground max-md:hidden">
                      {entregas(sorteo)}
                    </td>
                    <td className="px-5 py-3.5">
                      <EstadoSorteoBadge estado={sorteo.state} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      {/* Modal Nuevo Sorteo */}
      {showNuevoModal && (
        <NuevoSorteoModal
          onClose={() => setShowNuevoModal(false)}
          onCreated={(eventId) => navigate(`/sorteo/sorteos/${eventId}`)}
        />
      )}

      {/* Modal Iniciar Sorteo desde el Dashboard */}
      {sorteoParaEjecutar && (
        <IniciarSorteoModal
          eventId={sorteoParaEjecutar.eventId}
          subtitulo={sorteoParaEjecutar.eventName}
          textoBotonAccion="Iniciar Sorteo en Vivo"
          onClose={() => setSorteoParaEjecutar(null)}
          onLaunch={(modoPantalla) => {
            const targetUrl = `/sorteo/sorteos/${sorteoParaEjecutar.eventId}/ejecutar`
            setSorteoParaEjecutar(null)
            // La otra ventana es la pantalla del público; sin consola abierta se queda en espera.
            if (modoPantalla === 'proyector') {
              window.open(
                rutaProyector(sorteoParaEjecutar.eventId),
                'sorteo360-proyector',
                'width=1366,height=768',
              )
            }
            navigate(targetUrl)
          }}
        />
      )}
    </div>
  )
}
