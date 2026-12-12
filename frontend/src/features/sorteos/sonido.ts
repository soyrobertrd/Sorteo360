// Sonidos del escenario con Web Audio: sin archivos que cargar. Sin soporte, no suenan.
let ctx: AudioContext | null = null

function tono(freq: number, dur: number, inicio = 0, vol = 0.08, tipo: OscillatorType = 'square') {
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  ctx ??= new AC()
  if (ctx.state === 'suspended') void ctx.resume()
  const t0 = ctx.currentTime + inicio
  const osc = ctx.createOscillator()
  const gan = ctx.createGain()
  osc.type = tipo
  osc.frequency.value = freq
  gan.gain.setValueAtTime(vol, t0)
  gan.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gan).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + dur)
}

/** El clic de la ruleta al pasar cada nombre. */
export const sonidoTic = () => tono(880, 0.05)

/** Fanfarria corta al caer el ganador. */
export function sonidoGanador() {
  ;[523, 659, 784, 1047].forEach((f, i) => tono(f, 0.28, i * 0.11, 0.1, 'triangle'))
}
