import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Ban, Maximize2, Smartphone } from 'lucide-react'
import { IconoEnVivo, IconoGirar, IconoProyector } from '@/components/icons/sorteo360'
import type { PrizeResponse } from '@/api/types'
import { useCan } from '@/auth/AuthProvider'
import { ROLES } from '@/auth/roles'
import { Button } from '@/components/ui/Button'
import { ErrorNote, Spinner } from '@/components/ui/Feedback'
import { Field, Select } from '@/components/ui/Field'
import { camposDe } from '../camposVisibles'
import { useDrawPrizes, useRaffle, useScreenTemplate, useUpdateRaffle } from '../hooks'
import { conDiseno, disenoDe } from '../diseno'
import { useBranding } from '@/lib/branding'
import { useEvento } from '@/features/eventos/hooks'
import { liveDraw } from '../raffleView'
import {
  abrirCanalProyector,
  rutaProyector,
  useProyectorConectado,
  type MensajeProyector,
} from '../proyeccion'
import {
  duracionLote,
  filaDe,
  barajar,
  gruposDePremios,
  guardarAjustes,
  leerAjustes,
  LOTES,
  MAX_POR_PANTALLA,
  esFormatoAnimado,
  etiquetaDeRonda,
  pendientes,
  type AjustesTablero,
  type EstadoTablero,
  type FilaTablero,
  type Identificador,
  type Pantalla,
  FONDO_BLANCO,
  FONDO_LIBRETA,
  LETRAS_VERDE,
} from '../tablero'
import { TableroGanadores } from './TableroGanadores'
import { VoidDrawModal } from './VoidDrawModal'
import { PresenciaLote } from './PresenciaLote'
import { GanadoresSinConfirmar } from './GanadoresSinConfirmar'
import { ControlRemotoModal } from './ControlRemotoModal'
import { useCanalEnVivo, usePublicarEstado } from '../remoto'
import { segundosDePresencia } from '../presencia'

/**
 * La consola del tablero de ganadores: elige el grupo de premios, sortea un lote con un botón y
 * muestra el resultado aquí y en el proyector. Cada premio lo sortea el servicio, uno por uno; la
 * animación solo revela lo que él eligió.
 */
