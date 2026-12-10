import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import { ApiError } from '@/api/client'
import {
  QUICK_RAFFLE_MAX_PARTICIPANTS as MAX_PERSONAS,
  QUICK_RAFFLE_MAX_PRIZES as MAX_PREMIOS,
  type QuickRaffleResult,
} from '@/api/types'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/CopyButton'
import { ErrorNote } from '@/components/ui/Feedback'
import { Field, TextArea } from '@/components/ui/Field'
import { descargarBlob } from '@/lib/download'
import { useGuardado } from '@/lib/useGuardado'
import { ctaPrimario } from './SitioLayout'

const MAX_TEXTO = 80

const lineas = (texto: string) =>
  texto
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

const reducirMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const GUARDADO = 'sorteo360.sorteo-gratis'

/** El último resultado de este navegador: recargar la página no puede perder a los ganadores. */
function resultadoGuardado(): QuickRaffleResult | null {
  try {
    const r = JSON.parse(localStorage.getItem(GUARDADO) ?? 'null') as QuickRaffleResult | null
    return r && Date.parse(r.nextAvailableAt) > Date.now() ? r : null
  } catch {
    return null
  }
}

/**
 * La herramienta de sorteo sin registro; la usan el landing y `/sorteo-gratis`.
 * `Titulo` es el nivel del encabezado del resultado en la página que la aloja.
 */
