import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Inbox } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/api'
import type { DemoRequest, DemoRequestStatus } from '@/api/types'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { errorMessage } from '@/lib/errorMessage'
import { exportToExcel } from '@/lib/exportUtils'
import { formatDateTime } from '@/lib/format'
import { demoRequestStatusLabel } from '@/lib/labels'
import { fechaCorta } from '@/features/sorteo/proveedores'

const clave = ['demo-requests'] as const
const FILTROS: (DemoRequestStatus | 'all')[] = ['new', 'contacted', 'closed', 'all']

/**
 * `/admin/demos` (`platform-admin`): las solicitudes del formulario "Solicitar una demo" del
 * landing. Se marca cuando ya se contactó a la persona y cuando se cierra.
 */
export function SolicitudesDemoPage() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: clave,
    queryFn: () => api.listDemoRequests(),
  })
  const [filtro, setFiltro] = useState<DemoRequestStatus | 'all'>('new')
  const estado = useMutation({
    mutationFn: ({ d, status }: { d: DemoRequest; status: DemoRequestStatus }) =>
      api.setDemoRequestStatus(d.id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clave }),
    onError: (e) => toast.error(errorMessage(e)),
  })
  const filas = (data ?? []).filter((d) => filtro === 'all' || d.status === filtro)
  const cuenta = (s: DemoRequestStatus | 'all') =>
    (data ?? []).filter((d) => s === 'all' || d.status === s).length

  const exportar = () =>
    exportToExcel(
      'solicitudes-demo',
      'Solicitudes',
      [
        { header: 'Fecha', accessor: (d) => formatDateTime(d.createdAt) },
        { header: 'Nombre', accessor: (d) => d.fullName },
        { header: 'Empresa', accessor: (d) => d.company },
        { header: 'Correo', accessor: (d) => d.email },
        { header: 'Teléfono', accessor: (d) => d.phone ?? '' },
        { header: 'Tipo de evento', accessor: (d) => d.eventType ?? '' },
        {
          header: 'Fecha del evento',
          accessor: (d) => (d.eventDate ? fechaCorta(d.eventDate) : ''),
        },
        { header: 'Personas', accessor: (d) => d.attendees ?? '' },
        { header: 'Mensaje', accessor: (d) => d.message ?? '' },
        { header: 'Estado', accessor: (d) => demoRequestStatusLabel[d.status] },
      ],
      filas,
    )

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[{ label: 'Administración', to: '/admin' }, { label: 'Solicitudes de demo' }]}
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="flex items-center gap-2.5 font-sans text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          <Inbox className="h-7 w-7 text-brand" aria-hidden /> Solicitudes de demo
        </h1>
        <Button type="button" variant="outline" disabled={filas.length === 0} onClick={exportar}>
          <Download className="mr-1.5 h-4 w-4" aria-hidden /> Exportar
        </Button>
      </div>

      <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Button
            key={f}
            type="button"
            size="sm"
            variant={filtro === f ? 'default' : 'outline'}
            aria-pressed={filtro === f}
            onClick={() => setFiltro(f)}
          >
            {f === 'all' ? 'Todas' : demoRequestStatusLabel[f]} ({cuenta(f)})
          </Button>
        ))}
      </div>

      {isLoading ? (
        <Spinner label="Cargando solicitudes…" />
      ) : error != null ? (
        <ErrorNote error={error} />
      ) : filas.length === 0 ? (
        <Card className="border border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800">
          No hay solicitudes en esta vista.
        </Card>
      ) : (
        <ul className="space-y-3">
          {filas.map((d) => (
            <li key={d.id}>
              <Card className="space-y-2 border border-slate-200 p-4 text-sm dark:border-slate-800">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {d.fullName} · {d.company}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      <a className="text-brand underline" href={`mailto:${d.email}`}>
                        {d.email}
                      </a>
                      {d.phone && ` · ${d.phone}`}
                    </p>
                  </div>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(d.createdAt)} · {demoRequestStatusLabel[d.status]}
                  </p>
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  {[
                    d.eventType,
                    d.eventDate && `para el ${fechaCorta(d.eventDate)}`,
                    d.attendees && `${d.attendees} personas`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {d.message && <p className="whitespace-pre-line">{d.message}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  {d.status !== 'contacted' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => estado.mutate({ d, status: 'contacted' })}
                    >
                      Marcar contactada
                    </Button>
                  )}
                  {d.status !== 'closed' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => estado.mutate({ d, status: 'closed' })}
                    >
                      Cerrar
                    </Button>
                  )}
                  {d.status !== 'new' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => estado.mutate({ d, status: 'new' })}
                    >
                      Volver a nueva
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
