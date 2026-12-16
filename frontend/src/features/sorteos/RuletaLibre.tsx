import { useEffect, useState, type FormEvent } from 'react'
import type { EligibleParticipantResponse } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Field, TextArea } from '@/components/ui/Field'
import { RuletaAnimacion } from '@/features/sorteo/components/RuletaAnimacion'
import { useGuardado } from '@/lib/useGuardado'

// La rueda dibuja 36 porciones como máximo: con más, la elegida podría no verse en ella.
const MAX_OPCIONES = 36
const MAX_TEXTO = 80

/** Entero uniforme en [0, n) con el generador criptográfico: sin sesgo de módulo. */
function azar(n: number): number {
  const tope = Math.floor(0x1_0000_0000 / n) * n
  const x = new Uint32Array(1)
  do crypto.getRandomValues(x)
  while (x[0] >= tope)
  return x[0] % n
}

/**
 * La ruleta libre de `/sorteo-gratis`: opciones sueltas, sin premio ni cupo. Usa la misma rueda que
 * el proyector y el stand; el resultado se elige en el navegador y la rueda solo lo muestra.
 */
export function RuletaLibre() {
  const [texto, setTexto] = useGuardado('sorteo360.ruleta-libre.opciones', '')
  const [ganadora, setGanadora] = useState<EligibleParticipantResponse | null>(null)
  const [girando, setGirando] = useState(false)
  const [salio, setSalio] = useState<string | null>(null)
  const [historial, setHistorial] = useState<string[]>([])
  const [copiado, setCopiado] = useState(false)

  // Cargar opciones compartidas desde el fragmento `#opciones=...` (sin pasar por el servidor).
  useEffect(() => {
    const hash = window.location.hash
    if (!hash.startsWith('#opciones=')) return
    try {
      const decodificado = decodeURIComponent(hash.slice('#opciones='.length))
      if (decodificado.trim()) setTexto(decodificado)
    } catch {
      // Fragmento malformado: se ignora.
    }
  }, [setTexto])

  const quitarGanador = () => {
    if (!salio) return
    const idx = opciones.findIndex((o) => o === salio)
    if (idx < 0) return
    const restantes = opciones.filter((_, i) => i !== idx)
    setTexto(restantes.join('\n'))
    setSalio(null)
  }

  const copiarEnlace = async () => {
    const url = `${window.location.origin}${window.location.pathname}#opciones=${encodeURIComponent(opciones.join('\n'))}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Sin permiso de portapapeles.
    }
  }

  const opciones = texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const problema =
    opciones.length > MAX_OPCIONES
      ? `Máximo ${MAX_OPCIONES} opciones.`
      : opciones.some((o) => o.length > MAX_TEXTO)
        ? `Cada opción admite hasta ${MAX_TEXTO} caracteres.`
        : null
  const listo = opciones.length >= 2 && !problema && !girando
  // El id es la posición: una opción repetida ocupa varias porciones y pesa más.
  const porciones: EligibleParticipantResponse[] = opciones.map((o, i) => ({
    attendeeId: String(i),
    displayName: o,
    company: null,
  }))

  const girar = (e: FormEvent) => {
    e.preventDefault()
    if (!listo) return
    setSalio(null)
    setGanadora(porciones[azar(porciones.length)])
    setGirando(true)
  }

  return (
    <form onSubmit={girar} className="mt-6 grid items-start gap-6 lg:grid-cols-2" noValidate>
      <div className="space-y-4">
        <Field
          label={`Opciones (${opciones.length}/${MAX_OPCIONES})`}
          hint="Una por línea, mínimo 2."
        >
          <TextArea
            rows={10}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            readOnly={girando}
            placeholder={'Pizza\nSushi\nTacos'}
            aria-invalid={!!problema}
          />
        </Field>
        {problema && (
          <p role="alert" className="text-sm font-medium text-rose-600">
            {problema}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="lg" disabled={!listo}>
            {girando ? 'Girando…' : 'Girar la ruleta'}
          </Button>
          {salio && !girando && (
            <Button type="button" variant="outline" onClick={quitarGanador}>
              Quitar ganador de la lista
            </Button>
          )}
          {opciones.length >= 2 && (
            <Button type="button" variant="ghost" onClick={copiarEnlace}>
              {copiado ? 'Enlace copiado' : 'Compartir lista'}
            </Button>
          )}
        </div>
        <p role="status" className="text-2xl font-black break-words">
          {salio && `Salió: ${salio}`}
        </p>
        {historial.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700">Historial ({historial.length})</span>
              <button
                type="button"
                onClick={() => setHistorial([])}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Limpiar
              </button>
            </div>
            <ol className="mt-1.5 list-decimal pl-5 text-slate-700">
              {historial.map((item, i) => (
                <li key={`${item}-${i}`}>{item}</li>
              ))}
            </ol>
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          Sin límite de giros ni registro. La opción se elige en tu navegador con un generador
          criptográfico; repetir una línea le da más probabilidad.
        </p>
      </div>
      <div className="flex justify-center overflow-x-auto">
        <RuletaAnimacion
          participantes={porciones}
          winner={ganadora}
          running={girando}
          duracionSec={5}
          sizePx={360}
          onComplete={() => {
            setGirando(false)
            const nombre = ganadora?.displayName ?? null
            setSalio(nombre)
            if (nombre) setHistorial((prev) => [nombre, ...prev])
          }}
        />
      </div>
    </form>
  )
}
