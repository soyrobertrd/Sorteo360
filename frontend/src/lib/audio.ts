/**
 * Crea un `AudioContext` compatible con navegadores WebKit antiguos (`webkitAudioContext`).
 * Devuelve `null` si el entorno no soporta Web Audio API.
 */
export function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  return Ctor ? new Ctor() : null
}
