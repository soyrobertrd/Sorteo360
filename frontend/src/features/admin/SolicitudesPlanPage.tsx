import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, CreditCard, XCircle } from 'lucide-react'
import type { PlanRequest, PlanRequestStatus } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import {
  useAdminPlanRequests,
  useApprovePlanRequest,
  useRejectPlanRequest,
} from '@/features/cuenta/hooks'
import { formatDop } from '@/features/cuenta/planes'
import { errorMessage } from '@/lib/errorMessage'
import { formatDate } from '@/lib/format'
import { planRequestStatusLabel } from '@/lib/labels'

const STATUS_FILTERS: Array<{ value: PlanRequestStatus | ''; label: string }> = [
  { value: 'pending', label: 'Pendientes' },
  { value: 'approved', label: 'Aprobadas' },
  { value: 'rejected', label: 'Rechazadas' },
  { value: 'cancelled', label: 'Canceladas' },
  { value: '', label: 'Todas' },
]

function statusBadgeVariant(status: string): 'emerald' | 'amber' | 'rose' | 'slate' {
  if (status === 'approved') return 'emerald'
  if (status === 'pending') return 'amber'
  if (status === 'rejected') return 'rose'
  return 'slate'
}

function defaultPeriodDates(): { start: string; end: string } {
  const now = new Date()
  const end = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
  return {
    start: now.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  }
}

/** `/admin/planes`: aprobar o rechazar solicitudes de cambio de plan (`platform-admin`). */
export function SolicitudesPlanPage() {
  const [statusFilter, setStatusFilter] = useState<PlanRequestStatus | ''>('pending')
  const { data: requests = [], isLoading, error } = useAdminPlanRequests(statusFilter || undefined)
  const approveMutation = useApprovePlanRequest()
  const rejectMutation = useRejectPlanRequest()

  const [approving, setApproving] = useState<PlanRequest | null>(null)
  const [periodStart, setPeriodStart] = useState('')
  const [periodEnd, setPeriodEnd] = useState('')

  const [rejecting, setRejecting] = useState<PlanRequest | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const openApprove = (req: PlanRequest) => {
    const defaults = defaultPeriodDates()
    setPeriodStart(defaults.start)
    setPeriodEnd(defaults.end)
    setApproving(req)
  }

  const handleApprove = (e: FormEvent) => {
    e.preventDefault()
    if (!approving) return
    approveMutation.mutate(
      {
        id: approving.id,
        body: {
          paidPeriodStart: periodStart ? new Date(`${periodStart}T00:00:00Z`).toISOString() : null,
          paidPeriodEnd: periodEnd ? new Date(`${periodEnd}T23:59:59Z`).toISOString() : null,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            `Plan ${approving.requestedPlanName} activado para ${approving.accountName}`,
          )
          setApproving(null)
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    )
  }

  const handleReject = (e: FormEvent) => {
    e.preventDefault()
    if (!rejecting) return
    const reason = rejectReason.trim()
    if (!reason) {
      toast.error('Indica el motivo del rechazo')
      return
    }
    rejectMutation.mutate(
      { id: rejecting.id, body: { reason } },
      {
        onSuccess: () => {
          toast.success('Solicitud rechazada')
          setRejecting(null)
          setRejectReason('')
        },
        onError: (err) => toast.error(errorMessage(err)),
      },
    )
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[{ label: 'Administración', to: '/admin' }, { label: 'Solicitudes de plan' }]}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-sans text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            <CreditCard className="h-7 w-7 text-brand-deep dark:text-blue-400" />
            <span>Solicitudes de plan</span>
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            Confirma transferencias para activar planes pagados o rechaza solicitudes con motivo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value || 'all'}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === f.value
                  ? 'bg-brand-deep text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : error ? (
        <ErrorNote error={error} />
      ) : requests.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No hay solicitudes de plan en este estado.
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <Card key={req.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-sans text-base font-extrabold text-slate-900 dark:text-white">
                    {req.accountName}
                  </h2>
                  <Badge variant={statusBadgeVariant(req.status)}>
                    {planRequestStatusLabel[req.status] ?? req.status}
                  </Badge>
                </div>
                <p className="text-sm font-semibold text-brand-deep dark:text-blue-300">
                  Plan {req.requestedPlanName} ({formatDop(req.monthlyPriceDop)}/mes)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Solicitado el {formatDate(req.requestedAt)}
                  {req.requesterEmail && ` · ${req.requesterEmail}`}
                  {req.transferReference && ` · Ref: ${req.transferReference}`}
                </p>
                {req.paidPeriodStart && req.paidPeriodEnd && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    Período pagado: {formatDate(req.paidPeriodStart)} al{' '}
                    {formatDate(req.paidPeriodEnd)}
                  </p>
                )}
                {req.rejectionReason && (
                  <p className="text-xs text-rose-700 dark:text-rose-300">
                    Motivo de rechazo: {req.rejectionReason}
                  </p>
                )}
              </div>

              {req.status === 'pending' && (
                <div className="flex items-center gap-2 shrink-0">
                  <Button type="button" size="sm" onClick={() => openApprove(req)}>
                    <CheckCircle2 className="mr-1.5 h-4 w-4" />
                    Aprobar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setRejectReason('')
                      setRejecting(req)
                    }}
                    className="text-rose-700 border-rose-200 hover:bg-rose-50 dark:text-rose-300 dark:border-rose-800"
                  >
                    <XCircle className="mr-1.5 h-4 w-4" />
                    Rechazar
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {approving && (
        <Modal
          title={`Aprobar plan ${approving.requestedPlanName}`}
          onClose={() => setApproving(null)}
        >
          <form onSubmit={handleApprove} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Se activará el plan <strong>{approving.requestedPlanName}</strong> para{' '}
              <strong>{approving.accountName}</strong>.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Inicio del período pagado">
                <TextInput
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  required
                />
              </Field>
              <Field label="Fin del período pagado">
                <TextInput
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  required
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setApproving(null)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={approveMutation.isPending}>
                {approveMutation.isPending ? 'Aprobando…' : 'Confirmar y activar plan'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {rejecting && (
        <Modal
          title={`Rechazar solicitud de ${rejecting.accountName}`}
          onClose={() => setRejecting(null)}
        >
          <form onSubmit={handleReject} className="space-y-4">
            <Field label="Motivo del rechazo">
              <TextArea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Ej. No se encontró la transferencia con esa referencia."
                rows={3}
                required
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRejecting(null)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={rejectMutation.isPending}>
                {rejectMutation.isPending ? 'Rechazando…' : 'Rechazar solicitud'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
