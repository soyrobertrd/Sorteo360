import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { api } from '@/api'
import { Spinner } from '@/components/ui/Feedback'
import { useEvento } from '@/features/eventos/hooks'
import { CredencialesProveedor } from './components/CredencialesProveedor'

/** `/credenciales/:eventId/:vendorId`: las credenciales de un proveedor para imprimir o guardar en PDF. */
export function CredencialesProveedorPage() {
  const { eventId = '', vendorId = '' } = useParams<{ eventId: string; vendorId: string }>()
  const { data: evento } = useEvento(eventId)
  const { data: proveedores } = useQuery({
    queryKey: ['proveedores', eventId],
    queryFn: () => api.listVendors(eventId),
  })
  const { data: personal, isLoading } = useQuery({
    queryKey: ['personal-proveedor', eventId, vendorId],
    queryFn: () => api.listVendorStaff(eventId, vendorId),
  })
  const { data: franjas } = useQuery({
    queryKey: ['franjas', eventId],
    queryFn: () => api.listVendorWindows(eventId),
  })
  const proveedor = proveedores?.find((v) => v.id === vendorId)
  if (isLoading || !proveedor) return <Spinner label="Cargando credenciales…" />
  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <h1 className="text-xl font-black">Credenciales de {proveedor.name}</h1>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1 rounded-lg bg-brand px-4 py-2 font-bold text-(--brand-primary-contrast)"
        >
          <Printer className="h-4 w-4" aria-hidden /> Imprimir o guardar PDF
        </button>
      </div>
      <CredencialesProveedor
        evento={evento?.name ?? 'Evento'}
        proveedor={proveedor.name}
        personal={personal ?? []}
        franjas={franjas ?? []}
        franjasProveedor={proveedor.windowIds}
      />
    </main>
  )
}