export function TableroConsola({ eventId }: { eventId: string }) {
  const { data: sorteo, isLoading, error } = useRaffle(eventId)
  const drawPrizes = useDrawPrizes(eventId)
  const canDraw = useCan(ROLES.rafflesDraw)
  // Con el proyector abierto, esta ventana es el control remoto: no repite la pantalla del público.
  const control = useProyectorConectado(eventId)

  const [ajustes, setAjustesState] = useState<AjustesTablero>(() => leerAjustes(eventId))
  const canWrite = useCan(ROLES.rafflesWrite)
  const updateRaffle = useUpdateRaffle(eventId)
  const branding = useBranding(eventId)
  const { data: evento } = useEvento(eventId)
  const diseno = disenoDe(sorteo)
  const { data: plantilla } = useScreenTemplate()
  // Al leer el sorteo, mandan los ajustes guardados en él (los de cualquier laptop).
  const ajustesGuardados = JSON.stringify(diseno.tablero ?? null)
  useEffect(() => {
    const guardados = JSON.parse(ajustesGuardados) as Partial<AjustesTablero> | null
    if (guardados) setAjustesState((a) => ({ ...a, ...guardados }))
  }, [ajustesGuardados])
  const guardarEnSorteo = useRef<number | undefined>(undefined)
  const [grupoElegido, setGrupoElegido] = useState<string | null>(null)
  const [filas, setFilas] = useState<FilaTablero[]>([])
  /** Los premios del último lote: desde aquí se anula a quien no se presentó. */
  const [delLote, setDelLote] = useState<PrizeResponse[]>([])
  const [anulando, setAnulando] = useState<PrizeResponse | null>(null)
  /** Esperando a que los ganadores del lote se presenten en la sala (si el sorteo lo pide). */
  const [presenciaHasta, setPresenciaHasta] = useState<number | null>(null)
  const esperandoPresencia = presenciaHasta !== null
  const [lote, setLote] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [drawError, setDrawError] = useState<unknown>(null)
  const pantallaRef = useRef<HTMLDivElement>(null)
  const [enPantallaCompleta, setEnPantallaCompleta] = useState(false)
  useEffect(() => {
    const cambio = () => setEnPantallaCompleta(document.fullscreenElement === pantallaRef.current)
    document.addEventListener('fullscreenchange', cambio)
    return () => document.removeEventListener('fullscreenchange', cambio)
  }, [])

  const setAjustes = (cambio: Partial<AjustesTablero>) =>
    setAjustesState((a) => {
      const next = { ...a, ...cambio }
      guardarAjustes(eventId, next)
      // Al sorteo, sin cada pulsación de un selector de color: medio segundo después del último.
      if (canWrite.allowed && sorteo) {
        window.clearTimeout(guardarEnSorteo.current)
        guardarEnSorteo.current = window.setTimeout(
          () => updateRaffle.mutate({ displaySettings: conDiseno(sorteo, { tablero: next }) }),
          600,
        )
      }
      return next
    })

  const grupos = useMemo(() => (sorteo ? gruposDePremios(sorteo) : []), [sorteo])
  const grupo =
    grupos.find((g) => g.clave === grupoElegido) ??
    grupos.find((g) => pendientes(g).length > 0) ??
    grupos[grupos.length - 1]
  const quedan = grupo ? pendientes(grupo).length : 0
  const premioImagen = grupo?.premios.find((p) => p.imageUrl)?.imageUrl ?? null
  // Un grupo con foto es premio principal: se sortea uno a uno, con la foto en pantalla.
  const principal = premioImagen !== null
  const enLote = Math.min(principal ? 1 : ajustes.porLote, MAX_POR_PANTALLA, quedan)

  const estado: EstadoTablero = {
    ronda: grupo?.ronda ?? null,
    rondaNombre: grupo?.rondaNombre ?? null,
    premioNombre: grupo?.nombre ?? null,
    premioPatrocinador: grupo?.patrocinador ?? null,
    navidad: ajustes.navidad,
    pantalla: ajustes.pantalla,
    marco: ajustes.marco,
    colorFondo: ajustes.colorFondo,
    colorLetras: ajustes.colorLetras,
    tipoTitulo: ajustes.tipoTitulo,
    cifrasDoradas: ajustes.cifrasDoradas,
    principalSolo: ajustes.principalSolo,
    tipografia: diseno.tipografia ?? null,
    modulos: diseno.modulos,
    pantallaPropia: diseno.usarPantallaPropia
      ? (diseno.pantallaPropia ?? plantilla?.customScreen ?? null)
      : null,
    marcoUrl: diseno.marco?.url ?? null,
    formato: esFormatoAnimado(diseno.formato) ? diseno.formato : null,
    presenciaHasta: ajustes.presenciaEnPantalla ? presenciaHasta : null,
    premioImagen,
    principal,
    total: grupo?.premios.length ?? 0,
    quedan,
    filas,
    lote,
  }

  // El proyector recibe cada cambio, y al abrirse pide el estado actual con 'hola'.
  const canalRef = useRef<BroadcastChannel | null>(null)
  const estadoRef = useRef(estado)
  useEffect(() => {
    const canal = abrirCanalProyector(eventId)
    canalRef.current = canal
    if (!canal) return
    canal.onmessage = (e: MessageEvent<{ tipo: string }>) => {
      if (e.data.tipo === 'hola')
        canal.postMessage({
          tipo: 'tablero',
          tablero: estadoRef.current,
        } satisfies MensajeProyector)
    }
    return () => canal.close()
  }, [eventId])
  const claveEstado = JSON.stringify(estado)
  useEffect(() => {
    estadoRef.current = JSON.parse(claveEstado) as EstadoTablero
    canalRef.current?.postMessage({
      tipo: 'tablero',
      tablero: estadoRef.current,
    } satisfies MensajeProyector)
  }, [claveEstado])

  const sortearLote = async () => {
    if (!grupo || enLote === 0) return
    // Fija el grupo: si el lote lo completa, la pantalla no salta al siguiente con estos ganadores.
    setGrupoElegido(grupo.clave)
    setOcupado(true)
    setDrawError(null)
    const { drawn, error } = await drawPrizes(
      pendientes(grupo)
        .slice(0, enLote)
        .map((p) => p.id),
    )
    if (error) setDrawError(error)
    const nuevas = drawn.map((p) => filaDe(p, ajustes, camposDe(sorteo))).filter((f) => f !== null)
    setFilas(barajar(nuevas))
    setDelLote(drawn)
    setLote((n) => n + 1)
    // La cuenta de presencia empieza cuando el público ya ve los nombres.
    window.setTimeout(
      () => {
        setOcupado(false)
        if (sorteo?.requiresPresenceConfirmation && nuevas.length)
          setPresenciaHasta(Date.now() + segundosDePresencia(sorteo) * 1000)
      },
      nuevas.length ? duracionLote(nuevas.length, principal) : 0,
    )
  }

  /** Un anulado sale de la pantalla y su premio vuelve al grupo. */
  const quitarDelLote = (premio: PrizeResponse) => {
    const drawId = liveDraw(premio)?.id
    setFilas((fs) => fs.filter((f) => f.id !== drawId))
    setDelLote((ps) => ps.filter((p) => p.id !== premio.id))
  }

  const puedeSortear =
    sorteo?.state === 'in_progress' &&
    canDraw.allowed &&
    !ocupado &&
    !esperandoPresencia &&
    enLote > 0
  // En pantalla completa no hay botones: Enter o la barra espaciadora sortean el lote.
  const pantallaCompleta = () => {
    void pantallaRef.current?.requestFullscreen?.()
    pantallaRef.current?.focus()
  }

  // Como control remoto, Enter o la barra espaciadora sortean desde cualquier parte de la ventana
  // (menos dentro de un campo o un botón, que ya usan esas teclas).
  const sortearRef = useRef<() => void>(() => {})
  sortearRef.current = () => {
    if (puedeSortear) void sortearLote()
  }
  useEffect(() => {
    if (!control) return
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      const t = e.target as HTMLElement | null
      if (t?.closest('input, select, textarea, button, summary, [role="dialog"]')) return
      e.preventDefault()
      sortearRef.current()
    }
    window.addEventListener('keydown', alPulsar)
    return () => window.removeEventListener('keydown', alPulsar)
  }, [control])

  // El control remoto del presentador: manda órdenes por el canal en vivo y ve lo que se publica.
  const elegirGrupo = (clave: string) => {
    setGrupoElegido(clave)
    setFilas([])
    setDelLote([])
  }
  useCanalEnVivo(eventId, (c) => {
    if (c.accion === 'sortear') sortearRef.current()
    else if (c.accion === 'grupo') elegirGrupo(c.clave)
    else {
      const i = grupos.findIndex((g) => g.clave === grupo?.clave)
      const siguiente =
        grupos.slice(i + 1).find((g) => pendientes(g).length > 0) ??
        grupos.find((g) => pendientes(g).length > 0)
      if (siguiente) elegirGrupo(siguiente.clave)
    }
  })
  usePublicarEstado(
    eventId,
    sorteo
      ? {
          tablero: estado,
          grupos: grupos.map((g) => ({
            clave: g.clave,
            etiqueta: `${etiquetaDeRonda(g.ronda, g.rondaNombre)} · ${g.nombre}`,
            quedan: pendientes(g).length,
          })),
          grupoActual: grupo?.clave ?? null,
          enLote,
          puedeSortear,
          motivo:
            sorteo.state !== 'in_progress'
              ? 'El sorteo no está en curso.'
              : esperandoPresencia
                ? 'Esperando la presencia de los ganadores.'
                : ocupado
                  ? 'Sorteando…'
                  : enLote === 0
                    ? 'Este grupo ya no tiene premios.'
                    : null,
        }
      : null,
    canDraw.allowed,
  )
  const [verRemoto, setVerRemoto] = useState(false)

  if (isLoading) return <Spinner />
  if (error != null || !sorteo) return <ErrorNote error={error} />

  const enCurso = sorteo.state === 'in_progress'

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Sorteo en vivo</h1>
        {evento && <p className="text-sm text-muted-foreground">{evento.name}</p>}
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/sorteo/sorteos/${eventId}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} /> Volver al sorteo
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              window.open(rutaProyector(eventId), 'sorteo360-proyector', 'width=1366,height=768')
            }
          >
            <IconoProyector className="mr-1.5 h-4 w-4" />{' '}
            {control ? 'Traer el proyector' : 'Abrir proyector'}
          </Button>
          <Button type="button" variant="outline" onClick={() => setVerRemoto(true)}>
            <Smartphone className="mr-1.5 h-4 w-4" /> Control remoto
          </Button>
          {!control && (
            <Button type="button" variant="outline" onClick={pantallaCompleta}>
              <Maximize2 className="mr-1.5 h-4 w-4" /> Pantalla completa
            </Button>
          )}
        </div>
      </div>

      {/* Lo de cada giro arriba y a mano: qué grupo y el botón. Los ajustes de la pantalla, que
          se fijan una vez antes de la fiesta, quedan plegados debajo. */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1">
            <Field label="Grupo de premios">
              <Select value={grupo?.clave ?? ''} onChange={(e) => elegirGrupo(e.target.value)}>
                {grupos.map((g) => (
                  <option key={g.clave} value={g.clave}>
                    {etiquetaDeRonda(g.ronda, g.rondaNombre)} · {g.nombre}
                    {g.valor ? ` (${g.valor})` : ''} · quedan {pendientes(g).length} de{' '}
                    {g.premios.length}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="w-full lg:w-44">
            <Field label="Por lote">
              <Select
                value={principal ? 1 : ajustes.porLote}
                disabled={principal}
                title={principal ? 'Los premios con foto se sortean uno a uno.' : undefined}
                onChange={(e) => setAjustes({ porLote: Number(e.target.value) })}
              >
                {LOTES.map((n) => (
                  <option key={n} value={n}>
                    {n} premio{n === 1 ? '' : 's'}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Button
            type="button"
            size="lg"
            onClick={() => void sortearLote()}
            disabled={!puedeSortear}
            title={!canDraw.allowed ? canDraw.title : undefined}
            className="bg-brand text-(--brand-primary-contrast) hover:bg-brand-deep"
          >
            <IconoGirar className="mr-1.5 h-4 w-4" />
            {ocupado
              ? 'Sorteando…'
              : esperandoPresencia
                ? 'Esperando presencia…'
                : enLote === 0
                  ? 'Grupo completo'
                  : `Sortear ${enLote} premio${enLote === 1 ? '' : 's'}`}
          </Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
          {principal && quedan > 0 && 'Premio principal: uno a uno, con la foto. '}
          {!enCurso
            ? 'El sorteo tiene que estar iniciado.'
            : quedan === 0
              ? 'Este grupo está completo: elige el siguiente.'
              : `Quedan ${quedan} de ${grupo?.premios.length ?? 0} en este grupo.`}
        </p>

        <details className="group mt-4 border-t border-border pt-3">
          <summary className="cursor-pointer list-none text-sm font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
            <span className="inline-block transition-transform group-open:rotate-90">›</span>{' '}
            Ajustes de la pantalla
          </summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Número que se muestra">
              <Select
                value={ajustes.identificador}
                onChange={(e) => setAjustes({ identificador: e.target.value as Identificador })}
              >
                <option value="empleado">ID de empleado</option>
                <option value="boleto">Número de boleto</option>
              </Select>
            </Field>
            <Field label="Color de las cifras">
              <Select
                value={ajustes.cifrasDoradas ? 'dorado' : 'blanco'}
                onChange={(e) => setAjustes({ cifrasDoradas: e.target.value === 'dorado' })}
              >
                <option value="blanco">Blanco</option>
                <option value="dorado">Dorado</option>
              </Select>
            </Field>
            <Field label="Diseño">
              <Select
                value={ajustes.pantalla}
                onChange={(e) => setAjustes({ pantalla: e.target.value as Pantalla })}
              >
                <option value="clasica">Clásica</option>
                <option value="libreta">Libreta</option>
              </Select>
            </Field>
            {ajustes.pantalla === 'clasica' && (
              <Field label="Premio con foto">
                <Select
                  value={ajustes.principalSolo ? 'solo' : 'completo'}
                  onChange={(e) => setAjustes({ principalSolo: e.target.value === 'solo' })}
                >
                  <option value="completo">Con la ronda y el premio</option>
                  <option value="solo">Solo foto y ganador, al centro</option>
                </Select>
              </Field>
            )}
            <Field label="Color del fondo">
              <div className="flex gap-2">
                <input
                  type="color"
                  value={ajustes.colorFondo}
                  onChange={(e) => setAjustes({ colorFondo: e.target.value })}
                  aria-label="Color del fondo de la pantalla"
                  className="h-10.5 min-w-0 flex-1 cursor-pointer rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
                />
                <Button
                  type="button"
                  variant="ghost"
                  disabled={ajustes.colorFondo === FONDO_LIBRETA}
                  onClick={() => setAjustes({ colorFondo: FONDO_LIBRETA })}
                >
                  Marfil
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={ajustes.colorFondo === FONDO_BLANCO}
                  onClick={() => setAjustes({ colorFondo: FONDO_BLANCO })}
                >
                  Blanco
                </Button>
              </div>
            </Field>
            {ajustes.pantalla === 'clasica' && (
              <Field label="Color de las letras">
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={ajustes.colorLetras}
                    onChange={(e) => setAjustes({ colorLetras: e.target.value })}
                    aria-label="Color de los nombres y el premio"
                    className="h-10.5 min-w-0 flex-1 cursor-pointer rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={ajustes.colorLetras === LETRAS_VERDE}
                    onClick={() => setAjustes({ colorLetras: LETRAS_VERDE })}
                  >
                    Verde
                  </Button>
                </div>
              </Field>
            )}
            {sorteo.requiresPresenceConfirmation && (
              <Field label="Cuenta de presencia">
                <label className="flex h-10.5 cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={ajustes.presenciaEnPantalla}
                    onChange={(e) => setAjustes({ presenciaEnPantalla: e.target.checked })}
                  />
                  Mostrarla también en la pantalla
                </label>
              </Field>
            )}
            <Field label="Marco">
              <label className="flex h-10.5 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={ajustes.marco}
                  onChange={(e) => setAjustes({ marco: e.target.checked })}
                />
                {ajustes.pantalla === 'libreta'
                  ? 'Mostrar el marco dorado'
                  : 'Mostrar el marco navideño'}
              </label>
            </Field>
            <Field label="Nombres">
              <label className="flex h-10.5 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={ajustes.tipoTitulo}
                  onChange={(e) => setAjustes({ tipoTitulo: e.target.checked })}
                />
                Nombre y área en tipo título
              </label>
            </Field>
            <Field label="Decoración">
              <label className="flex h-10.5 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={ajustes.navidad}
                  onChange={(e) => setAjustes({ navidad: e.target.checked })}
                />
                Adornos navideños
              </label>
            </Field>
          </div>
        </details>
      </section>
      {drawError != null && <ErrorNote error={drawError} />}
      {sorteo && <GanadoresSinConfirmar eventId={eventId} sorteo={sorteo} compacto />}
      {verRemoto && <ControlRemotoModal eventId={eventId} onClose={() => setVerRemoto(false)} />}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_16rem]">
        {control ? (
          <section
            className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center"
            aria-live="polite"
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                <IconoEnVivo className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-bold text-foreground">Control remoto</p>
                <p className="text-sm text-muted-foreground">
                  Los resultados se ven en la ventana del proyector. Desde aquí se sortea y se
                  anula; Enter o la barra espaciadora también sortean.
                </p>
              </div>
            </div>
            <details className="group sm:w-72">
              <summary className="cursor-pointer list-none text-sm font-semibold text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                <span className="inline-block transition-transform group-open:rotate-90">›</span>{' '}
                Ver lo que ve el público
              </summary>
              <div className="mt-2 overflow-hidden rounded-lg border border-border bg-white">
                <TableroGanadores estado={estado} logoUrl={branding.logoUrl ?? ''} />
              </div>
            </details>
          </section>
        ) : (
          <div
            ref={pantallaRef}
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              if (puedeSortear) void sortearLote()
            }}
            className="overflow-hidden rounded-2xl border border-border bg-white [&:fullscreen]:rounded-none [&:fullscreen]:border-0"
          >
            <TableroGanadores
              estado={estado}
              logoUrl={branding.logoUrl ?? ''}
              llenar={enPantallaCompleta}
            />
          </div>
        )}
        <section aria-labelledby="orden-premios">
          <h2 id="orden-premios" className="text-base font-bold text-foreground">
            Orden de premios
          </h2>
          <ol className="mt-2 max-h-112 divide-y divide-border overflow-y-auto rounded-2xl border border-border bg-card">
            {grupos.map((g) => (
              <li key={g.clave}>
                <button
                  type="button"
                  aria-current={g.clave === grupo?.clave || undefined}
                  onClick={() => elegirGrupo(g.clave)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted aria-[current]:bg-brand/10"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">{g.nombre}</span>
                    <span className="block text-xs text-muted-foreground">
                      {etiquetaDeRonda(g.ronda, g.rondaNombre)}
                    </span>
                  </span>
                  <span className="text-sm font-bold tabular-nums text-muted-foreground">
                    {pendientes(g).length}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Quien no se presenta se anula aquí: sale de la pantalla y su premio vuelve al grupo. */}
      {delLote.some((p) => liveDraw(p)) && (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <h3 className="text-sm font-bold text-foreground">Ganadores de este lote</h3>
          <ul className="mt-2 divide-y divide-border">
            {delLote.map((p) => {
              const d = liveDraw(p)
              const fila = filas.find((f) => f.id === d?.id)
              if (!d || !fila) return null
              return (
                <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-mono tabular-nums text-muted-foreground">
                      {fila.numero}
                    </span>{' '}
                    <span className="font-semibold text-foreground">{fila.nombre}</span>
                    {fila.detalle && (
                      <span className="text-muted-foreground"> · {fila.detalle}</span>
                    )}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setAnulando(p)}
                    disabled={!canDraw.allowed || ocupado}
                    title={!canDraw.allowed ? canDraw.title : undefined}
                  >
                    <Ban className="mr-1 h-3.5 w-3.5" /> No se presentó
                  </Button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {presenciaHasta !== null && (
        <PresenciaLote
          eventId={eventId}
          premios={delLote}
          filas={filas}
          hasta={presenciaHasta}
          segundosPresencia={segundosDePresencia(sorteo)}
          onListo={() => setPresenciaHasta(null)}
        />
      )}

      {anulando && liveDraw(anulando) && (
        <VoidDrawModal
          eventId={eventId}
          prize={anulando}
          draw={liveDraw(anulando)!}
          initialCode="absent"
          onVoided={() => {
            quitarDelLote(anulando)
            setAnulando(null)
          }}
          onClose={() => setAnulando(null)}
        />
      )}
    </div>
  )
}
