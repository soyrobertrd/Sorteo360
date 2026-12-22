import { toast } from 'sonner'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { UserCheck, Download, ChevronRight, RefreshCw, WifiOff } from 'lucide-react'
import { api, ApiError } from '@/api'
import { IconoCheckInQr } from '@/components/icons/sorteo360'
import type { CheckInResponse, DoorEventResponse } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import {
  encolar,
  esErrorTransitorio,
  leerCola,
  vaciarColaLote,
} from '@/features/sorteo/colaCheckin'
import { classifyCode } from './classifyCode'
import { readStoredEventId, rememberedEvent, storeEventId } from './doorEvent'
import { DoorListSheet } from './DoorListSheet'
import { EventPicker } from './EventPicker'
import { useCheckIn, useDoorEvents, useDoorTotals } from './hooks'
import { ReadResult } from './ReadResult'
import { formatTime } from '@/lib/format'
import { useBranding } from '@/lib/branding'
import { describeRead, type Read, type ReadOutcome } from './readOutcome'
import { ScannerCamera } from './ScannerCamera'

// El evento beforeinstallprompt no viene tipado en lib.dom.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Cuántas lecturas recientes guarda el terminal. */
const RECENT_READS = 8

/** Una entrada que no contesta (el wifi de la puerta) no deja la tarjeta girando para siempre. */
const CHECK_IN_TIMEOUT_MS = 10_000

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () =>
        reject({
          message:
            'La entrada no respondió a tiempo. Revise la conexión y vuelva a leerla, o busque a la persona en la lista.',
        }),
      CHECK_IN_TIMEOUT_MS,
    )
    promise.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}

/**
 * Con teclado físico (un portátil, un lector USB o Bluetooth que escribe como teclado) la caja de
 * texto tiene el foco siempre. En un teléfono no: abriría el teclado encima de la cámara.
 */
const hasKeyboard = () => window.matchMedia?.('(pointer: fine)').matches ?? false

/**
 * El terminal de la puerta (spec convocatorias/10): lee un código por la cámara o el teclado y dice
 * qué es. Una entrada hace check-in en el evento de este terminal, un código de premio se consulta
 * (solo con `raffles:draw`), y una referencia abre la lista de la puerta sin hacer check-in a nadie.
 */
