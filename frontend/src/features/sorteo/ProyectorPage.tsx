import { Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { UserCheck } from 'lucide-react'
import { IconoPremio } from '@/components/icons/sorteo360'
import { useCurrentAccount } from '@/features/cuenta/hooks'
import { useBranding, useServerBranding } from '@/lib/branding'
import { cssUrl } from '@/lib/safeUrl'
import { RuletaAnimacion } from './components/RuletaAnimacion'
import { TableroGanadores } from './components/TableroGanadores'
import { fireBurst, fireConfetti } from './confetti'
import { textoDeBoletos } from './boleto'
import { useEvento } from '@/features/eventos/hooks'
import { usePrizeEligible, useRaffle, useRaffleParticipants, useScreenTemplate } from './hooks'
import { disenoDe, moduloVisible, textoDePantalla } from './diseno'
import { pantallaPropiaDe, type DatosPantallaPropia } from './pantallasEmpresa/registro'
import { prizesOf, sinPuerta } from './raffleView'
import { abrirCanalProyector, type MensajeProyector, type SenalProyector } from './proyeccion'
import { FotoPremio } from './components/FotoPremio'
import { QrCodeCanvas } from '@/features/ruleta-stand/QrCodeCanvas'

/**
 * La pantalla del salón: solo lo que ve el público, sin un botón. La maneja la consola del
 * operador por `BroadcastChannel` (ver `proyeccion.ts`); se abre desde "Modo proyector" y se
 * arrastra a la segunda pantalla.
 */
export function ProyectorPage() {
  const { eventId = '' } = useParams<{ eventId: string }>()
  const { data: account } = useCurrentAccount()
  const proyectorPermitido = account ? account.features.projector : true
  useServerBranding(eventId)
  const branding = useBranding(eventId)
  const [estado, setEstado] = useState<MensajeProyector>({
    tipo: 'espera',
    premio: null,
    mostrarPremio: true,
  })
  const [presente, setPresente] = useState(false)
  const { data: evento } = useEvento(eventId)
  // El registro por QR es del evento dueño del padrón (el padre, en un sorteo de un evento).
  const { data: padre } = useEvento(evento?.parentEventId ?? '')
  const dueno = evento?.parentEventId ? padre : evento
  // Con el QR a la vista la gente entra desde su teléfono: se relee para que el contador suba.
  // shortcut: baja el padrón entero cada 10 s; con miles de personas, un endpoint de solo conteo.
  const [releer, setReleer] = useState<number | false>(false)
  const { data: sorteo } = useRaffle(eventId, releer)
  const { data: plantilla } = useScreenTemplate()
  const diseno = sorteo ? disenoDe(sorteo) : undefined
  const ve = (id: string) => moduloVisible(diseno, 'proyector', id)
  const premios = sorteo ? prizesOf(sorteo) : []
  const siguiente = premios.find((p) => p.state === 'undrawn')
  // La tómbola existe solo en curso; antes se cuentan quienes ya pueden participar.
  const { data: tombola } = usePrizeEligible(eventId, siguiente?.id, false, 1, releer)
  const { data: participantes } = useRaffleParticipants(eventId, releer)
  const presentes = (participantes ?? []).filter(
    (p) => p.checkedIn || (sorteo && sinPuerta(sorteo)),
  ).length
  // Solo si quien se registra entra de verdad al bombo: sin exigir check-in y con premios por sortear.
  const registroAbierto = Boolean(
    ve('qrRegistro') &&
    sorteo &&
    sinPuerta(sorteo) &&
    siguiente &&
    dueno?.id &&
    dueno.modules?.includes('walk_ins'),
  )
  const intervalo = registroAbierto && estado.tipo === 'espera' ? 10_000 : false
  useEffect(() => {
    setReleer(intervalo)
  }, [intervalo])
  const en = new URLSearchParams(window.location.search).get('lang') === 'en'
  const enlaceRegistro = dueno?.id ? `${window.location.origin}/inscripcion/${dueno.id}` : ''
  const fondo = !ve('fondo')
    ? ''
    : (() => {
        try {
          return localStorage.getItem('sorteo360_bg') ?? ''
        } catch {
          return ''
        }
      })()

  useEffect(() => {
    if (!proyectorPermitido) return
    const canal = abrirCanalProyector(eventId)
    if (!canal) return
    canal.onmessage = (e: MessageEvent<MensajeProyector | SenalProyector>) => {
      const m = e.data
      // Una consola que se abre pregunta si hay proyector: se le contesta para que sea el control.
      if (m.tipo === 'ping') {
        canal.postMessage({ tipo: 'hola' } satisfies SenalProyector)
        return
      }
      if (m.tipo === 'hola' || m.tipo === 'adios') return
      if (m.tipo === 'presencia') {
        setPresente(m.confirmada)
        if (m.confirmada) fireBurst()
        return
      }
      if (m.tipo === 'ganador') setPresente(false)
      setEstado(m)
    }
    // Avisa a la consola que hay un proyector abierto, para que repita el estado actual.
    canal.postMessage({ tipo: 'hola' } satisfies SenalProyector)
    // Al cerrar la ventana la consola vuelve a mostrar la pantalla completa.
    const adios = () => canal.postMessage({ tipo: 'adios' } satisfies SenalProyector)
    window.addEventListener('pagehide', adios)
    return () => {
      window.removeEventListener('pagehide', adios)
      adios()
      canal.close()
    }
  }, [eventId, proyectorPermitido])

  if (account && !account.features.projector) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-950 text-white p-6">
        <div className="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center space-y-4">
          <h1 className="text-xl font-extrabold">Modo proyector no incluido</h1>
          <p className="text-sm text-slate-300">
            Tu plan actual ({account.planName}) no incluye la pantalla de proyector en vivo. Sube de
            plan para proyectar el sorteo en una segunda pantalla.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/configuracion?tab=plan"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand-deep"
            >
              Ver planes
            </Link>
            <Link
              to={`/sorteo/sorteos/${eventId}`}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
            >
              Volver al sorteo
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (estado.tipo === 'tablero') {
    // De borde a borde: la franja arriba y el resto en blanco, sin bandas a los lados.
    return (
      <div className="fixed inset-0 select-none overflow-hidden bg-white">
        <TableroGanadores estado={estado.tablero} logoUrl={branding.logoUrl ?? ''} llenar />
      </div>
    )
  }

  const premio = estado.tipo === 'presencia' ? null : estado.premio
  const mostrarPremio =
    estado.tipo === 'ganador' || (estado.tipo !== 'presencia' && estado.mostrarPremio)
  const empezado = premios.some((p) => p.state !== 'undrawn')
  // La portadilla se queda hasta que se sortee el primer premio.
  const enEspera = estado.tipo === 'espera' && (!empezado || !(premio && mostrarPremio))
  const ronda =
    estado.tipo === 'ganador'
      ? sorteo?.rounds.find((r) => r.id === estado.premio.roundId)?.name
      : undefined
  const cifras = [
    { valor: premios.length, etiqueta: premios.length === 1 ? 'premio' : 'premios' },
    tombola
      ? { valor: tombola.count, etiqueta: 'en la tómbola' }
      : { valor: presentes, etiqueta: 'participantes' },
    {
      valor: sorteo?.rounds.length ?? 0,
      etiqueta: sorteo?.rounds.length === 1 ? 'ronda' : 'rondas',
    },
  ].filter((c) => c.valor > 0)

  const propia = diseno?.usarPantallaPropia
    ? pantallaPropiaDe(diseno.pantallaPropia ?? plantilla?.customScreen)
    : undefined
  if (propia) {
    const datos: DatosPantallaPropia = {
      tipo: 'proyector',
      fase: enEspera ? 'espera' : estado.tipo === 'presencia' ? 'premio' : estado.tipo,
      empresa: branding.companyName,
      logoUrl: branding.logoUrl ?? null,
      logoOscuroUrl: branding.logoDarkUrl ?? null,
      evento: evento?.name ?? null,
      premio: premio
        ? { nombre: premio.name, imagen: premio.imageUrl ?? null, patrocinador: null }
        : null,
      ronda: ronda ?? null,
      ganador:
        estado.tipo === 'ganador'
          ? {
              nombre: estado.visible?.nombre ?? estado.ganador.winnerName,
              detalle:
                (estado.visible ? estado.visible.detalle : estado.ganador.winnerCompany) ?? null,
              identificador: estado.visible?.identificador ?? null,
              boletos: textoDeBoletos(estado.ganador) || null,
              grupo: estado.ganador.winnerGroup ?? null,
              presente,
            }
          : null,
      cifras: ve('cifras') ? cifras : [],
      registro:
        estado.tipo === 'espera' && registroAbierto
          ? { url: enlaceRegistro, participantes: tombola?.count ?? presentes }
          : null,
      girando:
        estado.tipo === 'girando'
          ? {
              participantes: estado.bombo,
              ganador: estado.ganador,
              modo: estado.modo,
              duracionSec: estado.duracionSec,
            }
          : null,
      tablero: null,
      visible: ve,
      texto: (id) => textoDePantalla(diseno, 'proyector', id),
    }
    const Pantalla = propia.Proyector
    return (
      <Suspense fallback={<div className="fixed inset-0 bg-brand-night" />}>
        <Pantalla datos={datos} />
      </Suspense>
    )
  }

  return (
    <div className="fixed inset-0 flex select-none flex-col items-center justify-center overflow-hidden bg-brand-night bg-[radial-gradient(90%_100%_at_50%_40%,var(--color-brand-deep),var(--color-brand-night))] p-6 text-white">
      {fondo && (
        <>
          <div
            className="pointer-events-none fixed inset-0 bg-cover bg-center"
            style={{ backgroundImage: cssUrl(fondo) }}
          />
          <div className="pointer-events-none fixed inset-0 bg-brand-deep/60" />
        </>
      )}

      {ve('adornos') && (enEspera || estado.tipo === 'ganador') && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {(enEspera
            ? ([
                ['estrella-colgando', 'left-[4%] top-[14%] w-[8vw]'],
                ['esfera-champana-1', 'bottom-[8%] left-[7%] w-[10vw]'],
                ['esfera-roja', 'right-[6%] bottom-[12%] w-[9vw]'],
              ] as const)
            : ([
                ['estrella-dorada', 'left-[5%] top-[16%] w-[8vw]'],
                ['esfera-champana-2', 'right-[6%] top-[14%] w-[9vw]'],
                ['esfera-verde', 'bottom-[7%] left-[8%] w-[9vw]'],
              ] as const)
          ).map(([imagen, lugar]) => (
            <img
              key={imagen}
              src={`/tablero-libreta/${imagen}.png`}
              alt=""
              className={`absolute ${lugar}`}
            />
          ))}
        </div>
      )}

      {ve('logo') && (
        <img
          src={branding.logoDarkUrl}
          alt={branding.companyName}
          className="absolute left-8 top-6 z-10 h-10 w-auto max-w-56 object-contain"
        />
      )}
      {ve('enVivo') && (
        <p className="absolute right-8 top-8 z-10 flex items-center gap-2 text-sm font-bold text-brand-accent">
          <span aria-hidden className="size-2.5 rounded-full bg-brand-accent" /> En vivo
        </p>
      )}

      <main className="relative z-10 flex w-full max-w-6xl flex-col items-center gap-8">
        {enEspera && (
          <div className="flex flex-col items-center gap-8 text-center">
            {ve('nombreEvento') && (
              <p className="text-2xl font-bold text-brand-accent">
                {evento?.name ?? branding.appName}
              </p>
            )}
            <h1 className="max-w-4xl text-balance text-[clamp(2.5rem,7vw,6.5rem)] font-black leading-none">
              {empezado
                ? 'El próximo premio, en unos minutos'
                : textoDePantalla(diseno, 'proyector', 'espera')}
            </h1>
            {ve('cifras') && cifras.length > 0 && (
              <dl className="flex gap-16 border-t border-white/25 pt-8">
                {cifras.map((c) => (
                  <div key={c.etiqueta} className="flex flex-col-reverse">
                    <dt className="text-lg text-white/75">{c.etiqueta}</dt>
                    <dd className="text-6xl font-black tabular-nums">{c.valor}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        )}

        {premio?.imageUrl && mostrarPremio && !enEspera && estado.tipo !== 'ganador' && (
          <FotoPremio
            src={premio.imageUrl}
            alt=""
            className="max-h-[28vh] max-w-[60vw] object-contain"
          />
        )}
        {premio && mostrarPremio && !enEspera && estado.tipo !== 'ganador' && (
          <h1 className="text-balance text-center text-5xl font-black tracking-tight drop-shadow-lg lg:text-7xl">
            {premio.name}
          </h1>
        )}

        {estado.tipo === 'espera' && !enEspera && (
          <p className="text-2xl font-bold text-white/90">
            {en ? 'Preparing next draw…' : 'Preparando el próximo sorteo…'}
          </p>
        )}

        {estado.tipo === 'espera' && registroAbierto && (
          <div className="flex items-center gap-6 rounded-3xl bg-white p-4 pr-8 text-brand-deep">
            <QrCodeCanvas
              value={enlaceRegistro}
              size={200}
              ariaLabel={en ? 'QR to join' : 'QR para participar'}
            />
            <div>
              <p className="text-3xl font-black">{en ? 'Scan & join' : 'Escanea y participa'}</p>
              <p className="mt-1 text-sm break-all text-slate-600">{enlaceRegistro}</p>
              {!enEspera && (
                <p className="mt-3 text-2xl font-bold tabular-nums">
                  {tombola
                    ? `${tombola.count} ${en ? 'in the pool' : 'en la tómbola'}`
                    : `${presentes} ${en ? 'participants' : 'participantes'}`}
                </p>
              )}
            </div>
          </div>
        )}

        {estado.tipo === 'girando' && (
          <RuletaAnimacion
            participantes={estado.bombo}
            winner={estado.ganador}
            running
            modo={estado.modo}
            duracionSec={estado.duracionSec}
            onComplete={() => fireConfetti()}
          />
        )}

        {estado.tipo === 'ganador' && (
          <div className="flex w-full flex-col items-center gap-6 text-center">
            {ve('ronda') && ronda && (
              <p className="text-2xl font-bold text-brand-accent">{ronda}</p>
            )}
            <p className="text-3xl font-bold">
              {en ? 'Winner' : textoDePantalla(diseno, 'proyector', 'ganador')}
            </p>
            <div className="w-full max-w-5xl rounded-3xl bg-white px-8 py-10 shadow-2xl">
              <h2 className="text-balance text-[clamp(2.5rem,7vw,6.5rem)] font-black leading-none text-brand-deep [overflow-wrap:anywhere]">
                {estado.visible?.nombre ?? estado.ganador.winnerName}
              </h2>
              {ve('detalleGanador') &&
                (estado.visible ? estado.visible.detalle : estado.ganador.winnerCompany) && (
                  <p className="mt-4 text-2xl font-semibold text-slate-700">
                    {estado.visible ? estado.visible.detalle : estado.ganador.winnerCompany}
                  </p>
                )}
              {ve('detalleGanador') && estado.visible?.identificador && (
                <p className="mt-2 font-mono text-xl font-bold tabular-nums text-slate-600">
                  {estado.visible.identificador}
                </p>
              )}
              {ve('boletos') && textoDeBoletos(estado.ganador) && (
                <p className="mt-2 text-xl font-semibold tabular-nums text-slate-600">
                  {textoDeBoletos(estado.ganador)}
                </p>
              )}
              {estado.ganador.winnerGroup && (
                <p className="mt-4 text-3xl font-black text-brand-deep">
                  {estado.ganador.winnerGroup}
                </p>
              )}
            </div>
            <div className="flex items-center justify-center gap-4">
              {estado.premio.imageUrl ? (
                <FotoPremio
                  src={estado.premio.imageUrl}
                  alt=""
                  className="h-20 w-20 object-contain"
                />
              ) : (
                <IconoPremio className="h-10 w-10 text-brand-accent" />
              )}
              <p className="text-4xl font-black">{estado.premio.name}</p>
            </div>
            {ve('presencia') && presente && (
              <p className="flex items-center gap-2 rounded-md bg-emerald-600 px-6 py-3 text-xl font-bold">
                <UserCheck className="h-6 w-6" aria-hidden /> Presente en la sala
              </p>
            )}
            {evento && <p className="text-lg text-white/70">{evento.name}</p>}
          </div>
        )}
      </main>
    </div>
  )
}
