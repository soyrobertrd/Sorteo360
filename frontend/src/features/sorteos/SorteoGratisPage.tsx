import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  QUICK_RAFFLE_MAX_PARTICIPANTS as MAX_PERSONAS,
  QUICK_RAFFLE_MAX_PRIZES as MAX_PREMIOS,
  type QuickSplitMode,
} from '@/api/types'
import { useSeo } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { Reparto, RepartoCompartido } from './HerramientasReparto'
import { ctaClaro, LlamadaDemo, Preguntas, SitioLayout } from './SitioLayout'
import { SorteoRapido } from './SorteoRapido'

const HERRAMIENTAS: { key: 'premios' | QuickSplitMode; label: string; texto: string }[] = [
  {
    key: 'premios',
    label: 'Premios',
    texto: `Hasta ${MAX_PERSONAS} personas y ${MAX_PREMIOS} premios.`,
  },
  { key: 'secret_friend', label: 'Amigo secreto', texto: 'Un enlace privado para cada persona.' },
  { key: 'teams', label: 'Equipos', texto: 'Equipos parejos al azar.' },
  { key: 'turns', label: 'Orden de turnos', texto: 'Quién expone o juega primero.' },
  { key: 'topics', label: 'Repartir temas', texto: 'Capítulos o tareas para cada quien.' },
]

const PREGUNTAS: [string, string][] = [
  [
    '¿Qué más puedo sortear además de premios?',
    'Amigo secreto (angelito), equipos, orden de exposición o de turnos, y qué capítulo o tema le toca a cada quien. Cada tipo se puede sortear una vez cada 24 horas, y el resultado se guarda esas 24 horas.',
  ],
  [
    '¿Es gratis y necesito registrarme?',
    'Es gratis y no pide registro ni correo. Escribes los participantes y se sortea al momento.',
  ],
  [
    '¿Cuántas personas y premios admite?',
    `Hasta ${MAX_PERSONAS} participantes y ${MAX_PREMIOS} premios, y nunca más premios que participantes. Cada persona gana como máximo un premio.`,
  ],
  [
    '¿Por qué solo puedo sortear premios una vez al día?',
    'Para mantenerlo gratis, cada conexión puede hacer un sorteo de premios cada 24 horas. Para sortear sin ese límite, con entrada por QR y acta notarial, pide una demo de Sorteo360.',
  ],
  [
    '¿Es justo el sorteo?',
    'Sí. Todos los repartos usan un generador criptográfico. El ganador de cada premio lo elige el servidor y no el navegador, y todos los participantes tienen la misma probabilidad.',
  ],
]

/** `/sorteo-gratis`: la herramienta gratuita y sin registro (30 personas, 20 premios, una vez al día por IP). */
export function SorteoGratisPage() {
  const [herramienta, setHerramienta] = useState<'premios' | QuickSplitMode>('premios')
  const { hash } = useLocation()
  // El enlace de un resultado: `#angelito=<id>` o `#reparto=<id>`.
  const compartido = /^#(angelito|reparto)=(\w+)$/.exec(hash)
  useSeo({
    title: 'Sorteo gratis online: hasta 30 participantes y 20 premios · Sorteo360',
    description:
      'Sorteo gratis sin registro: premios, amigo secreto, equipos, orden de exposición y reparto de capítulos o temas al azar.',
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

  return (
    <SitioLayout
      portada={
        <div className="mx-auto max-w-6xl px-4 pt-8 pb-24 text-center sm:px-6">
          <h1 className="text-3xl font-black tracking-tight text-balance sm:text-5xl">
            {!compartido
              ? 'Sorteo gratis online, sin registro'
              : compartido[1] === 'angelito'
                ? 'Tu amigo secreto'
                : 'Resultado del sorteo'}
          </h1>
          {!compartido && (
            <p className="mt-4 text-lg text-white/80">
              Elige qué quieres sortear. Sin correo, sin cuenta.
            </p>
          )}
        </div>
      }
    >
      <div className="mx-auto -mt-14 max-w-6xl px-4 sm:px-6">
        {compartido ? (
          <div className="rounded-2xl border border-border bg-card p-4 pb-8 sm:p-8">
            <RepartoCompartido
              key={compartido[2]}
              id={compartido[2]}
              secreto={compartido[1] === 'angelito'}
            />
          </div>
        ) : (
          <>
            <div
              role="tablist"
              aria-label="Modos de sorteo gratis"
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
            >
              {HERRAMIENTAS.map((h, i) => (
                <button
                  key={h.key}
                  type="button"
                  role="tab"
                  aria-selected={herramienta === h.key}
                  onClick={() => setHerramienta(h.key)}
                  className={cn(
                    'flex cursor-pointer flex-col items-start rounded-2xl border-3 bg-card p-4 text-left shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                    herramienta === h.key
                      ? 'border-brand-accent shadow-lg'
                      : 'border-transparent hover:border-brand/30',
                  )}
                >
                  <span
                    aria-hidden
                    className="flex size-8 items-center justify-center rounded-full bg-brand-accent text-sm font-black text-brand-night"
                  >
                    {i + 1}
                  </span>
                  <span className="mt-3 block font-black tracking-tight">{h.label}</span>
                  <span className="mt-1 hidden text-sm text-muted-foreground sm:block">
                    {h.texto}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-5 rounded-2xl border border-border bg-card p-4 sm:p-8">
              <h2 className="text-2xl font-black tracking-tight">
                {HERRAMIENTAS.find((h) => h.key === herramienta)?.label}
              </h2>
              {herramienta === 'premios' ? (
                <>
                  <p className="mt-2 max-w-3xl text-muted-foreground">
                    Hasta {MAX_PERSONAS} participantes y {MAX_PREMIOS} premios, uno por línea. El
                    servidor sortea al azar y cada persona gana como máximo un premio.
                  </p>
                  <SorteoRapido />
                </>
              ) : (
                <Reparto key={herramienta} modo={herramienta} />
              )}
            </div>
          </>
        )}
      </div>

      <Preguntas items={PREGUNTAS} />
      <p className="mx-auto max-w-6xl px-4 pb-12 text-sm text-muted-foreground sm:px-6">
        ¿Buscas una guía para tu tipo de evento? Mira los{' '}
        <Link to="/sorteos" className="font-semibold underline">
          sorteos por tipo de evento y formato
        </Link>
        .
      </p>
      <LlamadaDemo
        accion={
          <Link to="/?demo=1" className={ctaClaro}>
            Solicitar una demo
          </Link>
        }
      />
    </SitioLayout>
  )
}
