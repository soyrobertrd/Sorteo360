import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { RotateCw, Smartphone, UserCheck } from 'lucide-react'
import { api } from '@/api'
import { usePrizeWheel } from './hooks'

interface StandLiveState {
  personName?: string | null
  personIdentifier?: string | null
  spinning?: boolean
  lastResult?: { category: string; label: string; claimCode?: string | null } | null
}

export function RuletaControlMovilPage() {
  const { wheelId = '' } = useParams()
  const { data: wheel, isLoading } = usePrizeWheel(wheelId)
  const [sending, setSending] = useState(false)
  const [liveState, setLiveState] = useState<StandLiveState>({})

  useEffect(() => {
    if (!wheelId) return
    return api.openPrizeWheelScreenStream(wheelId, (type, data) => {
      if (type === 'state') {
        setLiveState(data as StandLiveState)
      }
    })
  }, [wheelId])

  const sendCommand = async (action: 'spin' | 'next') => {
    if (!wheelId || sending) return
    setSending(true)
    try {
      await api.sendPrizeWheelScreenCommand(wheelId, { action })
      toast.success(
        action === 'spin' ? 'Orden de giro enviada al stand.' : 'Listo para la siguiente persona.',
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo enviar la orden.')
    } finally {
      setTimeout(() => setSending(false), 500)
    }
  }

  if (isLoading || !wheel) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        Cargando control móvil...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-between p-6 max-w-md mx-auto">
      <div className="w-full text-center space-y-1 pt-4">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-accent">
          <Smartphone className="w-4 h-4" />
          Control del personal
        </div>
        <h1 className="text-xl font-bold">{wheel.name}</h1>
        <p className="text-xs text-slate-400">
          {wheel.isOpen ? 'Stand abierto' : 'Stand cerrado'} · Tanda{' '}
          {wheel.batchProgress.batchNumber}
        </p>
      </div>

      {/* Turno actual (Maqueta 11) */}
      <div className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-sm space-y-1">
        <p className="text-xs text-slate-400">Turno actual</p>
        <p className="font-semibold text-white">
          {liveState.personName ?? 'Fila pública / esperando identificación'}
        </p>
        {liveState.lastResult && (
          <p className="text-xs text-brand-accent pt-1">
            Último resultado: {liveState.lastResult.label}
            {liveState.lastResult.claimCode ? ` (${liveState.lastResult.claimCode})` : ''}
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={sending || !wheel.isOpen || liveState.spinning}
        onClick={() => void sendCommand('spin')}
        className="w-56 h-56 rounded-full bg-brand-accent text-slate-950 font-extrabold text-xl shadow-2xl flex flex-col items-center justify-center gap-3 active:scale-95 transition disabled:opacity-40"
      >
        <RotateCw className={`w-10 h-10 ${sending || liveState.spinning ? 'animate-spin' : ''}`} />
        GIRAR
      </button>

      <div className="w-full space-y-3">
        <button
          type="button"
          onClick={() => void sendCommand('next')}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-700 bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <UserCheck className="w-4 h-4" />
          Siguiente persona
        </button>

        <div className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs text-slate-300 space-y-1">
          <div className="flex justify-between">
            <span>Giros en tanda actual</span>
            <span className="font-semibold text-white">
              {wheel.batchProgress.totalUsed} / {wheel.batchProgress.totalQuota}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Premios entregados</span>
            <span className="font-semibold text-white">{wheel.totalDelivered}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