export function PwaScannerPage() {
  const branding = useBranding()
  const doorEvents = useDoorEvents()
  const [storedId, setStoredId] = useState(readStoredEventId)
  const [eligiendo, setEligiendo] = useState(false)
  const evento = doorEvents.data ? rememberedEvent(doorEvents.data, storedId) : null
  const eventId = evento?.id ?? ''

  const prizeDesk = useCan(ROLES.rafflesDraw).allowed
  const checkIn = useCheckIn(eventId)
  const totals = useDoorTotals(eventId)

  const [texto, setTexto] = useState('')
  const [reads, setReads] = useState<Read[]>([])
  const [pendientesOffline, setPendientesOffline] = useState(() =>
    eventId ? leerCola(eventId).length : 0,
  )
  const nextReadId = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const [lista, setLista] = useState<{ search: string } | null>(null)

  const sincronizarCola = useCallback(async () => {
    if (!eventId || leerCola(eventId).length === 0) return
    const r = await vaciarColaLote(eventId, (items, batchKey) =>
      api.batchCheckIn(eventId, { items }, batchKey),
    )
    setPendientesOffline(r.pendientes)
    if (r.enviados > 0) {
      toast.success(`Se sincronizaron ${r.enviados} lecturas guardadas sin conexión.`)
      void totals.refetch()
    }
    if (r.rechazados.length > 0) {
      toast.error(`Rechazados al sincronizar: ${r.rechazados.join(', ')}`)
    }
  }, [eventId, totals])

  useEffect(() => {
    setPendientesOffline(eventId ? leerCola(eventId).length : 0)
    void sincronizarCola()
    const onOnline = () => void sincronizarCola()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [eventId, sincronizarCola])

  // Soporte para instalación PWA (beforeinstallprompt)
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    const isPwa =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    setIsStandalone(!!isPwa)

    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      toast.info(
        'Para instalar la aplicación en iOS pulsa Compartir -> "Agregar a inicio", o en Android usa el menú del navegador -> "Instalar app".',
      )
      return
    }
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') setDeferredPrompt(null)
  }

  const addRead = (outcome: ReadOutcome) => {
    const id = ++nextReadId.current
    setReads((prev) => [{ id, at: Date.now(), outcome }, ...prev].slice(0, RECENT_READS))
    return id
  }

  const settleRead = (id: number, outcome: ReadOutcome) =>
    setReads((prev) => prev.map((r) => (r.id === id ? { ...r, outcome } : r)))

  const handleCode = (text: string) => {
    navigator.vibrate?.(60) // confirmación táctil: en la puerta no siempre se mira la pantalla
    const code = classifyCode(text)
    switch (code.kind) {
      case 'ticket': {
        const id = addRead({ kind: 'checking' })
        if (eventId) {
          withTimeout(api.doorCheckIn(eventId, { code: code.qrCode, method: 'qr' })).then(
            (result) => {
              if (
                result.status === 'not_found' ||
                result.status === 'ambiguous' ||
                result.status === 'not_registered'
              ) {
                const message =
                  result.status === 'ambiguous'
                    ? 'El código coincide con varias personas. Búsquela en la lista de la puerta.'
                    : result.status === 'not_registered'
                      ? 'La persona no está registrada en este evento.'
                      : 'Esta entrada no existe. Busque a la persona en la lista de la puerta.'
                // El código hace que el título y el enlace a la lista sean los del rechazo de siempre
                settleRead(id, {
                  kind: 'ticketRefused',
                  error:
                    result.status === 'not_found'
                      ? new ApiError(message, 404, undefined, 'CHECK_IN_CODE_NOT_FOUND')
                      : { message },
                })
                return
              }
              void totals.refetch() // el pie cuenta la entrada recién hecha
              settleRead(id, {
                kind: 'checkedIn',
                checkIn: {
                  registrationId: result.person?.id ?? code.qrCode,
                  // La puerta devuelve un solo nombre; el resto del terminal espera nombre y apellido
                  firstName: result.person?.name ?? code.qrCode,
                  lastName: '',
                  company: result.person?.detail ?? null,
                  reference: result.person?.employeeCode ?? code.qrCode,
                  checkedInAt: result.person?.checkedInAt ?? new Date().toISOString(),
                  checkedInById: '',
                  alreadyCheckedIn: result.status === 'already',
                },
              })
            },
            (error: unknown) => {
              if (esErrorTransitorio(error)) {
                const cola = encolar(eventId, code.qrCode, { action: 'in', method: 'qr' })
                setPendientesOffline(cola.length)
                settleRead(id, { kind: 'queuedOffline', code: code.qrCode })
                return
              }
              if (error instanceof ApiError && error.status === 404 && !error.code) {
                settleRead(id, {
                  kind: 'ticketRefused',
                  error: new ApiError(error.message, 404, undefined, 'CHECK_IN_CODE_NOT_FOUND'),
                })
                return
              }
              settleRead(id, { kind: 'ticketRefused', error })
            },
          )
        } else {
          withTimeout(checkIn.mutateAsync(code.qrCode)).then(
            (result) => settleRead(id, { kind: 'checkedIn', checkIn: result }),
            (error: unknown) => {
              if (error instanceof ApiError && error.status === 404 && !error.code) {
                settleRead(id, {
                  kind: 'ticketRefused',
                  error: new ApiError(error.message, 404, undefined, 'CHECK_IN_CODE_NOT_FOUND'),
                })
                return
              }
              settleRead(id, { kind: 'ticketRefused', error })
            },
          )
        }
        return
      }
      case 'prize':
        addRead(prizeDesk ? { kind: 'prize', code: code.code } : { kind: 'prizeRefused' })
        return
      case 'reference':
        addRead({ kind: 'reference', reference: code.reference })
        setLista({ search: code.reference })
        return
      case 'unrecognised':
        addRead({ kind: 'unrecognised' })
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!texto.trim()) return
    handleCode(texto)
    setTexto('')
  }

  const handlePick = (ev: DoorEventResponse) => {
    storeEventId(ev.id)
    setStoredId(ev.id)
    setEligiendo(false)
  }

  const ultima = reads[0]
  const pidiendoEvento = eligiendo || (!doorEvents.isLoading && evento === null)
  const terminalAbierto = evento !== null && !pidiendoEvento
  // Id de la última lectura que se cerró: la hoja del resultado sale con cada lectura nueva
  const [cerrada, setCerrada] = useState(0)
  const hojaAbierta = !!ultima && ultima.id !== cerrada && !lista
  const ancho = terminalAbierto ? '' : 'max-w-md'

  useEffect(() => {
    if (!hojaAbierta) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setCerrada(ultima.id)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hojaAbierta, ultima])

  // Al abrir el terminal y al cerrar la lista, el foco vuelve a la caja (después de que la lista
  // devuelva el suyo al botón que la abrió)
  useEffect(() => {
    if (terminalAbierto && !lista && hasKeyboard()) inputRef.current?.focus()
  }, [terminalAbierto, lista])

  return (
    <div
      className={`bg-slate-50 text-slate-900 flex flex-col items-center font-sans ${
        terminalAbierto ? 'h-dvh overflow-hidden' : 'min-h-dvh pb-6'
      }`}
    >
      <header
        className={`w-full ${ancho} px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white sticky top-0 z-30`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-brand-deep flex items-center justify-center text-white shadow-sm shrink-0">
            <IconoCheckInQr className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-sm text-slate-900 tracking-tight">
              {branding.appName} Scanner
            </h1>
            {/* El nombre del evento siempre a la vista */}
            <p className="text-xs font-semibold text-blue-700 truncate">
              {evento ? evento.name : 'Sin evento elegido'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {evento && !eligiendo && (
            <button
              type="button"
              onClick={() => setEligiendo(true)}
              className="flex items-center gap-1 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-xl cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Cambiar evento
            </button>
          )}
          {!isStandalone && (
            <button
              type="button"
              onClick={handleInstallClick}
              title="Instalar App en tu dispositivo"
              aria-label="Instalar"
              className="flex items-center gap-1 text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2 py-1.5 rounded-xl cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      <main
        className={`w-full flex-1 min-h-0 flex flex-col gap-3 ${
          terminalAbierto ? 'relative' : 'max-w-md px-4 py-3'
        }`}
      >
        {pidiendoEvento ? (
          <EventPicker
            events={doorEvents.data}
            isLoading={doorEvents.isLoading}
            error={doorEvents.error}
            currentId={evento?.id ?? null}
            onPick={handlePick}
            onCancel={evento ? () => setEligiendo(false) : undefined}
          />
        ) : evento ? (
          <>
            {/* Con la lista abierta la cámara no lee lo que queda detrás de ella */}
            <ScannerCamera
              onRead={handleCode}
              paused={lista !== null}
              className="absolute inset-0 overflow-hidden bg-black"
            />

            <form
              onSubmit={handleSubmit}
              className="absolute inset-x-0 top-0 z-10 flex gap-2 bg-linear-to-b from-black/60 to-transparent p-3"
            >
              <input
                ref={inputRef}
                type="text"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Código o referencia"
                aria-label="Código"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                className="flex-1 min-w-0 bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 shadow-xs"
              />
              <Button
                type="submit"
                className="bg-brand-deep hover:bg-blue-900 text-white font-bold text-xs px-4 py-2.5 rounded-xl shrink-0 cursor-pointer shadow-xs"
              >
                Validar
              </Button>
            </form>

            {/* El resultado sale como hoja sobre la cámara, que sigue leyendo debajo */}
            {hojaAbierta && (
              <div
                role="dialog"
                aria-label="Resultado de la lectura"
                className="absolute inset-x-0 bottom-0 z-20 max-h-[70%] overflow-y-auto space-y-3 rounded-t-3xl bg-slate-50 p-4 shadow-2xl"
              >
                <ReadResult
                  key={ultima.id}
                  outcome={ultima.outcome}
                  onOpenDoorList={(search) => setLista({ search })}
                />

                {reads.length > 1 && (
                  <section className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs">
                    <h2 className="text-xs font-bold text-slate-500 mb-1.5">
                      Lecturas anteriores en este terminal
                    </h2>
                    <ul className="divide-y divide-slate-100">
                      {reads.slice(1).map((r) => {
                        const { title, subject } = describeRead(r.outcome)
                        return (
                          <li key={r.id} className="py-1.5 flex items-center gap-2 text-xs">
                            <span className="text-slate-400 tabular-nums shrink-0">
                              {formatTime(r.at)}
                            </span>
                            <span className="text-slate-700 truncate">
                              {subject ? `${title}: ${subject}` : title}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                )}

                <Button
                  type="button"
                  onClick={() => setCerrada(ultima.id)}
                  className="w-full bg-brand-deep text-white font-bold text-xs py-3 rounded-xl cursor-pointer"
                >
                  Seguir escaneando
                </Button>
              </div>
            )}
          </>
        ) : null}
      </main>

      {evento && (
        <footer className={`w-full ${ancho} px-4 py-2 space-y-2 bg-slate-50`}>
          {pendientesOffline > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="w-3.5 h-3.5" />
                {pendientesOffline} sin conexión
              </span>
              <button
                type="button"
                onClick={() => void sincronizarCola()}
                className="font-bold underline cursor-pointer"
              >
                Sincronizar
              </button>
            </div>
          )}
          <div className="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-xs flex items-center justify-between text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-blue-600" />
              <span>
                Entradas:{' '}
                <strong className="text-slate-900">{totals.data?.checkedIn ?? '—'}</strong>/
                {totals.data?.registered ?? '—'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLista({ search: '' })}
              className="text-xs text-blue-600 font-bold hover:underline cursor-pointer flex items-center gap-0.5"
            >
              Lista de la puerta <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </footer>
      )}

      {lista && evento && (
        <DoorListSheet
          eventId={evento.id}
          eventName={evento.name}
          initialSearch={lista.search}
          onCheckedIn={(c: CheckInResponse) => addRead({ kind: 'checkedIn', checkIn: c })}
          onClose={() => setLista(null)}
        />
      )}
    </div>
  )
}

export default PwaScannerPage
