import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Building2, LogOut } from 'lucide-react'
import { salirDeCuenta, useCuentaActiva } from '@/auth/cuentaActiva'

/** Fija arriba mientras `platform-admin` trabaja dentro de la cuenta de un cliente. */
export function CuentaActivaBanner() {
  const cuenta = useCuentaActiva()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  if (!cuenta) return null

  const salir = () => {
    salirDeCuenta()
    queryClient.clear()
    navigate('/admin/clientes')
  }

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-3 bg-brand-deep px-4 py-2 text-xs font-semibold text-white"
    >
      <Building2 className="h-4 w-4 shrink-0" aria-hidden />
      <span>
        Estás en la cuenta de <strong>{cuenta.name}</strong>. Lo que crees queda a su nombre.
      </span>
      <button
        type="button"
        onClick={salir}
        className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden /> Salir
      </button>
    </div>
  )
}
