import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import type { RaffleListItem } from '@/api/types'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { FeatureGate } from '@/features/admin/FeatureGate'
import { formatDate } from '@/lib/format'
import { useRaffleList } from './hooks'
import { ProximoSorteo } from './components/ProximoSorteo'
import { elegirProximo } from './components/proximo'
import { rutaProyector } from './proyeccion'
import { EstadoSorteoBadge } from './components/EstadoSorteoBadge'
import { NuevoSorteoModal } from './components/NuevoSorteoModal'
import { IniciarSorteoModal } from './components/IniciarSorteoModal'

function entregas(s: RaffleListItem): string {
  if (s.drawnCount === 0) return 'Aún no empieza'
  const pendientes = s.drawnCount - s.redeemedCount
  return `${s.redeemedCount} ${s.redeemedCount === 1 ? 'entregado' : 'entregados'}, ${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}`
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
