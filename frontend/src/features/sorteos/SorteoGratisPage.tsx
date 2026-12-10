import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  QUICK_RAFFLE_MAX_PARTICIPANTS as MAX_PERSONAS,
  QUICK_RAFFLE_MAX_PRIZES as MAX_PREMIOS,
  type QuickSplitMode,
} from '@/api/types'
import { Tabs } from '@/components/ui/Tabs'
import { useSeo } from '@/lib/seo'
import { Reparto, RepartoCompartido } from './HerramientasReparto'
import { SitioLayout } from './SitioLayout'
import { SorteoRapido } from './SorteoRapido'

const HERRAMIENTAS: { key: 'premios' | QuickSplitMode; label: string }[] = [
  { key: 'premios', label: 'Premios' },
  { key: 'secret_friend', label: 'Amigo secreto' },
  { key: 'teams', label: 'Equipos' },
  { key: 'turns', label: 'Orden de turnos' },
  { key: 'topics', label: 'Repartir temas' },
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
    <SitioLayout>
      <h1 className="max-w-3xl text-3xl font-black tracking-tight text-balance sm:text-4xl">
        {!compartido
          ? 'Sorteo gratis online, sin registro'
          : compartido[1] === 'angelito'
            ? 'Tu amigo secreto'
            : 'Resultado del sorteo'}
      </h1>
      {compartido ? (
        <RepartoCompartido
          key={compartido[2]}
          id={compartido[2]}
          secreto={compartido[1] === 'angelito'}
        />
      ) : (
        <>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted-foreground">
            Sortea premios, haz un amigo secreto, arma equipos, decide el orden de una exposición o
            reparte capítulos entre estudiantes.
          </p>
          <Tabs
            items={HERRAMIENTAS}
            value={herramienta}
            onChange={setHerramienta}
            className="mt-6"
          />
          {herramienta === 'premios' ? (
            <>
              <p className="mt-6 max-w-3xl text-muted-foreground">
                Hasta {MAX_PERSONAS} participantes y {MAX_PREMIOS} premios, uno por línea. El
                servidor sortea al azar y cada persona gana como máximo un premio.
              </p>
              <SorteoRapido />
            </>
          ) : (
            <Reparto key={herramienta} modo={herramienta} />
          )}
        </>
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
