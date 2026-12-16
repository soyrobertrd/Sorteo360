import { useEffect, useRef, useState } from 'react'
import type { EligibleParticipantResponse } from '@/api/types'

interface TarjetaRaspaYGanaProps {
  winner: EligibleParticipantResponse | null
  active: boolean
  onComplete: () => void
}

const WIDTH = 440
const HEIGHT = 260
const BRUSH_RADIUS = 26
const REVEAL_THRESHOLD = 0.45

/**
 * Tarjeta interactiva "Raspa y gana" (S14) sobre el mismo motor de premios/inventario del stand.
 * El premio ya viene decidido del servidor; el canvas solo descubre el resultado al raspar.
 */
export function TarjetaRaspaYGana({ winner, active, onComplete }: TarjetaRaspaYGanaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)
  const revealedRef = useRef(false)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    revealedRef.current = false
    setRevealed(false)

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.globalCompositeOperation = 'source-over'
    const grad = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
    grad.addColorStop(0, '#94a3b8')
    grad.addColorStop(0.5, '#cbd5e1')
    grad.addColorStop(1, '#64748b')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, WIDTH, HEIGHT)

    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
    ctx.font = '800 22px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      active && winner ? 'RASPA AQUÍ PARA DESCUBRIR' : 'ESPERANDO PARTICIPANTE…',
      WIDTH / 2,
      HEIGHT / 2,
    )
  }, [active, winner])

  const finishReveal = () => {
    if (revealedRef.current) return
    revealedRef.current = true
    setRevealed(true)
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (ctx) ctx.clearRect(0, 0, WIDTH, HEIGHT)
    onComplete()
  }

  const checkProgress = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx || revealedRef.current) return

    const pixels = ctx.getImageData(0, 0, WIDTH, HEIGHT).data
    let cleared = 0
    const total = WIDTH * HEIGHT
    for (let i = 3; i < pixels.length; i += 16) {
      if (pixels[i] === 0) cleared++
    }
    if (cleared / (total / 4) >= REVEAL_THRESHOLD) {
      finishReveal()
    }
  }

  const scratchAt = (clientX: number, clientY: number) => {
    if (!active || !winner || revealedRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const rect = canvas.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * WIDTH
    const y = ((clientY - rect.top) / rect.height) * HEIGHT

    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(x, y, BRUSH_RADIUS, 0, Math.PI * 2)
    ctx.fill()
  }

  return (
    <div className="flex flex-col items-center gap-4 select-none">
      <div className="relative overflow-hidden rounded-3xl border-4 border-amber-300/80 bg-white shadow-2xl">
        {/* Premio oculto debajo */}
        <div
          style={{ width: WIDTH, height: HEIGHT }}
          className="flex max-w-[90vw] flex-col items-center justify-center bg-gradient-to-br from-amber-50 to-white px-6 text-center text-slate-900"
        >
          <span className="text-xs font-extrabold uppercase tracking-widest text-amber-600">
            Resultado
          </span>
          <p className="mt-2 text-2xl sm:text-3xl font-black leading-tight">
            {winner?.displayName ?? 'Listo para raspar'}
          </p>
        </div>

        {/* Capa raspable */}
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className={`absolute inset-0 h-full w-full touch-none ${
            active && winner && !revealed ? 'cursor-crosshair' : 'pointer-events-none'
          }`}
          onPointerDown={(e) => {
            if (!active || !winner) return
            drawingRef.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            scratchAt(e.clientX, e.clientY)
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current) return
            scratchAt(e.clientX, e.clientY)
          }}
          onPointerUp={() => {
            if (!drawingRef.current) return
            drawingRef.current = false
            checkProgress()
          }}
          onPointerCancel={() => {
            drawingRef.current = false
          }}
        />
      </div>

      {active && winner && !revealed && (
        <button
          type="button"
          onClick={finishReveal}
          className="rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25"
        >
          Revelar premio
        </button>
      )}
    </div>
  )
}
