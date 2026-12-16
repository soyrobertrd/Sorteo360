import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/api'
import { Button } from '@/components/ui/Button'
import { ErrorNote } from '@/components/ui/Feedback'
import { disenoDePlantilla } from '../diseno'

/**
 * Para el soporte de la plataforma, que sortea desde su propia cuenta: copia al sorteo el diseño y
 * la pantalla a la medida de la plantilla de un cliente. No toca la cuenta del cliente.
 */
export function DisenoDeClienteSelector({
  canEdit,
  onAplicar,
}: {
  canEdit: boolean
  onAplicar: (displaySettings: Record<string, unknown>) => void
}) {
  const { data: clientes } = useQuery({
    queryKey: ['platform-accounts'],
    queryFn: () => api.listPlatformAccounts(),
  })
  const [clienteId, setClienteId] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [cargando, setCargando] = useState(false)

  const aplicar = async () => {
    setCargando(true)
    setError(null)
    try {
      const plantilla = await api.getAccountScreenTemplate(clienteId)
      if (!plantilla.template) {
        toast.info('Ese cliente todavía no guardó una plantilla de pantallas.')
        return
      }
      onAplicar({
        ...disenoDePlantilla(plantilla.template),
        ...(plantilla.customScreen
          ? { pantallaPropia: plantilla.customScreen, usarPantallaPropia: true }
          : {}),
      })
    } catch (e) {
      setError(e)
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-dashed border-slate-300 p-3 dark:border-slate-700">
      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
        Diseño de un cliente (soporte)
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Cliente"
          value={clienteId}
          onChange={(e) => setClienteId(e.target.value)}
          disabled={!canEdit}
          className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="">Elige un cliente…</option>
          {(clientes ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canEdit || !clienteId || cargando}
          onClick={() => void aplicar()}
        >
          {cargando ? 'Aplicando…' : 'Aplicar al sorteo'}
        </Button>
      </div>
      {error != null && <ErrorNote error={error} />}
    </div>
  )
}
