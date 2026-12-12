import { useState, type FormEvent } from 'react'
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
        <Button type="submit" size="lg" disabled={!listo}>
          {girando ? 'Girando…' : 'Girar la ruleta'}
        </Button>
        <p role="status" className="text-2xl font-black break-words">
          {salio && `Salió: ${salio}`}
        </p>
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
            setSalio(ganadora?.displayName ?? null)
          }}
        />
      </div>
    </form>
  )
}