export function SorteoRapido({ titulo: Titulo = 'h2' }: { titulo?: 'h2' | 'h3' }) {
  const qc = useQueryClient()
  const [personasTxt, setPersonasTxt] = useGuardado('sorteo360.sorteo-gratis.personas', '')
  const [premiosTxt, setPremiosTxt] = useGuardado('sorteo360.sorteo-gratis.premios', '')
  const [website, setWebsite] = useState('') // trampa para bots
  const [resultado, setResultado] = useState(resultadoGuardado)
  const [reveladas, setReveladas] = useState(() => resultado?.winners.length ?? 0)
  const titulo = useRef<HTMLHeadingElement>(null)

  const estado = useQuery({
    queryKey: ['quick-raffle-status'],
    queryFn: () => api.quickRaffleStatus(),
  })
  const sortear = useMutation({
    mutationFn: () =>
      api.drawQuickRaffle({
        participants: lineas(personasTxt),
        prizes: lineas(premiosTxt),
        website,
      }),
    onSuccess: (r) => {
      setResultado(r)
      try {
        localStorage.setItem(GUARDADO, JSON.stringify(r))
      } catch {
        // Sin almacenamiento (modo privado lleno) el resultado solo vive en la pantalla.
      }
      setReveladas(reducirMovimiento() ? r.winners.length : 0)
      void qc.invalidateQueries({ queryKey: ['quick-raffle-status'] })
    },
    onError: (e) => {
      // Otra pestaña o el mismo cupo ya gastado: el estado dice hasta cuándo.
      if (e instanceof ApiError && e.code === 'QUICK_RAFFLE_LOCKED')
        void qc.invalidateQueries({ queryKey: ['quick-raffle-status'] })
    },
  })

  // Los premios salen de uno en uno, para que el sorteo se sienta.
  useEffect(() => {
    if (!resultado || reveladas >= resultado.winners.length) return
    const t = setTimeout(() => setReveladas((n) => n + 1), 900)
    return () => clearTimeout(t)
  }, [resultado, reveladas])

  // El formulario desaparece al sortear: el foco pasa al resultado, no se pierde.
  useEffect(() => {
    if (sortear.isSuccess) titulo.current?.focus()
  }, [sortear.isSuccess])

  const personas = lineas(personasTxt)
  const premios = lineas(premiosTxt)
  const repetidos = new Set(personas.map((n) => n.toLowerCase())).size !== personas.length
  const largo = [...personas, ...premios].some((t) => t.length > MAX_TEXTO)
  const problema =
    personas.length > MAX_PERSONAS
      ? `Máximo ${MAX_PERSONAS} participantes.`
      : premios.length > MAX_PREMIOS
        ? `Máximo ${MAX_PREMIOS} premios.`
        : premios.length > personas.length
          ? 'No puede haber más premios que participantes.'
          : repetidos
            ? 'Hay nombres repetidos: agrega un apellido o una inicial para distinguirlos.'
            : largo
              ? `Cada nombre o premio admite hasta ${MAX_TEXTO} caracteres.`
              : null
  const bloqueado = estado.data?.available === false
  const listo = personas.length > 0 && premios.length > 0 && !problema && !bloqueado

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (listo) sortear.mutate()
  }
  const siguiente = estado.data?.nextAvailableAt ?? resultado?.nextAvailableAt
  const hasta = siguiente
    ? new Date(siguiente).toLocaleString('es-DO', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null
  const sorteadoEl = resultado
    ? new Date(Date.parse(resultado.nextAvailableAt) - 24 * 3_600_000).toLocaleString('es-DO', {
        dateStyle: 'long',
        timeStyle: 'short',
      })
    : ''
  const textoResultado = resultado
    ? [`Sorteo del ${sorteadoEl}`, ...resultado.winners.map((w) => `${w.prize}: ${w.winner}`)].join(
        '\n',
      )
    : ''
  const quitarRepetidos = () => {
    const vistos = new Map(personas.map((n) => [n.toLowerCase(), n]))
    setPersonasTxt([...vistos.values()].join('\n'))
  }
  const ejemplo = () => {
    setPersonasTxt('Ana Pérez\nLuis Gómez\nMarta Díaz\nJosé Núñez\nCarla Reyes')
    setPremiosTxt('Una cena para dos\nUn bono de regalo')
  }

  return (
    <>
      {resultado ? (
        <section aria-labelledby="resultado" className="mt-8">
          <Titulo
            id="resultado"
            ref={titulo}
            tabIndex={-1}
            className="text-2xl font-black tracking-tight"
          >
            Resultado del sorteo
          </Titulo>
          <ol aria-live="polite" className="mt-5 grid gap-3 sm:grid-cols-2">
            {resultado.winners.slice(0, reveladas).map((w, i) => (
              <li key={i} className="rounded-lg border border-brand/30 bg-card p-4">
                <p className="text-xs font-semibold text-muted-foreground">{w.prize}</p>
                <p className="mt-1 text-xl font-black">{w.winner}</p>
              </li>
            ))}
          </ol>
          {reveladas >= resultado.winners.length && (
            <div className="mt-6 space-y-5">
              <p className="text-sm text-muted-foreground">Sorteado el {sorteadoEl}.</p>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={textoResultado} label="Copiar resultado" />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    descargarBlob(
                      new Blob([textoResultado], { type: 'text/plain;charset=utf-8' }),
                      'resultado-sorteo.txt',
                    )
                  }
                >
                  Descargar
                </Button>
                {'share' in navigator && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    // Cerrar la hoja de compartir rechaza la promesa: no es un error.
                    onClick={() => void navigator.share({ text: textoResultado }).catch(() => {})}
                  >
                    Compartir
                  </Button>
                )}
              </div>
              <div className="rounded-lg border border-border bg-card p-5">
                <p className="font-bold">¿Quieres sortear sin límite en tu evento?</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Sorteo360 agrega lista de participantes, entrada con QR, sorteo en pantalla grande
                  y acta notarial en PDF.
                </p>
                <Link to="/?demo=1" className={`${ctaPrimario} mt-4`}>
                  Solicitar una demo
                </Link>
              </div>
              {hasta && (
                <p className="text-sm text-muted-foreground">
                  Podrás hacer otro sorteo gratis desde {hasta}.
                </p>
              )}
            </div>
          )}
        </section>
      ) : (
        <form onSubmit={enviar} className="mt-8 space-y-5" noValidate>
          {bloqueado && (
            <div role="status" className="rounded-lg border border-border bg-card p-4 text-sm">
              <p className="font-bold">Ya hiciste tu sorteo gratis de hoy.</p>
              <p className="mt-1 text-muted-foreground">
                Podrás hacer otro{hasta ? ` desde ${hasta}` : ' pasadas 24 horas'}. Para sortear sin
                límite,{' '}
                <Link
                  to="/?demo=1"
                  className="font-semibold text-brand-deep underline dark:text-brand-accent"
                >
                  pide una demo
                </Link>
                .
              </p>
            </div>
          )}
          <div className="grid gap-5 md:grid-cols-2">
            <Field
              label={`Participantes (${personas.length}/${MAX_PERSONAS})`}
              hint="Uno por línea."
            >
              <TextArea
                rows={10}
                value={personasTxt}
                onChange={(e) => setPersonasTxt(e.target.value)}
                disabled={bloqueado}
                placeholder={'Ana Pérez\nLuis Gómez\nMarta Díaz'}
                aria-invalid={personas.length > MAX_PERSONAS}
              />
            </Field>
            <Field label={`Premios (${premios.length}/${MAX_PREMIOS})`} hint="Uno por línea.">
              <TextArea
                rows={10}
                value={premiosTxt}
                onChange={(e) => setPremiosTxt(e.target.value)}
                disabled={bloqueado}
                placeholder={'Una cena para dos\nUn bono de regalo'}
                aria-invalid={premios.length > MAX_PREMIOS}
              />
            </Field>
          </div>
          {/* Trampa para bots: fuera de la vista y del foco. */}
          <div aria-hidden className="absolute -left-[9999px]">
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>
          {problema && (
            <p role="alert" className="text-sm font-medium text-rose-600">
              {problema}
            </p>
          )}
          {repetidos && (
            <Button type="button" variant="outline" size="sm" onClick={quitarRepetidos}>
              Quitar repetidos
            </Button>
          )}
          {!bloqueado && !personasTxt && !premiosTxt && (
            <Button type="button" variant="outline" size="sm" onClick={ejemplo}>
              Probar con un ejemplo
            </Button>
          )}
          {sortear.error && <ErrorNote error={sortear.error} />}
          <div className="max-sm:sticky max-sm:bottom-0 max-sm:z-10 max-sm:-mx-4 max-sm:bg-background max-sm:px-4 max-sm:py-3">
            <Button
              type="submit"
              size="lg"
              className="max-sm:w-full"
              disabled={!listo || sortear.isPending}
            >
              {sortear.isPending ? 'Sorteando…' : 'Sortear ahora'}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Un sorteo gratis cada 24 horas por conexión. No pedimos registro ni guardamos tu lista.
          </p>
        </form>
      )}
    </>
  )
}
