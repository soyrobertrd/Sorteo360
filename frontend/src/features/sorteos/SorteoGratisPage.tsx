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
import { useSeo } from '@/lib/seo'
import { ctaPrimario, SitioLayout } from './SitioLayout'

const MAX_TEXTO = 80
const PREGUNTAS: [string, string][] = [
  [
    '¿Es gratis y necesito registrarme?',
    'Es gratis y no pide registro ni correo. Escribes los participantes y los premios, y el servidor sortea.',
  ],
  [
    '¿Cuántas personas y premios admite?',
    `Hasta ${MAX_PERSONAS} participantes y ${MAX_PREMIOS} premios, y nunca más premios que participantes. Cada persona gana como máximo un premio.`,
  ],
  [
    '¿Por qué solo puedo sortear una vez al día?',
    'Para mantenerlo gratis, cada conexión puede hacer un sorteo cada 24 horas. Para sortear sin ese límite, con entrada por QR y acta notarial, pide una demo de Sorteo360.',
  ],
  [
    '¿Es justo el sorteo?',
    'Sí. El ganador de cada premio lo elige el servidor al azar con un generador criptográfico, no el navegador, y todos los participantes tienen la misma probabilidad.',
  ],
]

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

/** `/sorteo-gratis`: la herramienta gratuita y sin registro (30 personas, 20 premios, una vez al día por IP). */
export function SorteoGratisPage() {
  useSeo({
    title: 'Sorteo gratis online: hasta 30 participantes y 20 premios · Sorteo360',
    description:
      'Haz un sorteo gratis sin registrarte: escribe hasta 30 participantes y 20 premios y el servidor sortea al azar. Un sorteo cada 24 horas.',
    path: '/sorteo-gratis',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: 'Sorteo gratis de Sorteo360',
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Web',
          inLanguage: 'es',
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'DOP' },
          description:
            'Sortea hasta 20 premios entre hasta 30 participantes, sin registro. El sorteo lo hace el servidor al azar.',
        },
        {
          '@type': 'FAQPage',
          mainEntity: PREGUNTAS.map(([q, a]) => ({
            '@type': 'Question',
            name: q,
            acceptedAnswer: { '@type': 'Answer', text: a },
          })),
        },
      ],
    },
  })

  const qc = useQueryClient()
  const [personasTxt, setPersonasTxt] = useState('')
  const [premiosTxt, setPremiosTxt] = useState('')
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
  const largo = [...personas, ...premios].some((t) => t.length > MAX_TEXTO)
  const problema =
    personas.length > MAX_PERSONAS
      ? `Máximo ${MAX_PERSONAS} participantes.`
      : premios.length > MAX_PREMIOS
        ? `Máximo ${MAX_PREMIOS} premios.`
        : premios.length > personas.length
          ? 'No puede haber más premios que participantes.'
          : new Set(personas.map((n) => n.toLowerCase())).size !== personas.length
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
  const textoResultado = resultado?.winners.map((w) => `${w.prize}: ${w.winner}`).join('\n') ?? ''

  return (
    <SitioLayout>
      <h1 className="max-w-3xl text-3xl font-black tracking-tight text-balance sm:text-4xl">
        Sorteo gratis online, sin registro
      </h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted-foreground">
        Escribe hasta {MAX_PERSONAS} participantes y hasta {MAX_PREMIOS} premios, uno por línea. El
        servidor sortea al azar y cada persona gana como máximo un premio.
      </p>

      {resultado ? (
        <section aria-labelledby="resultado" className="mt-8">
          <h2
            id="resultado"
            ref={titulo}
            tabIndex={-1}
            className="text-2xl font-black tracking-tight"
          >
            Resultado del sorteo
          </h2>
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
              <CopyButton value={textoResultado} label="Copiar resultado" />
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
          {sortear.error && <ErrorNote error={sortear.error} />}
          <Button type="submit" size="lg" disabled={!listo || sortear.isPending}>
            {sortear.isPending ? 'Sorteando…' : 'Sortear ahora'}
          </Button>
          <p className="text-sm text-muted-foreground">
            Un sorteo gratis cada 24 horas por conexión. No pedimos registro ni guardamos tu lista.
          </p>
        </form>
      )}

      <section className="mt-16 border-t border-border pt-10">
        <h2 className="text-2xl font-black tracking-tight">Preguntas frecuentes</h2>
        <dl className="mt-5 space-y-6">
          {PREGUNTAS.map(([q, a]) => (
            <div key={q}>
              <dt className="font-bold">{q}</dt>
              <dd className="mt-1.5 max-w-3xl leading-relaxed text-muted-foreground">{a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-sm text-muted-foreground">
          ¿Buscas una guía para tu tipo de evento? Mira los{' '}
          <Link to="/sorteos" className="font-semibold underline">
            sorteos por tipo de evento y formato
          </Link>
          .
        </p>
      </section>
    </SitioLayout>
  )
}
