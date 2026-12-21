import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { BarChart3, Camera, Keyboard, LogIn, LogOut, Search, Undo2, WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import { api, ApiError } from '@/api'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import type {
  BatchCheckInAction,
  DoorCheckInMethod,
  DoorCheckInResponse,
  DoorPerson,
  DoorSummary,
  VendorAccessResponse,
  VendorDirection,
} from '@/api/types'
import { useEvento } from '@/features/eventos/hooks'
import { ScannerCamera } from '@/features/scanner/ScannerCamera'
import { FORMATOS_PUERTA } from '@/features/scanner/formatos'
import { ErrorNote } from '@/components/ui/Feedback'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { encolar, esErrorTransitorio, leerCola, vaciarColaLote } from './colaCheckin'
import { esCredencialDeProveedor } from './proveedores'
import { FotoPersona } from './components/ArchivosProveedor'
import { usaModulo } from './tiposDeEvento'

type Modo = 'lector' | 'camara' | 'nombre'
const CLAVE_MODO = 'sorteo360.puerta.modo'

const clavePuerta = (eventId: string) => `sorteo360.puerta.${eventId}`

/** Cuántos segundos se ofrece deshacer una entrada recién hecha. */
const DESHACER_S = 8

/**
 * `/puerta/:eventId`: la entrada al evento desde un teléfono, una tableta o una laptop. Se elige la
 * puerta (se recuerda en el equipo) y se identifica a cada persona por QR, código de barras, un
 * lector físico (escribe como teclado y termina en Enter), su ID o cédula tecleados, o su nombre.
 */
export function PuertaPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const { data: evento } = useEvento(eventId)
  const puedeAutorizar = useCan(ROLES.rafflesWrite)
  const { data: puertas } = useQuery({
    queryKey: ['puertas', eventId],
    queryFn: () => api.listDoors(eventId),
  })
  const { data: resumen, refetch: refetchResumen } = useQuery({
    queryKey: ['puertas', eventId, 'resumen'],
    queryFn: () => api.doorSummary(eventId),
    refetchInterval: 15_000,
    enabled: Boolean(eventId),
  })
  const activas = (puertas ?? []).filter((p) => p.active)
  const [puertaId, setPuertaId] = useState(() => localStorage.getItem(clavePuerta(eventId)) ?? '')
  const puerta = activas.find((p) => p.id === puertaId) ?? null
  const elegirPuerta = (id: string) => {
    setPuertaId(id)
    localStorage.setItem(clavePuerta(eventId), id)
  }

  // En un teléfono o tableta se abre leyendo con la cámara; en una PC, con el lector o el teclado.
  // Lo que se eligió la última vez en este equipo manda.
  const [modo, setModoEstado] = useState<Modo>(() => {
    const guardado = localStorage.getItem(CLAVE_MODO)
    if (guardado === 'lector' || guardado === 'camara' || guardado === 'nombre') return guardado
    return window.matchMedia?.('(pointer: coarse)').matches ? 'camara' : 'lector'
  })
  const setModo = (m: Modo) => {
    localStorage.setItem(CLAVE_MODO, m)
    setModoEstado(m)
  }
  const [resultado, setResultado] = useState<DoorCheckInResponse | null>(null)
  const [ultimoCodigo, setUltimoCodigo] = useState('')
  const [deshacible, setDeshacible] = useState(0)
  const [sentido, setSentido] = useState<VendorDirection | null>(null)
  const [accion, setAccion] = useState<BatchCheckInAction>('in')
  const [mostrarTablero, setMostrarTablero] = useState(false)
  const [pendientesOffline, setPendientesOffline] = useState(() => leerCola(eventId).length)
  const [sincronizandoOffline, setSincronizandoOffline] = useState(false)
  const [guardadoOffline, setGuardadoOffline] = useState<string | null>(null)
  const [proveedor, setProveedor] = useState<{ code: string; r: VendorAccessResponse } | null>(null)
  // Lo que entró por este equipo desde que se abrió la puerta; el servidor solo da los totales.
  const [recientes, setRecientes] = useState<{ id: string; nombre: string; hora: string }[]>([])

  const sincronizarCola = useCallback(async () => {
    if (!eventId || leerCola(eventId).length === 0) return
    setSincronizandoOffline(true)
    const r = await vaciarColaLote(eventId, (items, batchKey) =>
      api.batchCheckIn(eventId, { items }, batchKey),
    )
    setSincronizandoOffline(false)
    setPendientesOffline(r.pendientes)
    if (r.enviados > 0) {
      toast.success(`Se sincronizaron ${r.enviados} lecturas guardadas sin conexión.`)
      void refetchResumen()
    }
    if (r.rechazados.length > 0) {
      toast.error(`Rechazados al sincronizar: ${r.rechazados.join(', ')}`)
    }
  }, [eventId, refetchResumen])

  useEffect(() => {
    setPendientesOffline(leerCola(eventId).length)
    void sincronizarCola()
    const onOnline = () => void sincronizarCola()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [eventId, sincronizarCola])

  const mostrarPadron = (r: DoorCheckInResponse) => {
    setProveedor(null)
    setGuardadoOffline(null)
    setResultado(r)
    setDeshacible(r.status === 'entered' ? DESHACER_S : 0)
    if (r.status === 'entered' || r.status === 'exited') {
      void refetchResumen()
      const { checkInId, person } = r
      if (checkInId && person)
        setRecientes((previas) =>
          [
            {
              id: checkInId,
              nombre: r.status === 'exited' ? `${person.name} (salida)` : person.name,
              hora: new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }),
            },
            ...previas,
          ].slice(0, 4),
        )
    }
  }
  const accesoProveedor = useMutation({
    mutationFn: (body: {
      code: string
      force?: boolean
      note?: string
      /** El padrón no lo tenía: si tampoco es proveedor, se muestra lo del padrón. */
      sinPadron?: DoorCheckInResponse
    }) =>
      api.vendorAccess(eventId, {
        code: body.code,
        force: body.force,
        note: body.note,
        doorId: puerta?.id ?? null,
        direction: sentido,
      }),
    onSuccess: (r, body) => {
      if (r.result === 'not_found' && body.sinPadron) {
        mostrarPadron(body.sinPadron)
        return
      }
      setResultado(null)
      setProveedor({ code: body.code, r })
    },
    onError: (_, body) => {
      if (body.sinPadron) mostrarPadron(body.sinPadron)
    },
  })
  const registrarPadron = useMutation({
    mutationFn: (body: {
      code?: string
      participantId?: string
      method: DoorCheckInMethod
      authorizeOverLimit?: boolean
      action?: BatchCheckInAction
    }) => {
      setUltimoCodigo(body.code?.trim() ?? '')
      const payload = {
        code: body.code,
        participantId: body.participantId,
        method: body.method,
        authorizeOverLimit: body.authorizeOverLimit,
        doorId: puerta?.id ?? null,
      }
      const op = body.action ?? accion
      return op === 'out' ? api.doorCheckOut(eventId, payload) : api.doorCheckIn(eventId, payload)
    },
    onSuccess: (r, body) => {
      // Un ID que no está en el padrón puede ser de alguien de un proveedor (salvo en una puerta
      // solo de participantes, donde un proveedor no entra).
      if (
        (body.action ?? accion) === 'in' &&
        r.status === 'not_found' &&
        body.code &&
        puerta?.audience !== 'participants'
      )
        accesoProveedor.mutate({ code: body.code.trim(), sinPadron: r })
      else mostrarPadron(r)
    },
    onError: (error, body) => {
      if (esErrorTransitorio(error)) {
        const codigo = body.code?.trim() ?? ''
        const op = body.action ?? accion
        const cola = encolar(eventId, codigo, {
          doorId: puerta?.id ?? null,
          action: op,
          attendeeId: body.participantId ?? null,
          method: body.method,
        })
        setPendientesOffline(cola.length)
        setResultado(null)
        setGuardadoOffline(
          `${op === 'out' ? 'Salida' : 'Entrada'} de "${codigo || body.participantId}" guardada sin conexión.`,
        )
      }
    },
  })
  const registrarWalkIn = useMutation({
    mutationFn: (body: {
      fullName: string
      idNumber: string
      email?: string | null
      authorizeOverLimit?: boolean
    }) => api.doorWalkIn(eventId, { ...body, doorId: puerta?.id ?? null }),
    onSuccess: (r) => mostrarPadron(r),
  })
  const registrar = {
    isPending: registrarPadron.isPending || accesoProveedor.isPending,
    // Si el respaldo de proveedores falla, ya se mostró lo del padrón.
    error:
      guardadoOffline != null
        ? null
        : (registrarPadron.error ??
          (accesoProveedor.variables?.sinPadron ? null : accesoProveedor.error)),
    // En la puerta de proveedores todo código es de un proveedor (su credencial o su ID).
    mutate: (body: {
      code?: string
      participantId?: string
      method: DoorCheckInMethod
      authorizeOverLimit?: boolean
      action?: BatchCheckInAction
    }) =>
      body.code && (esCredencialDeProveedor(body.code) || puerta?.audience === 'vendors')
        ? accesoProveedor.mutate({
            code: esCredencialDeProveedor(body.code)
              ? body.code.trim().toUpperCase()
              : body.code.trim(),
          })
        : registrarPadron.mutate(body),
  }
  // En la puerta de una sesión: inscribir a quien llegó sin inscripción (si hay cupo y no choca).
  const inscribir = useMutation({
    mutationFn: ({ persona, sesion }: { persona: DoorPerson; sesion: string }) =>
      api.registerInSessions(eventId, { idOrEmail: persona.id, sessionIds: [sesion] }),
    onSuccess: (_, { persona }) =>
      registrar.mutate({ participantId: persona.id, method: 'manual' }),
  })
  const deshacer = useMutation({
    mutationFn: (id: string) => api.undoDoorCheckIn(eventId, id),
    onSuccess: (_, id) => {
      setRecientes((previas) => previas.filter((e) => e.id !== id))
      setResultado(null)
      setDeshacible(0)
      void refetchResumen()
    },
  })
  useEffect(() => {
    if (deshacible <= 0) return
    const t = window.setTimeout(() => setDeshacible((s) => s - 1), 1000)
    return () => window.clearTimeout(t)
  }, [deshacible])

  const sinPuertaElegida = (puertas?.length ?? 0) > 0 && !puerta
  const permiteWalkIn = usaModulo(evento?.modules, 'walk_ins') && puerta?.audience !== 'vendors'
  const puertasResumen = resumen?.byDoorDetail ?? resumen?.byDoor ?? []
  const puertaResumen = puerta
    ? puertasResumen.find(
        (d) => d.doorId === puerta.id || d.doorName === puerta.name || d.label === puerta.name,
      )
    : undefined
  const ocupacionPuerta = puertaResumen?.currentlyInside ?? puertaResumen?.count ?? 0
  const capacidadPuerta = puerta?.capacity ?? puertaResumen?.capacity ?? null
  const pctAforoPuerta =
    capacidadPuerta && capacidadPuerta > 0
      ? Math.min(100, Math.round((ocupacionPuerta / capacidadPuerta) * 100))
      : 0

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 bg-background p-4">
      <header className="space-y-3 rounded-3xl bg-brand-night p-5 text-white">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-lg font-black leading-tight">{evento?.name ?? 'Evento'}</h1>
            {resumen && (
              <button
                type="button"
                onClick={() => setMostrarTablero((v) => !v)}
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-accent hover:underline"
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden />
                {mostrarTablero ? 'Ocultar tablero de llegadas' : 'Ver tablero de llegadas'}
              </button>
            )}
          </div>
          {resumen && (
            <p className="shrink-0 text-right tabular-nums">
              <span className="block text-5xl font-black leading-none text-brand-accent">
                {resumen.currentlyInside ?? resumen.checkedIn}
              </span>
              <span className="text-sm font-semibold text-white/70">
                de {resumen.registered} dentro
              </span>
            </p>
          )}
        </div>
        {resumen && (
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full bg-brand-accent"
              style={{
                width: `${resumen.registered ? ((resumen.currentlyInside ?? resumen.checkedIn) / resumen.registered) * 100 : 0}%`,
              }}
            />
          </div>
        )}
        {puerta && capacidadPuerta != null && (
          <div className="rounded-xl bg-white/10 px-3 py-2 text-xs">
            <div className="flex items-center justify-between font-semibold">
              <span>Aforo de {puerta.name}</span>
              <span className="tabular-nums">
                {ocupacionPuerta} / {capacidadPuerta} ({pctAforoPuerta}%)
              </span>
            </div>
            <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  'h-full transition-all',
                  pctAforoPuerta >= 100
                    ? 'bg-rose-500'
                    : pctAforoPuerta >= 85
                      ? 'bg-amber-500'
                      : 'bg-emerald-500',
                )}
                style={{ width: `${pctAforoPuerta}%` }}
              />
            </div>
          </div>
        )}
        {pendientesOffline > 0 && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="h-3.5 w-3.5" aria-hidden />
              {pendientesOffline}{' '}
              {pendientesOffline === 1 ? 'lectura sin conexión' : 'lecturas sin conexión'}
            </span>
            <button
              type="button"
              disabled={sincronizandoOffline}
              onClick={() => void sincronizarCola()}
              className="rounded bg-amber-200/80 px-2 py-1 font-bold hover:bg-amber-200 disabled:opacity-50 dark:bg-amber-900/60"
            >
              {sincronizandoOffline ? 'Sincronizando…' : 'Sincronizar'}
            </button>
          </div>
        )}
      </header>

      {mostrarTablero && resumen && <TableroLlegadas resumen={resumen} />}

      {(puertas?.length ?? 0) > 0 && (
        <label className="block text-sm font-semibold">
          Puerta
          <select
            aria-label="Puerta"
            value={puerta?.id ?? ''}
            onChange={(e) => elegirPuerta(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2.5 text-base"
          >
            <option value="" disabled>
              Elige tu puerta
            </option>
            {activas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.audience === 'vendors'
                  ? ' (proveedores)'
                  : p.audience === 'participants'
                    ? ' (participantes)'
                    : ''}
              </option>
            ))}
          </select>
        </label>
      )}

      {!sinPuertaElegida && (
        <>
          <div
            role="group"
            aria-label="Modo de registro"
            className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card p-1"
          >
            <button
              type="button"
              onClick={() => setAccion('in')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold transition-colors',
                accion === 'in'
                  ? 'bg-emerald-600 text-white'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <LogIn className="h-4 w-4" aria-hidden /> Entrada
            </button>
            <button
              type="button"
              onClick={() => setAccion('out')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold transition-colors',
                accion === 'out'
                  ? 'bg-amber-600 text-white'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <LogOut className="h-4 w-4" aria-hidden /> Salida
            </button>
          </div>

          {/* Solo cuenta para credenciales de proveedor (V-…); los invitados usan el selector de arriba. */}
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">
              Proveedores:{' '}
              {sentido === 'in'
                ? 'solo entrada'
                : sentido === 'out'
                  ? 'solo salida'
                  : 'alternar sola'}
            </summary>
            <fieldset className="mt-2 flex flex-wrap items-center gap-3">
              <legend className="sr-only">Proveedores: entrada o salida</legend>
              {(
                [
                  [null, 'Alternar sola'],
                  ['in', 'Entrada'],
                  ['out', 'Salida'],
                ] as const
              ).map(([valor, etiqueta]) => (
                <label key={etiqueta} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="sentido"
                    checked={sentido === valor}
                    onChange={() => setSentido(valor)}
                  />
                  {etiqueta}
                </label>
              ))}
            </fieldset>
          </details>

          {modo === 'lector' && (
            <EntradaLector
              ocupado={registrar.isPending}
              onCodigo={(code, method) => registrar.mutate({ code, method })}
            />
          )}
          {modo === 'camara' && (
            <div className="rounded-2xl bg-slate-950 p-4">
              <div className="mx-auto max-w-72 rounded-2xl ring-2 ring-brand-accent">
                <ScannerCamera
                  formats={FORMATOS_PUERTA}
                  paused={registrar.isPending}
                  onRead={(code) => registrar.mutate({ code, method: 'qr' })}
                />
              </div>
              <p className="mt-3 text-center text-sm font-semibold text-white">
                Apunta al código QR
              </p>
            </div>
          )}
          {modo === 'nombre' && (
            <BuscarPorNombre
              eventId={eventId}
              version={resultado}
              onRegistrar={(p) => registrar.mutate({ participantId: p.id, method: 'name' })}
            />
          )}

          {proveedor && (
            <ResultadoProveedor
              r={proveedor.r}
              ocupado={accesoProveedor.isPending}
              onForzar={(note) =>
                accesoProveedor.mutate({ code: proveedor.code, force: true, note })
              }
            />
          )}
          <ResultadoPuerta
            resultado={resultado}
            deshacible={deshacible}
            permiteWalkIn={permiteWalkIn}
            codigoInicial={ultimoCodigo}
            ocupadoWalkIn={registrarWalkIn.isPending}
            onWalkIn={(body) => registrarWalkIn.mutate(body)}
            onDeshacer={(id) => deshacer.mutate(id)}
            onElegir={(p) => registrar.mutate({ participantId: p.id, method: 'manual' })}
            onInscribir={
              puerta?.sessionId
                ? (p) => inscribir.mutate({ persona: p, sesion: puerta.sessionId! })
                : undefined
            }
          />
          {registrarWalkIn.error != null && <ErrorNote error={registrarWalkIn.error} />}
          {puedeAutorizar &&
            registrarWalkIn.error instanceof ApiError &&
            registrarWalkIn.error.code === 'DOOR_CAPACITY_REACHED' && (
              <button
                type="button"
                disabled={registrarWalkIn.isPending}
                onClick={() =>
                  registrarWalkIn.mutate({
                    ...registrarWalkIn.variables!,
                    authorizeOverLimit: true,
                  })
                }
                className="rounded-lg bg-brand px-3 py-2 text-sm font-bold text-(--brand-primary-contrast) disabled:opacity-50"
              >
                Autorizar sobre el tope y dejar entrar
              </button>
            )}
          {guardadoOffline && (
            <section
              role="status"
              aria-live="polite"
              className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
            >
              {guardadoOffline}
            </section>
          )}
          {inscribir.error != null && <ErrorNote error={inscribir.error} />}
          {registrar.error != null && (
            <div className="space-y-2">
              <ErrorNote error={registrar.error} />
              {registrar.error instanceof ApiError &&
                (registrar.error.code === 'DOOR_DOOR_CAPACITY_REACHED' ||
                  registrar.error.code === 'DOOR_CAPACITY_REACHED') &&
                puedeAutorizar &&
                registrarPadron.variables && (
                  <button
                    type="button"
                    disabled={registrarPadron.isPending}
                    onClick={() =>
                      registrarPadron.mutate({
                        ...registrarPadron.variables!,
                        authorizeOverLimit: true,
                      })
                    }
                    className="rounded-lg bg-brand px-3 py-2 text-sm font-bold text-(--brand-primary-contrast) disabled:opacity-50"
                  >
                    Autorizar sobre el aforo y dejar entrar
                  </button>
                )}
            </div>
          )}
          {deshacer.error != null && <ErrorNote error={deshacer.error} />}

          {recientes.length > 0 && (
            <section aria-label="Últimas entradas">
              <h2 className="text-sm font-bold">Últimas entradas</h2>
              <ul className="mt-1 divide-y divide-border text-sm">
                {recientes.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3 py-2">
                    <span className="truncate">{e.nombre}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">{e.hora}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Abajo, al alcance del pulgar. */}
          <div
            role="tablist"
            aria-label="Cómo identificar"
            className="sticky bottom-0 mt-auto grid grid-cols-3 gap-2 bg-background pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            {(
              [
                ['lector', 'Escribir ID', Keyboard],
                ['camara', 'Cámara', Camera],
                ['nombre', 'Buscar nombre', Search],
              ] as const
            ).map(([valor, etiqueta, Icono]) => (
              <button
                key={valor}
                type="button"
                role="tab"
                aria-selected={modo === valor}
                onClick={() => setModo(valor)}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 text-sm font-bold',
                  modo === valor
                    ? 'border-brand bg-brand text-(--brand-primary-contrast)'
                    : 'border-border bg-card',
                )}
              >
                <Icono className="h-4 w-4" aria-hidden /> {etiqueta}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

const horaCorta = (iso: string) =>
  new Date(iso).toLocaleString('es-DO', { weekday: 'short', hour: '2-digit', minute: '2-digit' })

/** Verde si pasa o sale; rojo con el motivo, sus franjas y "Pasar de todos modos" con nota. */
function ResultadoProveedor({
  r,
  ocupado,
  onForzar,
}: {
  r: VendorAccessResponse
  ocupado: boolean
  onForzar: (note: string) => void
}) {
  const [nota, setNota] = useState('')
  const pasa = r.result === 'allowed' || r.result === 'override'
  const titulo =
    r.result === 'not_found'
      ? 'No es proveedor del evento'
      : pasa
        ? r.direction === 'out'
          ? 'Salida'
          : 'Entrada de proveedor'
        : 'No puede entrar'
  return (
    <section
      role="status"
      aria-live="polite"
      className={cn(
        'rounded-2xl border-2 p-4',
        pasa
          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100'
          : 'border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100',
      )}
    >
      <p className="text-sm font-bold ">{titulo}</p>
      {r.staff && (
        <div className="mt-1 flex items-center gap-3">
          {r.staff.photoUrl && <FotoPersona persona={r.staff} tamano="h-24 w-24" />}
          <p className="text-2xl font-black">{r.staff.fullName}</p>
        </div>
      )}
      {r.vendorName && (
        <p className="text-sm opacity-80">
          {[r.vendorName, r.staff?.position, r.windowName].filter(Boolean).join(' · ')}
        </p>
      )}
      <p className="mt-1 text-sm">{r.message}</p>
      {r.result === 'denied_window' && r.windows.length > 0 && (
        <ul className="mt-1 text-sm">
          {r.windows.map((w) => (
            <li key={w.id}>
              {w.name}: {horaCorta(w.startsAt)} a {horaCorta(w.endsAt)}
            </li>
          ))}
        </ul>
      )}
      {!pasa && r.staff && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (nota.trim()) onForzar(nota.trim())
          }}
        >
          <input
            aria-label="Nota para dejar pasar"
            placeholder="Motivo (lo autorizó…)"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-border bg-white/80 px-3 py-2 text-sm text-slate-900"
          />
          <button
            type="submit"
            disabled={ocupado || !nota.trim()}
            className="rounded-lg bg-white/80 px-3 py-2 text-sm font-bold hover:bg-white disabled:opacity-50 dark:bg-black/20"
          >
            Pasar de todos modos
          </button>
        </form>
      )}
    </section>
  )
}

const pareceId = (s: string) =>
  s.length > 0 && s.length <= 30 && !/\s/.test(s) && !s.includes('://')

function ResultadoPuerta({
  resultado,
  deshacible,
  permiteWalkIn,
  codigoInicial,
  ocupadoWalkIn,
  onWalkIn,
  onDeshacer,
  onElegir,
  onInscribir,
}: {
  resultado: DoorCheckInResponse | null
  deshacible: number
  permiteWalkIn: boolean
  codigoInicial: string
  ocupadoWalkIn: boolean
  onWalkIn: (body: { fullName: string; idNumber: string; email?: string | null }) => void
  onDeshacer: (checkInId: string) => void
  onElegir: (p: DoorPerson) => void
  /** Solo en la puerta de una sesión: inscribe a la persona y vuelve a intentar la entrada. */
  onInscribir?: (p: DoorPerson) => void
}) {
  if (!resultado) return null
  const p = resultado.person
  const tono = {
    entered:
      'border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100',
    exited:
      'border-emerald-300 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100',
    already: 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100',
    not_inside:
      'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100',
    not_found: 'border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100',
    ambiguous: 'border-sky-300 bg-sky-50 text-sky-900 dark:bg-sky-950/40 dark:text-sky-100',
    not_registered:
      'border-rose-300 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100',
  }[resultado.status]
  const titulo = {
    entered: 'Puede pasar',
    exited: 'Salida registrada',
    already: 'Ya había entrado',
    not_inside: 'No tiene entrada activa',
    not_found: 'No autorizado',
    ambiguous: 'Varias personas con ese código: elige una',
    not_registered: 'No está inscrita en esta sesión',
  }[resultado.status]
  return (
    <section
      role="status"
      aria-live="polite"
      className={cn('rounded-3xl border-2 p-5 shadow-lg', tono)}
    >
      <p className="text-sm font-bold ">{titulo}</p>
      {resultado.status === 'not_found' &&
        (permiteWalkIn ? (
          <FormularioWalkIn
            key={codigoInicial}
            codigoInicial={pareceId(codigoInicial) ? codigoInicial : ''}
            ocupado={ocupadoWalkIn}
            onGuardar={onWalkIn}
          />
        ) : (
          <p className="mt-1 text-sm">No autorizado: no está en la lista del evento.</p>
        ))}
      {p && (
        <>
          <p className="mt-1 text-2xl font-black">{p.name}</p>
          <p className="text-sm opacity-80">
            {[p.employeeCode, p.detail].filter(Boolean).join(' · ')}
          </p>
          {resultado.status === 'already' && p.checkedInAt && (
            <p className="mt-1 text-sm">
              {formatDateTime(p.checkedInAt)}
              {p.doorName && ` por ${p.doorName}`}
              {p.checkedInByName && ` · registró ${p.checkedInByName}`}
            </p>
          )}
        </>
      )}
      {resultado.status === 'not_registered' && (
        <>
          {resultado.detail && <p className="mt-1 text-sm">{resultado.detail}</p>}
          {onInscribir && p && (
            <button
              type="button"
              onClick={() => onInscribir(p)}
              className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-sm font-bold hover:bg-white dark:bg-black/20"
            >
              Inscribir aquí y registrar la entrada
            </button>
          )}
        </>
      )}
      {resultado.status === 'ambiguous' && (
        <ul className="mt-2 space-y-1">
          {resultado.candidates.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onElegir(c)}
                className="w-full rounded-lg bg-white/70 px-3 py-2 text-left font-semibold hover:bg-white dark:bg-black/20"
              >
                {c.name}{' '}
                <span className="font-normal opacity-70">· {c.employeeCode ?? c.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {resultado.status === 'entered' && resultado.checkInId && deshacible > 0 && (
        <button
          type="button"
          onClick={() => onDeshacer(resultado.checkInId!)}
          className="mt-2 inline-flex items-center gap-1 text-sm font-semibold underline"
        >
          <Undo2 className="h-4 w-4" aria-hidden /> Deshacer ({deshacible})
        </button>
      )}
    </section>
  )
}

function FormularioWalkIn({
  codigoInicial,
  ocupado,
  onGuardar,
}: {
  codigoInicial: string
  ocupado: boolean
  onGuardar: (body: { fullName: string; idNumber: string; email?: string | null }) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const [fullName, setFullName] = useState('')
  const [idNumber, setIdNumber] = useState(codigoInicial)
  const [email, setEmail] = useState('')
  if (!abierto) {
    return (
      <div className="mt-2 space-y-2">
        <p className="text-sm">No está en la lista del evento.</p>
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="rounded-lg bg-white/80 px-3 py-2 text-sm font-bold hover:bg-white dark:bg-black/20"
        >
          Registrar en la puerta
        </button>
      </div>
    )
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || !idNumber.trim()) return
    onGuardar({
      fullName: fullName.trim(),
      idNumber: idNumber.trim(),
      email: email.trim() || null,
    })
  }
  return (
    <form onSubmit={submit} className="mt-3 space-y-2">
      <input
        aria-label="Nombre completo"
        placeholder="Nombre completo"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        required
        autoFocus
        className="w-full rounded-lg border border-border bg-white/90 px-3 py-2 text-sm text-slate-900"
      />
      <input
        aria-label="ID o cédula"
        placeholder="ID o cédula"
        value={idNumber}
        onChange={(e) => setIdNumber(e.target.value)}
        required
        className="w-full rounded-lg border border-border bg-white/90 px-3 py-2 text-sm text-slate-900"
      />
      <input
        type="email"
        aria-label="Correo (opcional)"
        placeholder="Correo (opcional)"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded-lg border border-border bg-white/90 px-3 py-2 text-sm text-slate-900"
      />
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={ocupado || !fullName.trim() || !idNumber.trim()}
          className="rounded-lg bg-brand px-3 py-2 text-sm font-bold text-(--brand-primary-contrast) disabled:opacity-50"
        >
          {ocupado ? 'Registrando…' : 'Registrar y dejar entrar'}
        </button>
        <button
          type="button"
          onClick={() => setAbierto(false)}
          className="rounded-lg bg-white/80 px-3 py-2 text-sm font-semibold hover:bg-white dark:bg-black/20"
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}

/**
 * Un lector físico escribe el código como un teclado y termina en Enter; también sirve para teclear
 * el ID o la cédula a mano. El campo vuelve a tomar el foco solo, para el siguiente.
 */
function EntradaLector({
  ocupado,
  onCodigo,
}: {
  ocupado: boolean
  onCodigo: (code: string, method: DoorCheckInMethod) => void
}) {
  const [valor, setValor] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!ocupado) input.current?.focus()
  }, [ocupado])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const code = valor.trim()
    if (!code) return
    // Lo que llega muy largo o con letras y cifras mezcladas suele venir del lector.
    onCodigo(code, code.length > 14 ? 'barcode' : 'typed_id')
    setValor('')
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        ref={input}
        aria-label="Código, ID o cédula"
        placeholder="Escanea o escribe el ID y Enter"
        value={valor}
        autoComplete="off"
        onChange={(e) => setValor(e.target.value)}
        className="min-w-0 flex-1 rounded-lg border border-border bg-card px-3 py-3 text-lg"
      />
      <button
        type="submit"
        disabled={ocupado || !valor.trim()}
        className="rounded-lg bg-brand px-4 font-bold text-(--brand-primary-contrast) disabled:opacity-50"
      >
        Registrar
      </button>
    </form>
  )
}

function BuscarPorNombre({
  eventId,
  version,
  onRegistrar,
}: {
  eventId: string
  version: unknown
  onRegistrar: (p: DoorPerson) => void
}) {
  const [q, setQ] = useState('')
  const { data, refetch } = useQuery({
    queryKey: ['puerta-personas', eventId, q],
    queryFn: () => api.searchDoorPeople(eventId, { q, pageSize: 30 }),
    enabled: q.trim().length >= 2,
  })
  useEffect(() => {
    if (q.trim().length >= 2) void refetch()
    // Tras cada entrada la lista se relee: quien entró aparece marcado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version])
  return (
    <div className="space-y-2">
      <input
        aria-label="Buscar por nombre o ID"
        placeholder="Nombre o ID (al menos 2 letras)"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-full rounded-lg border border-border bg-card px-3 py-3 text-base"
      />
      {data && (
        <p className="text-xs text-muted-foreground">
          {data.total} {data.total === 1 ? 'persona' : 'personas'}
        </p>
      )}
      <ul className="divide-y divide-border rounded-xl border border-border">
        {(data?.items ?? []).map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{p.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {[p.employeeCode, p.detail].filter(Boolean).join(' · ')}
                {p.checkedIn && p.checkedInAt && ` · entró ${formatDateTime(p.checkedInAt)}`}
              </span>
            </span>
            {p.checkedIn ? (
              <span className="shrink-0 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                Ya entró
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onRegistrar(p)}
                className="shrink-0 rounded-lg bg-brand px-3 py-1.5 text-sm font-bold text-(--brand-primary-contrast)"
              >
                Registrar entrada
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function TableroLlegadas({ resumen }: { resumen: DoorSummary }) {
  const byHour = resumen.byHour ?? []
  const byHost = resumen.byHost ?? []
  const byMethod = resumen.byMethod ?? []

  return (
    <section
      aria-label="Tablero de llegadas"
      className="space-y-3 rounded-2xl border border-border bg-card p-4 text-xs"
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg bg-muted/50 p-2.5">
          <span className="block text-muted-foreground">Padrón</span>
          <strong className="text-base font-black tabular-nums">{resumen.registered}</strong>
        </div>
        <div className="rounded-lg bg-muted/50 p-2.5">
          <span className="block text-muted-foreground">Únicos</span>
          <strong className="text-base font-black tabular-nums">
            {resumen.checkedInUnique ?? resumen.checkedIn}
          </strong>
        </div>
        <div className="rounded-lg bg-muted/50 p-2.5">
          <span className="block text-muted-foreground">Dentro ahora</span>
          <strong className="text-base font-black tabular-nums">
            {resumen.currentlyInside ?? resumen.checkedIn}
          </strong>
        </div>
        <div className="rounded-lg bg-muted/50 p-2.5">
          <span className="block text-muted-foreground">Salidas</span>
          <strong className="text-base font-black tabular-nums">
            {resumen.checkedOutTotal ?? 0}
          </strong>
        </div>
      </div>

      {(resumen.byDoorDetail ?? resumen.byDoor).length > 0 && (
        <div>
          <h2 className="mb-1 font-bold text-muted-foreground">Por puerta</h2>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {(resumen.byDoorDetail ?? resumen.byDoor).map((d) => (
              <li key={d.doorId ?? d.label} className="flex justify-between px-2.5 py-1.5">
                <span className="font-semibold">{d.doorName ?? d.label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {d.inCount ?? d.count} ent.
                  {d.currentlyInside != null && ` · ${d.currentlyInside} dentro`}
                  {d.capacity != null && ` / ${d.capacity}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {byHour.length > 0 && (
        <div>
          <h2 className="mb-1 font-bold text-muted-foreground">Por hora</h2>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {byHour.map((h) => (
              <li key={h.hourIso} className="flex justify-between px-2.5 py-1.5 tabular-nums">
                <span>
                  {new Date(h.hourIso).toLocaleTimeString('es-DO', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span>
                  +{h.inCount} / -{h.outCount}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {byHost.length > 0 && (
        <div>
          <h2 className="mb-1 font-bold text-muted-foreground">Por anfitrión / área</h2>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {byHost.map((h) => (
              <li key={h.hostLabel} className="flex justify-between px-2.5 py-1.5">
                <span className="truncate font-semibold">{h.hostLabel}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {h.checkedIn} / {h.registered}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {byMethod.length > 0 && (
        <p className="text-muted-foreground">
          Métodos: {byMethod.map((m) => `${m.method} (${m.count})`).join(', ')}.
        </p>
      )}
    </section>
  )
}
