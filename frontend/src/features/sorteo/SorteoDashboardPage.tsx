import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Calendar, Play, Plus } from 'lucide-react'
import {
  IconoGanador,
  IconoParticipantes,
  IconoPremio,
  IconoRuleta,
} from '@/components/icons/sorteo360'
import { StatCard } from '@/components/ui/StatCard'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import type { RaffleListItem } from '@/api/types'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { FeatureGate } from '@/features/admin/FeatureGate'
import { formatDate } from '@/lib/format'
import { useRaffleList, useRaffleTotals } from './hooks'
import { EstadoSorteoBadge } from './components/EstadoSorteoBadge'
import { NuevoSorteoModal } from './components/NuevoSorteoModal'
import { IniciarSorteoModal } from './components/IniciarSorteoModal'

export function SorteoDashboardPage() {
  const { data } = useRaffleList()
  const { data: totals } = useRaffleTotals()
  const canWrite = useCan(ROLES.rafflesWrite)
  const canDraw = useCan(ROLES.rafflesDraw)
  const [showNuevoModal, setShowNuevoModal] = useState(false)
  const [sorteoParaEjecutar, setSorteoParaEjecutar] = useState<RaffleListItem | null>(null)

  const sorteos = data?.items ?? []
  const sorteosRecientes = sorteos.slice(0, 5)

  // Encontrar el sorteo en progreso, o si no el primer borrador
  const proximoSorteo =
    sorteos.find((s) => s.state === 'in_progress') || sorteos.find((s) => s.state === 'draft')

  const navigate = useNavigate()

  const proximoProgreso =
    proximoSorteo && proximoSorteo.prizeCount > 0
      ? Math.min(100, Math.round((proximoSorteo.drawnCount / proximoSorteo.prizeCount) * 100))
      : 0

  return (
    <div className="space-y-6">
      {/* Header institucional con botón "+ Nuevo Sorteo" en la esquina superior derecha */}
      <div className="flex flex-col gap-4 pb-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand dark:text-brand-accent">
            Resumen operativo
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px] dark:text-white">
            Sorteos en vivo
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Organiza tus sorteos, controla la entrada en puerta y sigue las entregas desde aquí.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Button
            onClick={() => setShowNuevoModal(true)}
            disabled={!canWrite.allowed}
            title={canWrite.title}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-(--brand-primary-contrast) shadow-sm transition-all hover:bg-brand-deep hover:shadow"
          >
            <Plus className="h-4 w-4 stroke-[2.4]" aria-hidden />
            Nuevo sorteo
          </Button>
        </div>
      </div>

      {/* Próximo sorteo listo para ejecutar — Hero banner inspirado en RaffleHub */}
      {proximoSorteo && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-deep via-brand to-brand/90 p-5 text-white shadow-md sm:p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-accent/25 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-white/10 blur-3xl"
          />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm ring-1 ring-white/25">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      proximoSorteo.state === 'in_progress'
                        ? 'animate-pulse bg-emerald-300'
                        : 'bg-brand-accent'
                    }`}
                  />
                  {proximoSorteo.state === 'in_progress' ? 'En curso ahora' : 'Listo para ejecutar'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80">
                  <Calendar className="h-3.5 w-3.5" aria-hidden />
                  {formatDate(proximoSorteo.eventStartDate)}
                </span>
              </div>

              <h2 className="truncate font-sans text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {proximoSorteo.eventName}
              </h2>

              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/85 sm:text-sm">
                <span className="tabular-nums font-medium">
                  {proximoSorteo.prizeCount}{' '}
                  {proximoSorteo.prizeCount === 1 ? 'premio configurado' : 'premios configurados'}
                </span>
                <span aria-hidden className="text-white/40">
                  ·
                </span>
                <span className="tabular-nums font-medium">
                  {proximoSorteo.drawnCount}{' '}
                  {proximoSorteo.drawnCount === 1 ? 'ganador sorteado' : 'ganadores sorteados'}
                </span>
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
              {/* Tarjeta glass de progreso */}
              <div className="min-w-[148px] rounded-xl bg-white/12 px-4 py-2.5 backdrop-blur-md ring-1 ring-white/20">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[11px] font-medium text-white/75">Avance</span>
                  <span className="font-sans text-sm font-bold tabular-nums text-white">
                    {proximoProgreso}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-brand-accent transition-all duration-500"
                    style={{ width: `${proximoProgreso}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link to={`/sorteo/sorteos/${proximoSorteo.eventId}`}>
                  <Button
                    variant="outline"
                    className="cursor-pointer rounded-xl border-white/30 bg-white/10 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20 hover:text-white"
                  >
                    Ver detalles
                  </Button>
                </Link>
                <Button
                  onClick={() => setSorteoParaEjecutar(proximoSorteo)}
                  disabled={!canDraw.allowed}
                  title={canDraw.title}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-brand-deep shadow-sm transition-all hover:bg-white/95 hover:shadow"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
                  Ejecutar en vivo
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Métricas */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Sorteos"
          value={totals?.raffles ?? 0}
          icon={IconoRuleta}
          color="teal"
          hint={`${totals?.active ?? 0} en progreso`}
        />
        <StatCard
          label="Premios"
          value={totals?.prizes ?? 0}
          icon={IconoPremio}
          color="amber"
          hint={`${totals?.redeemed ?? 0} entregados`}
        />
        <StatCard
          label="Ganadores"
          value={totals?.winners ?? 0}
          icon={IconoGanador}
          color="emerald"
          hint="Premios adjudicados"
        />
        <StatCard
          label="Participantes calificados"
          value={totals?.qualifiedParticipants ?? 0}
          icon={IconoParticipantes}
          color="blue"
          hint="Listos en padrón"
        />
      </div>

      {/* Sorteos recientes — Tabla estructurada estilo Blomstra CRM */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Sorteos recientes
            </h3>
          </div>
          <FeatureGate featureKey="sorteo.raffles">
            <Link
              to="/sorteo/sorteos"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-brand transition-colors hover:bg-brand/10 dark:text-brand-accent"
            >
              Ver todos ({data?.total ?? 0})
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </FeatureGate>
        </div>

        {sorteosRecientes.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            <p>No hay sorteos configurados todavía.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            {/* Cabecera de columnas en escritorio */}
            <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto_auto] items-center gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 md:grid dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <span>Sorteo</span>
              <span>Fecha</span>
              <span>Progreso</span>
              <span>Estado</span>
              <span className="text-right">Acción</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sorteosRecientes.map((sorteo) => {
                const pct =
                  sorteo.prizeCount > 0
                    ? Math.min(100, Math.round((sorteo.drawnCount / sorteo.prizeCount) * 100))
                    : 0
                return (
                  <div
                    key={sorteo.raffleId}
                    className="grid grid-cols-1 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50/80 md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto_auto] md:gap-4 md:px-5 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/sorteo/sorteos/${sorteo.eventId}`}
                        className="block truncate text-sm font-semibold text-slate-900 transition-colors hover:text-brand dark:text-slate-100 dark:hover:text-brand-accent"
                      >
                        {sorteo.eventName}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums md:hidden dark:text-slate-400">
                        {formatDate(sorteo.eventStartDate)} · {sorteo.drawnCount}/
                        {sorteo.prizeCount} {sorteo.prizeCount === 1 ? 'premio' : 'premios'}
                      </p>
                    </div>

                    <div className="hidden text-xs font-medium text-slate-600 tabular-nums md:block dark:text-slate-400">
                      {formatDate(sorteo.eventStartDate)}
                    </div>

                    <div className="hidden items-center gap-2.5 md:flex">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-brand transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                        {sorteo.drawnCount}/{sorteo.prizeCount}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 md:contents">
                      <div>
                        <EstadoSorteoBadge estado={sorteo.state} />
                      </div>
                      <Link
                        to={`/sorteo/sorteos/${sorteo.eventId}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-brand/40 hover:text-brand dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-brand/50 dark:hover:text-brand-accent"
                      >
                        Detalles
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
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
            if (modoPantalla === 'proyector') {
              window.open(targetUrl, '_blank', 'noopener,noreferrer,width=1366,height=768')
            } else {
              navigate(targetUrl)
            }
          }}
        />
      )}
    </div>
  )
}
