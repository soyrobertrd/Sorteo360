import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { Animate } from '@/components/ui/Animate'
import { Button } from '@/components/ui/Button'
import { useDialogFocus } from '@/components/ui/useDialogFocus'
import { fireBurst } from '@/features/sorteo/confetti'
import { useGuardado } from '@/lib/useGuardado'
import { sonidoGanador, sonidoTic } from './sonido'

export type Paso = { etiqueta: string; valores: string[] }

/** Con 200 turnos no se espera uno a uno: salen en tandas. */
const MAX_TANDAS = 20

function Tarjeta({ paso, solo }: { paso: Paso; solo?: boolean }) {
  // Un valor: premio → ganador (o turno → persona). Varios: equipo con sus integrantes.
  const uno = paso.valores.length === 1
  return (
    <li className="min-w-0 grow basis-64 rounded-2xl border-3 border-brand-accent bg-white/10 p-5 shadow-lg">
      {/* Sola, la etiqueta ya está de título arriba. */}
      <p
        className={
          solo
            ? 'sr-only'
            : 'text-xs font-bold tracking-widest break-words text-brand-accent uppercase sm:text-sm'
        }
      >
        {paso.etiqueta}
      </p>
      {uno ? (
        <p
          className={`mt-2 font-black break-words ${solo ? 'text-4xl sm:text-6xl' : 'text-3xl sm:text-4xl'}`}
        >
          {paso.valores[0]}
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap justify-center gap-2">
          {paso.valores.map((v, i) => (
            <li
              key={i}
              className="rounded-full bg-white/15 px-3 py-1 text-lg font-bold break-words"
            >
              {v}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/**
 * La animación a pantalla completa de los sorteos gratis. Solo adorno: el resultado ya viene
 * decidido en `pasos`, y `nombres` es lo que pasa por la ruleta.
 */
export function EscenarioSorteo({
  titulo,
  pasos,
  nombres,
  onClose,
}: {
  titulo: string
  pasos: Paso[]
  nombres: string[]
  onClose: () => void
}) {
  const porTanda = Math.ceil(pasos.length / MAX_TANDAS)
  const tandas = Array.from({ length: Math.ceil(pasos.length / porTanda) }, (_, t) =>
    pasos.slice(t * porTanda, (t + 1) * porTanda),
  )
  const total = tandas.length
  const [i, setI] = useState(0)
  const [fijo, setFijo] = useState(false)
  // Cada premio espera su clic: nada se sortea solo.
  const [espera, setEspera] = useState(true)
  const [giro, setGiro] = useState(0)
  const [mudo, setMudo] = useGuardado('sorteo360.escenario.mudo', false)
  const mudoRef = useRef(mudo)
  mudoRef.current = mudo
  const fin = i >= total
  const panel = useRef<HTMLDivElement>(null)
  useDialogFocus(panel, true)

  // El navegador entero y no el panel: el confeti se pinta en `body` y quedaría fuera.
  // Safari de iPhone no lo admite; ahí basta el panel fijo, que ya cubre la pantalla.
  useEffect(() => {
    const entro = !document.fullscreenElement && document.documentElement.requestFullscreen?.()
    if (entro) entro.catch(() => {})
    return () => {
      if (entro && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    }
  }, [])

  useEffect(() => {
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = antes
    }
  }, [])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [onClose])

  useEffect(() => {
    if (fin || fijo || espera) return
    // La ruleta frena hasta caer en el ganador.
    const duracion = total > 8 ? 900 : 2400
    const inicio = Date.now()
    let t: ReturnType<typeof setTimeout>
    const girar = () => {
      const avance = (Date.now() - inicio) / duracion
      if (avance >= 1) {
        setFijo(true)
        fireBurst()
        if (!mudoRef.current) sonidoGanador()
        return
      }
      setGiro((n) => n + 1)
      if (!mudoRef.current) sonidoTic()
      t = setTimeout(girar, 60 + 240 * avance * avance)
    }
    t = setTimeout(girar, 60)
    return () => clearTimeout(t)
  }, [i, fijo, fin, total, espera])

  const tanda = fin ? [] : tandas[i]
  const nombre = (k: number) => nombres[(giro + k) % nombres.length]

  return createPortal(
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      className="fixed inset-0 z-[90] flex h-dvh flex-col overflow-y-auto overscroll-contain bg-brand-night p-4 text-center text-white sm:p-8"
    >
      <h2 className="text-lg font-black tracking-tight sm:text-3xl">{titulo}</h2>
      <button
        type="button"
        onClick={() => setMudo(!mudo)}
        aria-pressed={mudo}
        className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1 text-sm font-semibold text-white/80 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
      >
        {mudo ? (
          <>
            <VolumeX className="size-4" aria-hidden /> Sin sonido
          </>
        ) : (
          <>
            <Volume2 className="size-4" aria-hidden /> Sonido
          </>
        )}
      </button>
      <div className="m-auto w-full max-w-5xl py-6">
        {fin ? (
          <ul className="flex flex-wrap justify-center gap-3">
            {pasos.map((p, k) => (
              <Tarjeta key={k} paso={p} />
            ))}
          </ul>
        ) : (
          <>
            <p className="mb-4 text-xl font-bold break-words text-brand-accent sm:text-3xl">
              {tanda.length > 1
                ? `${tanda[0].etiqueta} … ${tanda[tanda.length - 1].etiqueta}`
                : tanda[0].etiqueta}
            </p>
            {fijo ? (
              <Animate variant="zoom" duration={400} aria-live="polite">
                <ul className="flex flex-wrap justify-center gap-3">
                  {tanda.map((p, k) => (
                    <Tarjeta key={k} paso={p} solo={tanda.length === 1} />
                  ))}
                </ul>
              </Animate>
            ) : (
              <div
                aria-hidden
                className="mx-auto max-w-3xl rounded-3xl border-3 border-white/20 bg-white/5 px-4 py-8"
              >
                <p className="truncate text-xl font-bold text-white/30 sm:text-3xl">{nombre(0)}</p>
                <p className="my-4 truncate text-4xl font-black sm:text-7xl">{nombre(1)}</p>
                <p className="truncate text-xl font-bold text-white/30 sm:text-3xl">{nombre(2)}</p>
              </div>
            )}
          </>
        )}
      </div>
      <div className="flex justify-center">
        {fin ? (
          <Button type="button" size="lg" variant="outline" autoFocus onClick={onClose}>
            Ver resultado
          </Button>
        ) : espera ? (
          <Button type="button" size="lg" autoFocus onClick={() => setEspera(false)}>
            Sortear
          </Button>
        ) : fijo ? (
          <Button
            type="button"
            size="lg"
            autoFocus
            onClick={() => {
              setFijo(false)
              if (i + 1 >= total) setI(total)
              else setI(i + 1)
            }}
          >
            {i + 1 >= total ? 'Ver resultado' : 'Sortear siguiente'}
          </Button>
        ) : (
          <Button type="button" size="lg" variant="outline" onClick={() => setI(total)}>
            Saltar
          </Button>
        )}
      </div>
    </div>,
    document.body,
  )
}
