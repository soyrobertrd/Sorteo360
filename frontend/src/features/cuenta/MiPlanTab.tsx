import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Building2, Check, Copy, Crown, Landmark, XCircle } from 'lucide-react'
import type { PlanKey } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Field, TextInput } from '@/components/ui/Field'
import { errorMessage } from '@/lib/errorMessage'
import { formatDate } from '@/lib/format'
import { planRequestStatusLabel } from '@/lib/labels'
import {
  useAccountPlanRequests,
  useCancelPlanRequest,
  useCreatePlanRequest,
  useCurrentAccount,
} from './hooks'
import { formatDop, PAID_PLANS } from './planes'

function statusBadgeVariant(status: string): 'emerald' | 'amber' | 'rose' | 'slate' {
  if (status === 'approved') return 'emerald'
  if (status === 'pending') return 'amber'
  if (status === 'rejected') return 'rose'
  return 'slate'
}

function limitLabel(value: number | null, suffix: string): string {
  return value === null ? 'Sin tope' : `${value.toLocaleString('es-DO')} ${suffix}`
}

export function MiPlanTab() {
  const { data: account, isLoading: loadingAccount, error: accountError } = useCurrentAccount()
  const {
    data: planData,
    isLoading: loadingRequests,
    error: requestsError,
  } = useAccountPlanRequests()
  const createMutation = useCreatePlanRequest()
  const cancelMutation = useCancelPlanRequest()

  const [selectedPlan, setSelectedPlan] = useState<Exclude<PlanKey, 'free'>>('basic')
  const [transferReference, setTransferReference] = useState('')
  const [cancelId, setCancelId] = useState<string | null>(null)

  if (loadingAccount || loadingRequests) {
    return <Spinner />
  }

  if (accountError || requestsError) {
    return <ErrorNote error={accountError ?? requestsError} />
  }

  if (!account || !planData) return null

  const pendingRequest = planData.requests.find((r) => r.status === 'pending') ?? null

  const copyAccountNumber = async () => {
    try {
      await navigator.clipboard.writeText(planData.bankTransfer.accountNumber)
      toast.success('Número de cuenta copiado')
    } catch {
      toast.error('No se pudo copiar el número de cuenta')
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    createMutation.mutate(
      {
        plan: selectedPlan,
        transferReference: transferReference.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success('Solicitud de plan enviada')
          setTransferReference('')
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    )
  }

  const handleConfirmCancel = () => {
    if (!cancelId) return
    cancelMutation.mutate(cancelId, {
      onSuccess: () => {
        toast.success('Solicitud cancelada')
        setCancelId(null)
      },
      onError: (err) => {
        toast.error(errorMessage(err))
        setCancelId(null)
      },
    })
  }

  return (
    <div className="space-y-6">
      {/* Plan vigente y uso */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Plan actual
            </p>
            <h2 className="mt-1 flex items-center gap-2 font-sans text-2xl font-extrabold text-slate-900 dark:text-white">
              <Crown className="h-6 w-6 text-brand-deep dark:text-blue-400" />
              {account.planName}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Cuenta: <strong className="text-slate-700 dark:text-slate-200">{account.name}</strong>
              {account.planExpiresAt && (
                <>
                  {' '}
                  · Vigente hasta{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {formatDate(account.planExpiresAt)}
                  </strong>
                </>
              )}
            </p>
          </div>
          <Badge variant={account.status === 'Active' ? 'emerald' : 'amber'}>
            {account.status === 'Active' ? 'Activa' : account.status}
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Participantes por sorteo
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
              {limitLabel(account.limits.maxParticipantsPerRaffle, 'participantes')}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Sorteos este mes
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
              {account.limits.maxMonthlyRaffles !== null
                ? `${account.usage.monthlyRafflesCreated} de ${account.limits.maxMonthlyRaffles}`
                : `${account.usage.monthlyRafflesCreated} (sin tope)`}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Sorteos activos
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
              {account.limits.maxActiveRaffles !== null
                ? `${account.usage.activeRaffles} de ${account.limits.maxActiveRaffles}`
                : `${account.usage.activeRaffles} (sin tope)`}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Usuarios</p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
              {account.limits.maxUsers !== null
                ? `${account.usage.users} de ${account.limits.maxUsers}`
                : `${account.usage.users} (sin tope)`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1 text-xs">
          <Badge variant={account.features.projector ? 'emerald' : 'slate'}>
            {account.features.projector ? 'Proyector incluido' : 'Sin proyector'}
          </Badge>
          <Badge variant={account.features.branding ? 'emerald' : 'slate'}>
            {account.features.branding ? 'Marca propia incluida' : 'Sin marca propia'}
          </Badge>
          <Badge variant={account.features.api ? 'emerald' : 'slate'}>
            {account.features.api ? 'API / Webhooks incluidos' : 'Sin API'}
          </Badge>
        </div>
      </Card>

      {/* Solicitud pendiente o formulario para pedir cambio de plan */}
      {pendingRequest ? (
        <Card className="p-5 sm:p-6 space-y-4 border-amber-200 dark:border-amber-800/60">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Badge variant="amber">Solicitud pendiente</Badge>
              <h3 className="mt-2 font-sans text-lg font-extrabold text-slate-900 dark:text-white">
                Plan {pendingRequest.requestedPlanName} ({formatDop(pendingRequest.monthlyPriceDop)}
                /mes)
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Enviada el {formatDate(pendingRequest.requestedAt)}
                {pendingRequest.transferReference && (
                  <>
                    {' '}
                    · Referencia: <strong>{pendingRequest.transferReference}</strong>
                  </>
                )}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCancelId(pendingRequest.id)}
              disabled={cancelMutation.isPending}
              className="text-rose-700 border-rose-200 hover:bg-rose-50 dark:text-rose-300 dark:border-rose-800"
            >
              <XCircle className="mr-1.5 h-4 w-4" />
              Cancelar solicitud
            </Button>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Tu solicitud está en revisión. Una vez confirmada la transferencia bancaria, activaremos
            el plan automáticamente.
          </p>
        </Card>
      ) : (
        <Card className="p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="font-sans text-lg font-extrabold text-slate-900 dark:text-white">
              Cambiar o subir de plan
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Elige el plan que necesitas, realiza la transferencia con los datos de abajo y envíanos
              la referencia para activarlo.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {PAID_PLANS.map((plan) => {
                const selected = selectedPlan === plan.key
                const isCurrent = account.plan === plan.key
                return (
                  <button
                    key={plan.key}
                    type="button"
                    onClick={() => setSelectedPlan(plan.key as Exclude<PlanKey, 'free'>)}
                    className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-brand-deep bg-blue-50/60 ring-1 ring-brand-deep dark:border-blue-400 dark:bg-blue-950/40'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-base font-extrabold text-slate-900 dark:text-white">
                        {plan.displayName}
                      </span>
                      {isCurrent ? (
                        <Badge variant="emerald">Actual</Badge>
                      ) : selected ? (
                        <Check className="h-4 w-4 text-brand-deep dark:text-blue-400" />
                      ) : null}
                    </div>
                    <p className="mt-1 text-lg font-black text-brand-deep dark:text-blue-300">
                      {formatDop(plan.monthlyPriceDop)}
                      <span className="text-xs font-normal text-slate-500"> / mes</span>
                    </p>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                      {plan.description}
                    </p>
                  </button>
                )
              })}
            </div>

            <Field
              label="Referencia de transferencia (opcional)"
              hint="Número de comprobante o referencia bancaria si ya realizaste el pago."
            >
              <TextInput
                value={transferReference}
                onChange={(e) => setTransferReference(e.target.value)}
                placeholder="Ej. TRF-2026-00481"
                maxLength={120}
              />
            </Field>

            <div className="flex justify-end">
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Enviando solicitud…' : 'Solicitar cambio de plan'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Datos para transferencia bancaria */}
      <Card className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Landmark className="h-5 w-5 text-brand-deep dark:text-blue-400" />
          <h3 className="font-sans text-base font-extrabold text-slate-900 dark:text-white">
            Datos para transferencia bancaria
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">Banco</p>
            <p className="font-bold text-slate-900 dark:text-white">
              {planData.bankTransfer.bankName}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Titular</p>
            <p className="font-bold text-slate-900 dark:text-white">
              {planData.bankTransfer.accountHolder}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Número de cuenta</p>
            <div className="mt-0.5 flex items-center gap-2">
              <code className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                {planData.bankTransfer.accountNumber}
              </code>
              <Button type="button" variant="outline" size="sm" onClick={copyAccountNumber}>
                <Copy className="mr-1 h-3.5 w-3.5" />
                Copiar
              </Button>
            </div>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Tipo de cuenta</p>
            <p className="font-bold text-slate-900 dark:text-white">
              {planData.bankTransfer.accountType}
            </p>
          </div>
          {planData.bankTransfer.taxId && (
            <div>
              <p className="text-slate-500 dark:text-slate-400">RNC</p>
              <p className="font-bold text-slate-900 dark:text-white">
                {planData.bankTransfer.taxId}
              </p>
            </div>
          )}
        </div>
        {planData.bankTransfer.instructions && (
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            {planData.bankTransfer.instructions}
          </p>
        )}
      </Card>

      {/* Historial de solicitudes */}
      {planData.requests.length > 0 && (
        <Card className="p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-slate-500" />
            <h3 className="font-sans text-base font-extrabold text-slate-900 dark:text-white">
              Historial de solicitudes
            </h3>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {planData.requests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    Plan {req.requestedPlanName} ({formatDop(req.monthlyPriceDop)}/mes)
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Solicitado el {formatDate(req.requestedAt)}
                    {req.transferReference && ` · Ref: ${req.transferReference}`}
                    {req.rejectionReason && ` · Motivo: ${req.rejectionReason}`}
                    {req.paidPeriodEnd && ` · Hasta ${formatDate(req.paidPeriodEnd)}`}
                  </p>
                </div>
                <Badge variant={statusBadgeVariant(req.status)}>
                  {planRequestStatusLabel[req.status] ?? req.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      {cancelId && (
        <ConfirmDialog
          title="Cancelar solicitud de plan"
          confirmLabel="Sí, cancelar"
          destructive
          onConfirm={handleConfirmCancel}
          onCancel={() => setCancelId(null)}
        >
          ¿Seguro que deseas cancelar esta solicitud pendiente? Podrás enviar una nueva cuando
          quieras.
        </ConfirmDialog>
      )}
    </div>
  )
}
