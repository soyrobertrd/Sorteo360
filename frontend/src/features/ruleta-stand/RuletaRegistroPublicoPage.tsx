import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CheckCircle2 } from 'lucide-react'
import type { RegisterPrizeWheelPlayerResponse } from '@/api/types'
import { QrCodeCanvas } from './QrCodeCanvas'
import { usePrizeWheelPublicInfo, useRegisterPrizeWheelPlayer } from './hooks'

export function RuletaRegistroPublicoPage() {
  const { wheelId = '' } = useParams()
  const { data: info, isLoading, error } = usePrizeWheelPublicInfo(wheelId)
  const registerMutation = useRegisterPrizeWheelPlayer(wheelId)

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [registered, setRegistered] = useState<RegisterPrizeWheelPlayerResponse | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!consent) {
      toast.error('Debes aceptar el consentimiento para participar.')
      return
    }
    try {
      const res = await registerMutation.mutateAsync({
        fullName,
        phone,
        email: email.trim() || null,
        consentAccepted: consent,
      })
      setRegistered(res)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo completar el registro.')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-sm text-slate-600">
        Cargando registro...
      </div>
    )
  }

  if (error || !info) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2">
          <h1 className="text-lg font-semibold text-slate-900">Ruleta no disponible</h1>
          <p className="text-sm text-slate-600">
            No encontramos esta ruleta o el registro público no está activo.
          </p>
        </div>
      </div>
    )
  }

  if (registered) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-5 shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <div>
            <p className="text-xs uppercase tracking-wider text-brand font-semibold">
              {info.eventName}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{registered.wheelName}</p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">Tu turno está listo</h1>
            <p className="text-sm text-slate-600 mt-1">
              Muestra este código QR al personal del stand para girar la ruleta.
            </p>
          </div>

          <div className="bg-slate-950 text-white rounded-2xl p-6 flex flex-col items-center space-y-3">
            <QrCodeCanvas
              value={registered.turnCode}
              size={180}
              ariaLabel={`QR de turno ${registered.turnCode}`}
            />
            <p className="text-3xl font-mono font-bold tracking-widest text-brand-accent">
              {registered.turnCode}
            </p>
            <p className="text-xs text-slate-300">{registered.fullName}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            {info.eventName}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">{info.wheelName}</h1>
          <p className="text-sm text-slate-600 mt-1">
            Regístrate para obtener tu código de turno y girar la ruleta en el stand.
          </p>
        </div>

        {!info.allowsPublicRegistration ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
            Esta ruleta no tiene el registro público abierto en este momento.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Nombre completo
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
              <input
                type="tel"
                required
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="809-555-0000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Correo electrónico (opcional)
              </label>
              <input
                type="email"
                maxLength={200}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span className="whitespace-pre-line">
                {info.termsText?.trim() ||
                  'Acepto las bases de participación y el tratamiento de mis datos únicamente para esta actividad en el stand.'}
              </span>
            </label>

            <button
              type="submit"
              disabled={registerMutation.isPending}
              className="w-full py-2.5 rounded-lg bg-brand text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {registerMutation.isPending ? 'Registrando...' : 'Obtener mi turno'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
