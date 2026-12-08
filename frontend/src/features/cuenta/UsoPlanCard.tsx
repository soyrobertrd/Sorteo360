import { Link } from 'react-router-dom'
import { Crown, ArrowRight } from 'lucide-react'
import { useCurrentAccount } from './hooks'

interface UsoPlanCardProps {
  /** Si se pasa, muestra también el conteo de participantes del sorteo actual contra el tope del plan. */
  participantCount?: number
}

/**
 * Resumen compacto del plan vigente y el uso actual (`GET /v1/account`).
 * Muestra los topes que aplican al plan (por ejemplo "18 de 25 participantes",
 * "1 de 1 sorteo este mes") y un enlace directo a "Mi plan".
 */
export function UsoPlanCard({ participantCount }: UsoPlanCardProps) {
  const { data: account } = useCurrentAccount()
  if (!account) return null

  const items: Array<{ label: string; value: string; warning?: boolean }> = []

  if (participantCount !== undefined && account.limits.maxParticipantsPerRaffle !== null) {
    const max = account.limits.maxParticipantsPerRaffle
    items.push({
      label: 'Participantes',
      value: `${participantCount} de ${max} participantes`,
      warning: participantCount >= max,
    })
  }

  if (account.limits.maxMonthlyRaffles !== null) {
    const used = account.usage.monthlyRafflesCreated
    const max = account.limits.maxMonthlyRaffles
    items.push({
      label: 'Sorteos del mes',
      value: `${used} de ${max} ${max === 1 ? 'sorteo' : 'sorteos'} este mes`,
      warning: used >= max,
    })
  }

  if (account.limits.maxActiveRaffles !== null) {
    const used = account.usage.activeRaffles
    const max = account.limits.maxActiveRaffles
    items.push({
      label: 'Sorteos activos',
      value: `${used} de ${max} activos`,
      warning: used >= max,
    })
  }

  if (account.limits.maxUsers !== null) {
    const used = account.usage.users
    const max = account.limits.maxUsers
    items.push({
      label: 'Usuarios',
      value: `${used} de ${max} ${max === 1 ? 'usuario' : 'usuarios'}`,
      warning: used >= max,
    })
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
          <Crown className="h-3.5 w-3.5 text-brand-deep dark:text-blue-400" />
          Plan {account.planName}
        </span>
        {items.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            {items.map((item) => (
              <span
                key={item.label}
                className={
                  item.warning
                    ? 'rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800'
                    : 'rounded-md bg-slate-50 px-2 py-0.5 font-medium text-slate-700 border border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700'
                }
              >
                {item.value}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Sin topes de participantes ni sorteos.
          </span>
        )}
      </div>

      <Link
        to="/configuracion?tab=plan"
        className="inline-flex items-center gap-1 text-xs font-bold text-brand-deep hover:underline dark:text-blue-400"
      >
        Mi plan <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  )
}
