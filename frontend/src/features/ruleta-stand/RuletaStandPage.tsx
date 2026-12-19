import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { RotateCw, WifiOff } from 'lucide-react'
import { api } from '@/api'
import { ApiError } from '@/api/client'
import { useEvento } from '@/features/eventos/hooks'
import { fireConfetti } from '@/features/sorteo/confetti'
import { DEFAULT_GLOBAL_BRANDING, useBranding } from '@/lib/branding'
import type {
  EligibleParticipantResponse,
  PrizeWheelIdentifiedPerson,
  PrizeWheelSpin,
} from '@/api/types'
import { RuletaAnimacion } from '@/features/sorteo/components/RuletaAnimacion'
import { QrCodeCanvas } from './QrCodeCanvas'
import { TarjetaRaspaYGana } from './TarjetaRaspaYGana'
import { categoryCanvasColor, segmentsToWheelItems, usePrizeWheel } from './hooks'

export function RuletaStandPage() {
  const { wheelId = '' } = useParams()
  const { data: wheel, isLoading, refetch, isRefetchError } = usePrizeWheel(wheelId, 10_000)
  const { data: evento } = useEvento(wheel?.eventId ?? '')
  const branding = useBranding(wheel?.eventId)

  // Corte de red: el navegador sin conexión, el sondeo del stand fallando o un giro que no llegó.
  const [navOnline, setNavOnline] = useState(() => navigator.onLine)
  const [spinNetworkFailed, setSpinNetworkFailed] = useState(false)
  const offline = !navOnline || isRefetchError || spinNetworkFailed

  const [identifierInput, setIdentifierInput] = useState('')
  const [identified, setIdentified] = useState<PrizeWheelIdentifiedPerson | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [pendingSpin, setPendingSpin] = useState<PrizeWheelSpin | null>(null)
  const [revealedSpin, setRevealedSpin] = useState<PrizeWheelSpin | null>(null)

  const spinLockRef = useRef(false)
  const pendingRequestIdRef = useRef<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const [modoStand, setModoStand] = useState<'ruleta' | 'raspa'>(() =>
    new URLSearchParams(window.location.search).get('modo') === 'raspa' ? 'raspa' : 'ruleta',
  )

  const [viewport, setViewport] = useState(() => [window.innerWidth, window.innerHeight])
  useEffect(() => {
    const onResize = () => setViewport([window.innerWidth, window.innerHeight])
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const wheelItems = useMemo(() => (wheel ? segmentsToWheelItems(wheel.segments) : []), [wheel])

  const sliceColors = useMemo(
    () => (wheel ? wheel.segments.map((s) => categoryCanvasColor(s.category)) : []),
    [wheel],
  )

  const winnerItem = useMemo<EligibleParticipantResponse | null>(() => {
    if (!pendingSpin || !wheel) return null
    const matched = wheelItems.find((i) => i.attendeeId === pendingSpin.segmentId)
    if (matched) return matched
    const byCat = wheel.segments.find((s) => s.category === pendingSpin.category)
    if (byCat) return wheelItems.find((i) => i.attendeeId === byCat.id) ?? null
    return wheelItems[0] ?? null
  }, [pendingSpin, wheel, wheelItems])

  const needsIdentification = Boolean(wheel && wheel.participationMode !== 'public_queue')

  // Publicar estado al control móvil cada vez que cambia el turno o resultado.
  useEffect(() => {
    if (!wheel) return
    void api
      .publishPrizeWheelScreenState(wheel.id, {
        wheelName: wheel.name,
        isOpen: wheel.isOpen,
        spinning,
        personName: identified?.fullName ?? null,
        personIdentifier: identified?.identifier ?? null,
        attemptsRemaining: identified?.attemptsRemaining ?? null,
        lastResult: revealedSpin
          ? {
              category: revealedSpin.category,
              label: revealedSpin.segmentLabel,
              claimCode: revealedSpin.claimCode,
            }
          : null,
      })
      .catch(() => {})
  }, [wheel, spinning, identified, revealedSpin])

  useEffect(() => {
    const on = () => setNavOnline(true)
    const off = () => setNavOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  // Auto-enfocar el campo de identificación al abrir el stand.
  useEffect(() => {
    if (needsIdentification && !spinning && !revealedSpin) {
      inputRef.current?.focus()
    }
  }, [needsIdentification, spinning, revealedSpin])

  const handleIdentify = useCallback(
    async (rawCode?: string) => {
      if (!wheelId) return
      const code = (rawCode ?? identifierInput).trim()
      if (!code) return
      try {
        const person = await api.identifyPrizeWheelPerson(wheelId, code)
        setIdentified(person)
        setIdentifierInput('')
        setRevealedSpin(null)
        pendingRequestIdRef.current = null
        if (person.attemptsRemaining <= 0) {
          toast.error('Esta persona ya usó sus intentos disponibles.')
        }
      } catch (err) {
        setIdentified(null)
        setIdentifierInput('')
        toast.error(err instanceof Error ? err.message : 'No se pudo identificar a la persona.')
        inputRef.current?.focus()
      }
    },
    [wheelId, identifierInput],
  )

  const clearTurn = useCallback(() => {
    setIdentified(null)
    setIdentifierInput('')
    setRevealedSpin(null)
    pendingRequestIdRef.current = null
    setTimeout(() => inputRef.current?.focus(), 0)
  }, [])

  const triggerSpin = useCallback(async () => {
    if (!wheel || spinLockRef.current || spinning) return
    if (!wheel.isOpen) {
      toast.error('La ruleta está cerrada en este momento.')
      return
    }
    if (!navOnline) {
      toast.error('Sin conexión: el giro se podrá enviar cuando vuelva la red.')
      return
    }
    if (needsIdentification && !identified) {
      toast.error('Identifica a la persona antes de girar.')
      inputRef.current?.focus()
      return
    }
    if (identified && identified.attemptsRemaining <= 0) {
      toast.error('Esta persona ya usó sus intentos disponibles.')
      return
    }

    spinLockRef.current = true
    setRevealedSpin(null)
    // Reutilizar el mismo requestId si el intento anterior falló por red (B4).
    const requestId = pendingRequestIdRef.current ?? crypto.randomUUID()
    pendingRequestIdRef.current = requestId

    try {
      const result = await api.spinPrizeWheel(
        wheel.id,
        requestId,
        needsIdentification ? identified?.identifier : null,
      )
      pendingRequestIdRef.current = null
      setSpinNetworkFailed(false)
      setPendingSpin(result)
      setSpinning(true)
    } catch (err) {
      spinLockRef.current = false
      if (err instanceof ApiError) {
        // El servicio respondió: el giro se rechazó, no hay que reintentar con el mismo requestId.
        pendingRequestIdRef.current = null
        toast.error(err.message)
      } else {
        // Sin respuesta: el giro pudo o no registrarse; el reintento reusa el requestId (idempotente).
        setSpinNetworkFailed(true)
      }
    }
  }, [wheel, spinning, needsIdentification, identified, navOnline])

  const handleAnimationComplete = useCallback(() => {
    setSpinning(false)
    spinLockRef.current = false
    if (pendingSpin) {
      setRevealedSpin(pendingSpin)
      if (pendingSpin.category === 'strong') fireConfetti()
      if (needsIdentification) {
        if (pendingSpin.category === 'retry') {
          // Otro intento: conserva a la persona lista para girar de nuevo.
        } else {
          // Limpia persona y campo para el siguiente gafete (A8).
          setIdentified(null)
          setIdentifierInput('')
        }
      }
    }
    refetch()
  }, [pendingSpin, needsIdentification, refetch])

  // Manejador único de entrada: toque, clic, Enter, Espacio, PageDown y Flecha derecha.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || spinLockRef.current || spinning) return

      const isActionKey =
        e.key === 'Enter' || e.key === ' ' || e.key === 'PageDown' || e.key === 'ArrowRight'

      if (!isActionKey) return

      // Con resultado abierto, la primera pulsación solo cierra el resultado (B6).
      if (revealedSpin) {
        e.preventDefault()
        setRevealedSpin(null)
        if (needsIdentification && !identified) {
          setTimeout(() => inputRef.current?.focus(), 0)
        }
        return
      }

      const tag = (e.target as HTMLElement | null)?.tagName
      const isRemoteKey = e.key === 'PageDown' || e.key === 'ArrowRight'
      // Si el foco está en el INPUT, ignorar Enter/Espacio (los usa el escáner/escritura),
      // pero permitir PageDown/ArrowRight del control de presentación si ya hay persona (A7).
      if ((tag === 'INPUT' || tag === 'TEXTAREA') && !(isRemoteKey && identified)) {
        return
      }

      e.preventDefault()
      void triggerSpin()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [spinning, revealedSpin, needsIdentification, identified, triggerSpin])

  // Canal en vivo (SSE en http, BroadcastChannel en mock) para órdenes del control móvil (A5).
  useEffect(() => {
    if (!wheelId) return
    return api.openPrizeWheelScreenStream(wheelId, (type, data) => {
      if (type !== 'command') return
      if (data.action === 'spin') {
        void triggerSpin()
      } else if (data.action === 'next') {
        clearTurn()
      }
    })
  }, [wheelId, triggerSpin, clearTurn])

  if (isLoading || !wheel) {
    return (
      <div className="min-h-dvh bg-slate-950 text-white flex items-center justify-center">
        Cargando stand de ruleta...
      </div>
    )
  }

  const registrationUrl = `${window.location.origin}/ruleta/${wheel.id}/registro`
  const controlUrl = `${window.location.origin}/ruleta/${wheel.id}/control`
  // Cabe entera: alto menos cabecera, selector y pie; ancho de la columna (una sola bajo `lg`).
  const [vw, vh] = viewport
  const standSize = Math.max(240, Math.min(640, vh - 200, vw >= 1024 ? vw * 0.5 : vw - 56))
  const showRegistrationQr = wheel.participationMode === 'public_registration' && !identified

  const retryAfterOutage = () => {
    setSpinNetworkFailed(false)
    void refetch()
    if (pendingRequestIdRef.current) void triggerSpin()
  }

  return (
    <div
      className="h-dvh overflow-y-auto overflow-x-hidden text-white flex flex-col select-none"
      style={{ background: STAND_BACKGROUND }}
    >
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-10 sm:pt-6">
        <img
          src={branding.logoDarkUrl || DEFAULT_GLOBAL_BRANDING.logoDarkUrl}
          alt="Sorteo360"
          className="h-9 w-auto"
        />
        <span className="text-sm font-semibold text-slate-200" data-testid="stand-fuertes">
          Premios fuertes disponibles:{' '}
          {wheel.segments
            .filter((s) => s.category === 'strong')
            .reduce((n, s) => n + s.remainingStock, 0)}
        </span>
        <span
          className={`inline-flex items-center gap-2 text-sm font-semibold ${
            wheel.isOpen ? 'text-brand-accent' : 'text-slate-300'
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${wheel.isOpen ? 'bg-brand-accent' : 'bg-slate-400'}`}
          />
          {wheel.isOpen ? 'Stand abierto' : 'Stand cerrado'}
        </span>
      </header>

      {offline && (
        <div
          role="alert"
          data-testid="stand-offline-banner"
          className="shrink-0 mx-10 mt-3 flex items-center justify-between gap-4 rounded-xl bg-amber-400 text-slate-950 px-4 py-2.5 text-sm font-semibold"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="w-4 h-4" />
            Sin conexión con el servidor.
            {pendingRequestIdRef.current
              ? ' El último giro no se confirmó: al reintentar no se gasta otro premio.'
              : ' Los giros se reanudan cuando vuelva la red.'}
          </span>
          <button
            type="button"
            onClick={retryAfterOutage}
            className="px-3 py-1 rounded-lg bg-slate-950 text-white text-xs font-bold"
          >
            Reintentar
          </button>
        </div>
      )}

      <main className="flex-1 w-full max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-14 px-4 py-4 sm:px-8">
        <div className="shrink-0 flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 rounded-md bg-white/10 p-1 text-xs font-bold">
            {(['ruleta', 'raspa'] as const).map((modo) => (
              <button
                key={modo}
                type="button"
                // Cambiar a mitad de giro desmontaría la animación y dejaría el stand trabado.
                disabled={spinning}
                aria-pressed={modoStand === modo}
                onClick={() => setModoStand(modo)}
                className={`rounded-md px-3 py-1 transition disabled:opacity-50 ${
                  modoStand === modo ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white'
                }`}
              >
                {modo === 'ruleta' ? 'Ruleta' : 'Raspa y gana'}
              </button>
            ))}
          </div>
          {modoStand === 'raspa' ? (
            // Sin clic para girar: el que termina de raspar dispararía el siguiente giro.
            <TarjetaRaspaYGana
              winner={winnerItem}
              active={spinning}
              onComplete={handleAnimationComplete}
            />
          ) : (
            <div
              className="cursor-pointer"
              onClick={() => void triggerSpin()}
              role="button"
              tabIndex={0}
              aria-label="Girar ruleta"
              data-testid="stand-wheel-trigger"
            >
              <RuletaAnimacion
                participantes={wheelItems}
                winner={winnerItem}
                running={spinning}
                onComplete={handleAnimationComplete}
                duracionSec={4}
                sizePx={standSize}
                sliceColors={sliceColors}
              />
            </div>
          )}
        </div>

        <div className="w-full max-w-md space-y-6">
          <div>
            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight">Gira y gana</h1>
            <p className="text-lg text-slate-200 mt-3">
              {wheel.isOpen ? 'Toca el botón o pulsa tu control' : 'El stand está cerrado'}
            </p>
          </div>

          {needsIdentification && (
            <div className="bg-black/30 border border-white/15 rounded-2xl p-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Identificar participante
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleIdentify()
                }}
                className="flex gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={identifierInput}
                  onChange={(e) => setIdentifierInput(e.target.value)}
                  placeholder={
                    wheel.participationMode === 'public_registration'
                      ? 'Escanea QR de turno o teléfono'
                      : 'Escanea gafete, ID o correo'
                  }
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:opacity-95"
                >
                  Validar
                </button>
              </form>

              {identified && (
                <div className="flex items-center justify-between bg-slate-950/70 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-white">{identified.fullName}</p>
                    <p className="text-xs text-slate-400">{identified.identifier}</p>
                  </div>
                  <span className="text-xs font-semibold text-brand-accent">
                    {identified.attemptsRemaining}{' '}
                    {identified.attemptsRemaining === 1 ? 'intento' : 'intentos'}
                  </span>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={spinning || !wheel.isOpen}
            onClick={() => void triggerSpin()}
            data-testid="stand-spin-button"
            className="w-full inline-flex items-center justify-center gap-3 px-8 py-6 rounded-md text-3xl font-extrabold bg-white text-brand-deep shadow-2xl hover:opacity-95 disabled:opacity-40"
          >
            <RotateCw className={`w-7 h-7 ${spinning ? 'animate-spin' : ''}`} />
            {spinning ? 'GIRANDO...' : 'GIRAR'}
          </button>

          <div className="flex items-center gap-4">
            <QrCodeCanvas
              value={showRegistrationQr ? registrationUrl : controlUrl}
              size={showRegistrationQr ? 112 : 96}
              ariaLabel={showRegistrationQr ? 'QR de registro público' : 'QR control móvil'}
            />
            <p className="text-sm text-slate-300 max-w-[220px]">
              {showRegistrationQr
                ? 'Regístrate aquí: escanea con tu teléfono para obtener tu turno.'
                : 'Personal del stand: escanea para girar desde tu móvil.'}
            </p>
          </div>
        </div>
      </main>

      <footer className="shrink-0 pb-4 text-center text-sm text-slate-300/80">
        {evento?.name ?? wheel.name}
      </footer>

      {/* Resultado a pantalla completa (Maquetas 04 a 07) */}
      {revealedSpin && !spinning && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-8 text-center"
          style={{ background: STAND_BACKGROUND }}
          data-testid="stand-result-modal"
          onClick={() => setRevealedSpin(null)}
        >
          <div className="max-w-4xl w-full space-y-8" onClick={(e) => e.stopPropagation()}>
            <p className="text-3xl font-bold text-brand-accent">{resultHeadline(revealedSpin)}</p>

            <div
              className={`rounded-3xl px-10 py-14 ${RESULT_CARD_CLASSES[revealedSpin.category]}`}
            >
              <h2 className="text-7xl font-black leading-tight">
                {revealedSpin.category === 'retry'
                  ? 'Vuelve a girar'
                  : revealedSpin.category === 'none'
                    ? 'Gracias por participar'
                    : revealedSpin.segmentLabel}
              </h2>
              {revealedSpin.category === 'retry' && (
                <p className="text-xl mt-4 opacity-90">Este giro no consumió tu intento.</p>
              )}
            </div>

            {revealedSpin.claimCode && (
              <p className="text-2xl">
                Muestra este código para retirarlo:{' '}
                <span className="font-mono font-bold tracking-widest text-4xl text-brand-accent">
                  {revealedSpin.claimCode}
                </span>
              </p>
            )}

            <button
              type="button"
              onClick={() => setRevealedSpin(null)}
              className="px-10 py-4 rounded-md bg-white text-brand-deep font-bold text-lg hover:opacity-95"
            >
              Continuar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

const STAND_BACKGROUND =
  'radial-gradient(ellipse at center, color-mix(in oklab, var(--brand-primary) 62%, black), color-mix(in oklab, var(--brand-primary) 28%, black))'

const RESULT_CARD_CLASSES: Record<PrizeWheelSpin['category'], string> = {
  strong: 'bg-amber-400 text-amber-950',
  promo: 'bg-brand text-white',
  retry: 'bg-sky-500 text-white',
  none: 'bg-slate-700 text-white',
}

function resultHeadline(spin: PrizeWheelSpin): string {
  const first = spin.personName?.trim().split(/\s+/)[0]
  const who = first ? `, ${first}` : ''
  switch (spin.category) {
    case 'strong':
      return `¡Premio grande! Felicidades${who}`
    case 'promo':
      return `¡Ganaste${who}!`
    case 'retry':
      return `Otro intento${who}`
    case 'none':
      return `Esta vez no hubo premio${who}`
  }
}
